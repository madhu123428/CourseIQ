import { pgTable, text, timestamp, integer, boolean, doublePrecision } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const users = pgTable("users", {
  id: text("id").primaryKey().notNull(), // Maps to Clerk User ID
  email: text("email").notNull(),
  displayName: text("display_name"),
  xp: integer("xp").default(0).notNull(),
  gems: integer("gems").default(0).notNull(),
  citadelLevel: integer("citadel_level").default(1).notNull(),
  isPaid: boolean("is_paid").default(false).notNull(),
  streak: integer("streak").default(0).notNull(),
  lastStreakUpdate: timestamp("last_streak_update", { withTimezone: true }),
  avatarId: text("avatar_id").default("hacker").notNull(),
  bio: text("bio").default("A mysterious cadet training in the cyber frontier.").notNull(),
  faction: text("faction").default("Independent").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export const levels = pgTable("levels", {
  level: integer("level").primaryKey().notNull(), // e.g. 1, 2, 3...
  xpRequired: integer("xp_required").notNull(), // Total cumulative XP needed to reach this level
  coinsRequired: integer("coins_required").default(0).notNull(), // Coins needed to reach this level
  coinsReward: integer("coins_reward").default(0).notNull(), // Coins (gems) rewarded on reaching this level
  title: text("title").notNull(), // Level title e.g. "Nomad Cadet", "Code Apprentice"
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Level = typeof levels.$inferSelect;
export type NewLevel = typeof levels.$inferInsert;

export const userCourses = pgTable("user_courses", {
  id: text("id").primaryKey().notNull(), // E.g. user_id + "_" + course_id
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  courseId: text("course_id").notNull(),
  title: text("title").notNull(),
  progress: doublePrecision("progress").default(0.0).notNull(), // Range 0.0 - 1.0
  lessonsCount: integer("lessons_count").default(10).notNull(),
  completedLessons: integer("completed_lessons").default(0).notNull(),
  nextLesson: text("next_lesson").notNull(),
  xpReward: integer("xp_reward").default(100).notNull(),
  gemReward: integer("gem_reward").default(10).notNull(),
  accentColor: text("accent_color").default("#a855f7").notNull(),
  isActive: boolean("is_active").default(false).notNull(),
  difficulty: text("difficulty").default("easy").notNull(),
  courseData: text("course_data"),
  imagePrompt: text("image_prompt"),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type UserCourse = typeof userCourses.$inferSelect;
export type NewUserCourse = typeof userCourses.$inferInsert;

export const dailyBounties = pgTable("daily_bounties", {
  id: text("id").primaryKey().notNull(), // Unique string e.g. user_id + "_" + bounty_id
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  task: text("task").notNull(),
  reward: text("reward").notNull(),
  rewardValue: integer("reward_value").notNull(),
  type: text("type").notNull(), // "xp" | "gems" | "coins"
  completed: boolean("completed").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export type DailyBounty = typeof dailyBounties.$inferSelect;
export type NewDailyBounty = typeof dailyBounties.$inferInsert;

export const trophies = pgTable("trophies", {
  id: text("id").primaryKey().notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  conditionText: text("condition_text").notNull(),
  iconName: text("icon_name").notNull(), // e.g. "medal", "shield", "trophy", "fort", "chest"
  xpReward: integer("xp_reward").default(0).notNull(),
  gemReward: integer("gem_reward").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Trophy = typeof trophies.$inferSelect;
export type NewTrophy = typeof trophies.$inferInsert;

export const userTrophies = pgTable("user_trophies", {
  id: text("id").primaryKey().notNull(), // user_id + "_" + trophy_id
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  trophyId: text("trophy_id").references(() => trophies.id, { onDelete: "cascade" }).notNull(),
  earnedAt: timestamp("earned_at", { withTimezone: true }).defaultNow().notNull(),
});

export type UserTrophy = typeof userTrophies.$inferSelect;
export type NewUserTrophy = typeof userTrophies.$inferInsert;

export const userDailyActivity = pgTable("user_daily_activity", {
  id: text("id").primaryKey().notNull(), // user_id + "_" + date (YYYY-MM-DD)
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  date: text("date").notNull(), // "YYYY-MM-DD"
  xpEarned: integer("xp_earned").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type UserDailyActivity = typeof userDailyActivity.$inferSelect;
export type NewUserDailyActivity = typeof userDailyActivity.$inferInsert;

export const chapters = pgTable("chapters", {
  id: text("id").primaryKey().notNull(),
  userCourseId: text("user_course_id").references(() => userCourses.id, { onDelete: "cascade" }).notNull(),
  title: text("title").notNull(),
  sortOrder: integer("sort_order").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Chapter = typeof chapters.$inferSelect;
export type NewChapter = typeof chapters.$inferInsert;

export const subtopics = pgTable("subtopics", {
  id: text("id").primaryKey().notNull(),
  chapterId: text("chapter_id").references(() => chapters.id, { onDelete: "cascade" }).notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  sortOrder: integer("sort_order").notNull(),
  completed: boolean("completed").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Subtopic = typeof subtopics.$inferSelect;
export type NewSubtopic = typeof subtopics.$inferInsert;

export const quizzes = pgTable("quizzes", {
  id: text("id").primaryKey().notNull(),
  subtopicId: text("subtopic_id").references(() => subtopics.id, { onDelete: "cascade" }).notNull(),
  question: text("question").notNull(),
  options: text("options").notNull(),
  correctIndex: integer("correct_index").notNull(),
  explanation: text("explanation").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Quiz = typeof quizzes.$inferSelect;
export type NewQuiz = typeof quizzes.$inferInsert;

// Relational Connections / Mappings
export const userCoursesRelations = relations(userCourses, ({ many }) => ({
  chapters: many(chapters),
}));

export const chaptersRelations = relations(chapters, ({ one, many }) => ({
  userCourse: one(userCourses, {
    fields: [chapters.userCourseId],
    references: [userCourses.id],
  }),
  subtopics: many(subtopics),
}));

export const subtopicsRelations = relations(subtopics, ({ one, many }) => ({
  chapter: one(chapters, {
    fields: [subtopics.chapterId],
    references: [chapters.id],
  }),
  quizzes: many(quizzes), // Subtopic to Quiz relation
}));

export const quizzesRelations = relations(quizzes, ({ one }) => ({
  subtopic: one(subtopics, {
    fields: [quizzes.subtopicId],
    references: [subtopics.id],
  }),
}));



