import { supabase } from "./supabase";

export interface RewardResult {
  completedBounties: { task: string; reward: string; rewardValue: number; type: string }[];
  unlockedTrophies: { title: string; description: string; xpReward: number; gemReward: number }[];
}

/**
 * Checks and rewards achievements (both daily bounties and trophies/hidden gems) based on user actions.
 */
export async function checkAndRewardAchievements(
  userId: string,
  actionType: "CREATE_COURSE" | "COMPLETE_LESSON" | "COMPLETE_QUIZ" | "LEVEL_UP",
  details: {
    courseTitle?: string;
    subtopicTitle?: string;
    isCorrect?: boolean;
    citadelLevel?: number;
  },
  updateUserStats: (xp: number, gems: number) => Promise<void>
): Promise<RewardResult> {
  const result: RewardResult = {
    completedBounties: [],
    unlockedTrophies: [],
  };

  if (!userId) return result;

  try {
    // 1. Evaluate Daily Bounties
    if (actionType !== "LEVEL_UP") {
      const { data: activeBounties, error: bountyError } = await supabase
        .from("daily_bounties")
        .select("*")
        .eq("user_id", userId)
        .eq("completed", false);

      if (bountyError) {
        console.error("[AchievementService] Error fetching uncompleted daily bounties:", bountyError);
      } else if (activeBounties && activeBounties.length > 0) {
        for (const bounty of activeBounties) {
          let isMatch = false;
          const taskLower = bounty.task.toLowerCase();

          if (actionType === "CREATE_COURSE") {
            const keywords = ["forge", "create", "campaign", "scribe", "enroll", "explore", "start a new"];
            isMatch = keywords.some((k) => taskLower.includes(k));
          } else if (actionType === "COMPLETE_LESSON") {
            const keywords = ["study", "milestone", "lesson", "progress", "slay", "learning task"];
            isMatch = keywords.some((k) => taskLower.includes(k));
            if (!isMatch && details.courseTitle) {
              isMatch = taskLower.includes(details.courseTitle.toLowerCase());
            }
          } else if (actionType === "COMPLETE_QUIZ") {
            const keywords = ["quiz", "slay", "learning task"];
            isMatch = keywords.some((k) => taskLower.includes(k));
          }

          if (isMatch) {
            // Mark bounty completed in the database
            const { error: updateErr } = await supabase
              .from("daily_bounties")
              .update({ completed: true })
              .eq("id", bounty.id);

            if (updateErr) {
              console.error(`[AchievementService] Error updating bounty completion for ${bounty.id}:`, updateErr);
            } else {
              // Reward user stats
              const xpReward = bounty.type === "xp" ? bounty.reward_value : 0;
              const gemReward = (bounty.type === "gems" || bounty.type === "coins") ? bounty.reward_value : 0;

              if (xpReward > 0 || gemReward > 0) {
                await updateUserStats(xpReward, gemReward);
              }

              result.completedBounties.push({
                task: bounty.task,
                reward: bounty.reward,
                rewardValue: bounty.reward_value,
                type: bounty.type,
              });
            }
          }
        }
      }
    }

    // 2. Evaluate Trophies (Hidden Gems)
    // Fetch currently unlocked trophy IDs for this user
    const { data: unlockedTrophyData, error: utErr } = await supabase
      .from("user_trophies")
      .select("trophy_id")
      .eq("user_id", userId);

    if (utErr) {
      console.error("[AchievementService] Error fetching unlocked user trophies:", utErr);
      return result;
    }

    const unlockedSet = new Set((unlockedTrophyData || []).map((r) => r.trophy_id));

    // Fetch all available trophies configs
    const { data: allTrophies, error: trophiesErr } = await supabase
      .from("trophies")
      .select("*");

    if (trophiesErr || !allTrophies) {
      console.error("[AchievementService] Error fetching trophies definitions:", trophiesErr);
      return result;
    }

    for (const trophy of allTrophies) {
      if (unlockedSet.has(trophy.id)) continue; // Already unlocked

      let shouldUnlock = false;

      if (trophy.id === "campaign-forger" && actionType === "CREATE_COURSE") {
        // Count total user courses
        const { count, error: countErr } = await supabase
          .from("user_courses")
          .select("*", { count: "exact", head: true })
          .eq("user_id", userId);

        if (!countErr && count !== null && count >= 3) {
          shouldUnlock = true;
        }
      } 
      
      else if (trophy.id === "night-owl" && (actionType === "COMPLETE_LESSON" || actionType === "COMPLETE_QUIZ")) {
        const hour = new Date().getHours();
        if (hour >= 0 && hour < 4) {
          shouldUnlock = true;
        }
      } 
      
      else if (trophy.id === "perfect-ace" && actionType === "COMPLETE_QUIZ") {
        if (details.isCorrect) {
          shouldUnlock = true;
        }
      } 
      
      else if (trophy.id === "citadel-builder") {
        if (details.citadelLevel && details.citadelLevel >= 5) {
          shouldUnlock = true;
        } else {
          // Fallback: check user level in database
          const { data: uData } = await supabase
            .from("users")
            .select("citadel_level")
            .eq("id", userId)
            .single();
          if (uData && uData.citadel_level >= 5) {
            shouldUnlock = true;
          }
        }
      } 
      
      else if (trophy.id === "7-day-streak" && actionType === "COMPLETE_LESSON") {
        // Retrieve all subtopics to check consecutive days of completions
        const { data: courses, error: coursesErr } = await supabase
          .from("user_courses")
          .select(`
            id,
            chapters (
              id,
              subtopics (
                id,
                completed,
                updated_at
              )
            )
          `)
          .eq("user_id", userId);

        if (!coursesErr && courses) {
          const completionDates = new Set<string>();
          for (const course of courses) {
            if (course.chapters) {
              for (const chapter of course.chapters) {
                if (chapter.subtopics) {
                  for (const subtopic of chapter.subtopics) {
                    if (subtopic.completed && subtopic.updated_at) {
                      const dateStr = new Date(subtopic.updated_at).toISOString().split("T")[0];
                      completionDates.add(dateStr);
                    }
                  }
                }
              }
            }
          }
          if (hasSevenDayStreak(completionDates)) {
            shouldUnlock = true;
          }
        }
      }

      if (shouldUnlock) {
        // Insert into user_trophies to mark earned
        const { error: unlockErr } = await supabase
          .from("user_trophies")
          .insert({
            id: `${userId}_${trophy.id}`,
            user_id: userId,
            trophy_id: trophy.id,
            earned_at: new Date().toISOString(),
          });

        if (unlockErr) {
          console.error(`[AchievementService] Error unlocking trophy ${trophy.id}:`, unlockErr);
        } else {
          // Award trophy rewards
          await updateUserStats(trophy.xp_reward, trophy.gem_reward);
          result.unlockedTrophies.push({
            title: trophy.title,
            description: trophy.description,
            xpReward: trophy.xp_reward,
            gemReward: trophy.gem_reward,
          });
        }
      }
    }
  } catch (err) {
    console.error("[AchievementService] Exception during achievements check:", err);
  }

  return result;
}

function hasSevenDayStreak(completionDates: Set<string>): boolean {
  const sortedDates = Array.from(completionDates).sort((a, b) => b.localeCompare(a));
  if (sortedDates.length < 7) return false;

  for (let i = 0; i <= sortedDates.length - 7; i++) {
    let consecutive = true;
    let current = new Date(sortedDates[i]);
    for (let j = 1; j < 7; j++) {
      const expected = new Date(current);
      expected.setDate(expected.getDate() - 1);
      const expectedStr = expected.toISOString().split("T")[0];
      if (!completionDates.has(expectedStr)) {
        consecutive = false;
        break;
      }
      current = expected;
    }
    if (consecutive) return true;
  }
  return false;
}
