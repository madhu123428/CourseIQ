import { supabase } from "./supabase";

export interface Bounty {
  id: string;
  task: string;
  reward: string;
  rewardValue: number;
  type: "xp" | "gems" | "coins";
  completed: boolean;
}

export interface BountyState {
  bounties: Bounty[];
  generatedAt: string; // ISO String
}

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

function mapDbBounty(row: any): Bounty {
  return {
    id: row.id,
    task: row.task,
    reward: row.reward,
    rewardValue: row.reward_value ?? row.rewardValue ?? 0,
    type: (row.type || "xp") as "xp" | "gems" | "coins",
    completed: row.completed ?? false,
  };
}

/**
 * Determines if the stored bounties have expired (older than 6 hours).
 */
export function isBountiesExpired(generatedAtStr: string): boolean {
  if (!generatedAtStr) return true;
  const generatedAt = new Date(generatedAtStr).getTime();
  const now = Date.now();
  const sixHoursInMs = 6 * 60 * 60 * 1000;
  return now - generatedAt >= sixHoursInMs;
}

/**
 * Returns remaining milliseconds until the current bounties expire.
 */
export function getRemainingTimeMs(generatedAtStr: string): number {
  if (!generatedAtStr) return 0;
  const generatedAt = new Date(generatedAtStr).getTime();
  const now = Date.now();
  const sixHoursInMs = 6 * 60 * 60 * 1000;
  const remaining = sixHoursInMs - (now - generatedAt);
  return Math.max(0, remaining);
}

/**
 * Formats milliseconds remaining into a user-friendly string: e.g. "5h 42m" or "12m 30s"
 */
export function formatRemainingTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}

/**
 * Generates daily bounties in the Supabase database.
 * If active ones exist and are not expired (and force is false), returns those.
 */
export async function getOrGenerateBounties(
  userId: string,
  enrolledCourses: any[],
  forceRegenerate = false
): Promise<BountyState> {
  if (!userId) {
    throw new Error("[BountyService] userId is required to fetch/generate daily bounties");
  }

  // 1. Fetch active daily bounties for the user from Supabase
  const { data: dbBounties, error: fetchError } = await supabase
    .from("daily_bounties")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (fetchError) {
    console.error("[BountyService] Error fetching daily bounties from DB:", fetchError);
  }

  let activeBounties = dbBounties || [];
  let generatedAt = activeBounties[0]?.created_at || new Date().toISOString();

  // 2. Check if we need to regenerate (either expired, empty list, or forced)
  const isExpired = activeBounties.length === 0 || isBountiesExpired(generatedAt);

  if (isExpired || forceRegenerate) {
    console.log(`[BountyService] Bounties expired or regeneration forced for user: ${userId}. Re-generating...`);

    // Delete existing old daily bounties
    const { error: deleteError } = await supabase
      .from("daily_bounties")
      .delete()
      .eq("user_id", userId);

    if (deleteError) {
      console.error("[BountyService] Error deleting old daily bounties:", deleteError);
    }

    // Generate new bounty details
    const newItems = await generateNewBountyItems(enrolledCourses);
    generatedAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();

    // Map to db insert objects
    const insertRows = newItems.map((b, index) => ({
      id: `${userId}_bounty_${Date.now()}_${index}`,
      user_id: userId,
      task: b.task,
      reward: b.reward,
      reward_value: b.rewardValue,
      type: b.type,
      completed: false,
      created_at: generatedAt,
      expires_at: expiresAt,
    }));

    // Insert into DB
    const { data: inserted, error: insertError } = await supabase
      .from("daily_bounties")
      .insert(insertRows)
      .select();

    if (insertError) {
      console.error("[BountyService] Error inserting daily bounties into DB:", insertError);
      activeBounties = insertRows; // Fallback to returned in-memory rows
    } else if (inserted) {
      activeBounties = inserted;
    }
  }

  return {
    bounties: activeBounties.map(mapDbBounty),
    generatedAt,
  };
}

/**
 * Toggles a bounty's completed status in Supabase and returns the updated list.
 */
export async function toggleBountyCompletion(
  userId: string,
  bountyId: string
): Promise<Bounty[] | null> {
  if (!userId || !bountyId) return null;

  // 1. Fetch current completion status
  const { data: existing, error: fetchErr } = await supabase
    .from("daily_bounties")
    .select("completed")
    .eq("id", bountyId)
    .single();

  if (fetchErr || !existing) {
    console.error("[BountyService] Error fetching bounty for toggle:", fetchErr);
    return null;
  }

  const nextCompleted = !existing.completed;

  // 2. Update completion status
  const { error: updateErr } = await supabase
    .from("daily_bounties")
    .update({ completed: nextCompleted })
    .eq("id", bountyId);

  if (updateErr) {
    console.error("[BountyService] Error updating bounty completion status:", updateErr);
    return null;
  }

  // 3. Fetch updated list
  const { data: updatedList, error: listErr } = await supabase
    .from("daily_bounties")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (listErr || !updatedList) {
    console.error("[BountyService] Error fetching updated daily bounties list:", listErr);
    return null;
  }

  return updatedList.map(mapDbBounty);
}

/**
 * Helper to fetch bounty items using Gemini REST API, or fallback dynamically.
 */
async function generateNewBountyItems(
  enrolledCourses: any[]
): Promise<Omit<Bounty, "id" | "completed">[]> {
  const coursesText = enrolledCourses.length > 0
    ? enrolledCourses
        .map((c) => `- "${c.title}" (Progress: ${Math.round((c.progress || 0) * 100)}%, Next Lesson: "${c.nextLesson || "Getting Started"}")`)
        .join("\n")
    : "None (no courses enrolled yet)";

  const prompt = `
You are the AI game master for CourseIQ, a gamified learning platform.
Your task is to generate exactly 3 daily bounties (challenges/quests) for the user.
The user earns rewards like XP or Gems for completing these tasks.

User's Enrolled Campaigns (Courses):
${coursesText}

Available prebuilt realms in the app (if user wants to start one):
- "Neural Networks Realm" (Focus: Deep learning, Backpropagation)
- "Postgres Citadel" (Focus: Databases, Indexing, Optimization)
- "Drizzle Dungeon" (Focus: ORM, Schema Migrations)
- "React Native Realm" (Focus: Mobile development, JS basics)

Rules:
1. Return exactly 3 bounties.
2. If the user is enrolled in campaigns, customize the bounties to target their enrolled campaigns and next lessons (e.g. "Study the next lesson in [Campaign Title]" or "Advance progress in [Campaign Title]").
3. If the user has NO enrolled campaigns, write engaging bounties that encourage them to create a new campaign or explore a prebuilt one (e.g. "Forge your first campaign with the AI Scribe", "Explore the Postgres Citadel", "Enroll in a new realm of choice").
4. Make the bounty tasks sound adventurous, gamified, and actionable (e.g., "Slay the next milestone in Postgres Citadel", "Dusk study: spend 10 minutes in Neural Networks").
5. The 3 bounties must have balanced rewards:
   - One bounty must reward "xp" (between 40 and 150)
   - One bounty must reward "gems" (between 10 and 30)
   - One bounty can reward either "xp" or "gems"
6. Ensure each bounty has:
   - "task": the description string
   - "reward": a string representation of reward (e.g., "50 XP", "20 Gems")
   - "rewardValue": the integer value of the reward
   - "type": either "xp" or "gems"

You MUST respond with a valid JSON array of objects. Do not wrap the JSON in markdown formatting (like \`\`\`json).
Example output structure:
[
  {
    "task": "Dusk study: spend 15 minutes in Postgres Citadel",
    "reward": "50 XP",
    "rewardValue": 50,
    "type": "xp"
  },
  {
    "task": "Ascend 1 milestone in Neural Networks Realm",
    "reward": "20 Gems",
    "rewardValue": 20,
    "type": "gems"
  },
  {
    "task": "Forge a new campaign with AI Scribe",
    "reward": "100 XP",
    "rewardValue": 100,
    "type": "xp"
  }
]
`;

  if (!GEMINI_API_KEY) {
    console.warn("[BountyService] EXPO_PUBLIC_GEMINI_API_KEY is not defined. Using local fallback generation.");
    return generateLocalBountyItems(enrolledCourses);
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      throw new Error("Empty content in Gemini API response");
    }

    const parsed = JSON.parse(rawText.trim());
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((item: any) => ({
        task: item.task || "Complete a learning task",
        reward: item.reward || "50 XP",
        rewardValue: typeof item.rewardValue === "number" ? item.rewardValue : 50,
        type: item.type === "gems" ? "gems" : "xp",
      }));
    } else {
      throw new Error("Gemini response is not a valid non-empty array");
    }
  } catch (err) {
    console.error("[BountyService] Gemini API call failed. Using local fallback. Error:", err);
    return generateLocalBountyItems(enrolledCourses);
  }
}

function generateLocalBountyItems(enrolledCourses: any[]): Omit<Bounty, "id" | "completed">[] {
  if (enrolledCourses && enrolledCourses.length > 0) {
    const course = enrolledCourses[0];
    const secondCourse = enrolledCourses.length > 1 ? enrolledCourses[1] : null;

    return [
      {
        task: `Study "${course.nextLesson || "Introduction"}" in ${course.title}`,
        reward: "60 XP",
        rewardValue: 60,
        type: "xp",
      },
      {
        task: secondCourse
          ? `Ascend next milestone in ${secondCourse.title}`
          : `Advance course progress in ${course.title} by 10%`,
        reward: "20 Gems",
        rewardValue: 20,
        type: "gems",
      },
      {
        task: "Slay a quiz or start a new campaign topic",
        reward: "100 XP",
        rewardValue: 100,
        type: "xp",
      },
    ];
  } else {
    return [
      {
        task: "Forge your first campaign with the AI Scribe",
        reward: "100 XP",
        rewardValue: 100,
        type: "xp",
      },
      {
        task: "Explore Prebuilt Realms and enroll in one",
        reward: "15 Gems",
        rewardValue: 15,
        type: "gems",
      },
      {
        task: "Sync your Profile and view the Citadel board",
        reward: "40 XP",
        rewardValue: 40,
        type: "xp",
      },
    ];
  }
}

export function generateFallbackBounties(enrolledCourses: any[]): Bounty[] {
  const timestamp = Date.now();
  const items = generateLocalBountyItems(enrolledCourses);
  return items.map((item, index) => ({
    id: `fb_bounty_${timestamp}_${index}`,
    task: item.task,
    reward: item.reward,
    rewardValue: item.rewardValue,
    type: item.type,
    completed: false,
  }));
}

