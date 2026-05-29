require("dotenv").config();
const postgres = require("postgres");

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL is not defined in env!");
  process.exit(1);
}

const sql = postgres(databaseUrl);

const trophiesToInsert = [
  {
    id: "7-day-streak",
    title: "7-Day Streak",
    description: "Keep the fire burning! Learn every day for a full week of consistent progress.",
    condition_text: "Learn for 7 consecutive days",
    icon_name: "medal",
    xp_reward: 100,
    gem_reward: 20,
  },
  {
    id: "night-owl",
    title: "Night Owl",
    description: "Slay the curriculum past midnight when the world sleeps.",
    condition_text: "Complete a lesson between 12 AM and 4 AM",
    icon_name: "shield",
    xp_reward: 50,
    gem_reward: 10,
  },
  {
    id: "perfect-ace",
    title: "Perfect Ace",
    description: "Flawless victory! Score 100% on a lesson quiz to prove absolute mastery.",
    condition_text: "Score 100% on any lesson quiz",
    icon_name: "trophy",
    xp_reward: 150,
    gem_reward: 30,
  },
  {
    id: "citadel-builder",
    title: "Citadel Builder",
    description: "Evolve your main Citadel to security Rank 5.",
    condition_text: "Reach Citadel Level 5",
    icon_name: "fort",
    xp_reward: 200,
    gem_reward: 50,
  },
  {
    id: "campaign-forger",
    title: "Campaign Forger",
    description: "Forge custom campaign maps from thin air using the AI Scribe.",
    condition_text: "Forge 3 custom AI campaigns",
    icon_name: "chest",
    xp_reward: 120,
    gem_reward: 25,
  },
  {
    id: "first-ascent",
    title: "First Ascent",
    description: "Summoned your first learning campaign and began your journey.",
    condition_text: "Enrolled in your first course",
    icon_name: "medal",
    xp_reward: 50,
    gem_reward: 10,
  },
  {
    id: "grand-scholar",
    title: "Grand Scholar",
    description: "Complete 10 campaigns on any subject to gain tenure.",
    condition_text: "Complete 10 total campaigns",
    icon_name: "trophy",
    xp_reward: 250,
    gem_reward: 50,
  },
  {
    id: "gem-hoarder",
    title: "Gem Hoarder",
    description: "Amass a fortune of 500 gems in your vault.",
    condition_text: "Own 500 gems concurrently",
    icon_name: "chest",
    xp_reward: 100,
    gem_reward: 20,
  },
  {
    id: "speed-runner",
    title: "Speed Runner",
    description: "Complete a lesson quiz in record time (under 60 seconds).",
    condition_text: "Finish quiz in < 60s",
    icon_name: "shield",
    xp_reward: 50,
    gem_reward: 10,
  },
];

async function seed() {
  console.log("Seeding trophies...");
  try {
    for (const t of trophiesToInsert) {
      console.log(`Inserting trophy ${t.id}: "${t.title}"`);
      await sql`
        INSERT INTO trophies (id, title, description, condition_text, icon_name, xp_reward, gem_reward, created_at, updated_at)
        VALUES (${t.id}, ${t.title}, ${t.description}, ${t.condition_text}, ${t.icon_name}, ${t.xp_reward}, ${t.gem_reward}, NOW(), NOW())
        ON CONFLICT (id) 
        DO UPDATE SET 
          title = EXCLUDED.title,
          description = EXCLUDED.description,
          condition_text = EXCLUDED.condition_text,
          icon_name = EXCLUDED.icon_name,
          xp_reward = EXCLUDED.xp_reward,
          gem_reward = EXCLUDED.gem_reward,
          updated_at = NOW()
      `;
    }
    console.log("Seeding trophies completed successfully!");
  } catch (error) {
    console.error("Error seeding trophies:", error);
  } finally {
    await sql.end();
  }
}

seed();
