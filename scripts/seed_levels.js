require("dotenv").config();
const postgres = require("postgres");

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL is not defined in env!");
  process.exit(1);
}

const sql = postgres(databaseUrl);

const levelsToInsert = [
  { level: 1, xp_required: 0, coins_required: 0, coins_reward: 0, title: "Nomad Cadet" },
  { level: 2, xp_required: 500, coins_required: 0, coins_reward: 50, title: "Nomad Cadet" },
  { level: 3, xp_required: 1000, coins_required: 10, coins_reward: 50, title: "Nomad Cadet" },
  { level: 4, xp_required: 1500, coins_required: 20, coins_reward: 50, title: "Nomad Cadet" },
  { level: 5, xp_required: 2000, coins_required: 50, coins_reward: 100, title: "Code Apprentice" },
  { level: 6, xp_required: 2500, coins_required: 60, coins_reward: 100, title: "Code Apprentice" },
  { level: 7, xp_required: 3000, coins_required: 70, coins_reward: 100, title: "Code Apprentice" },
  { level: 8, xp_required: 3500, coins_required: 80, coins_reward: 100, title: "Code Apprentice" },
  { level: 9, xp_required: 4000, coins_required: 90, coins_reward: 100, title: "Code Apprentice" },
  { level: 10, xp_required: 4500, coins_required: 150, coins_reward: 200, title: "Aether Knight" },
  { level: 11, xp_required: 5000, coins_required: 170, coins_reward: 200, title: "Aether Knight" },
  { level: 12, xp_required: 5500, coins_required: 190, coins_reward: 200, title: "Aether Knight" },
  { level: 13, xp_required: 6000, coins_required: 210, coins_reward: 200, title: "Aether Knight" },
  { level: 14, xp_required: 6500, coins_required: 230, coins_reward: 200, title: "Aether Knight" },
  { level: 15, xp_required: 7000, coins_required: 350, coins_reward: 300, title: "Neural Sorcerer" },
  { level: 16, xp_required: 7500, coins_required: 380, coins_reward: 300, title: "Neural Sorcerer" },
  { level: 17, xp_required: 8000, coins_required: 410, coins_reward: 300, title: "Neural Sorcerer" },
  { level: 18, xp_required: 8500, coins_required: 440, coins_reward: 300, title: "Neural Sorcerer" },
  { level: 19, xp_required: 9000, coins_required: 470, coins_reward: 300, title: "Neural Sorcerer" },
  { level: 20, xp_required: 9500, coins_required: 600, coins_reward: 500, title: "Citadel Archmage" }
];

async function seed() {
  console.log("Seeding levels...");
  try {
    for (const lvl of levelsToInsert) {
      console.log(`Inserting level ${lvl.level}: ${lvl.title} (${lvl.xp_required} XP, ${lvl.coins_required} coins required, ${lvl.coins_reward} coins reward)`);
      await sql`
        INSERT INTO levels (level, xp_required, coins_required, coins_reward, title, created_at, updated_at)
        VALUES (${lvl.level}, ${lvl.xp_required}, ${lvl.coins_required}, ${lvl.coins_reward}, ${lvl.title}, NOW(), NOW())
        ON CONFLICT (level) 
        DO UPDATE SET 
          xp_required = EXCLUDED.xp_required,
          coins_required = EXCLUDED.coins_required,
          coins_reward = EXCLUDED.coins_reward,
          title = EXCLUDED.title,
          updated_at = NOW()
      `;
    }
    console.log("Seeding completed successfully!");
  } catch (error) {
    console.error("Error seeding levels:", error);
  } finally {
    await sql.end();
  }
}

seed();
