import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useUser, useAuth } from "@clerk/expo";
import { supabase } from "@/lib/supabase";
import { User, Level, UserCourse, Trophy, UserTrophy } from "@/db/schema";
import * as SecureStore from "expo-secure-store";
import { requestNotificationPermissions, sendLocalNotification } from "@/lib/notificationHelper";
import { checkAndRewardAchievements } from "@/lib/achievementService";
import { Alert, Platform } from "react-native";
import Purchases, { LOG_LEVEL } from "react-native-purchases";

const base64Encode = (str: string): string => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  for (let i = 0; i < str.length; i += 3) {
    const c1 = str.charCodeAt(i);
    const c2 = i + 1 < str.length ? str.charCodeAt(i + 1) : NaN;
    const c3 = i + 2 < str.length ? str.charCodeAt(i + 2) : NaN;

    const byte1 = c1 >> 2;
    const byte2 = ((c1 & 3) << 4) | (isNaN(c2) ? 0 : c2 >> 4);
    const byte3 = isNaN(c2) ? 64 : ((c2 & 15) << 2) | (isNaN(c3) ? 0 : c3 >> 6);
    const byte4 = isNaN(c3) ? 64 : c3 & 63;

    output += chars.charAt(byte1) +
              chars.charAt(byte2) +
              (byte3 === 64 ? "=" : chars.charAt(byte3)) +
              (byte4 === 64 ? "=" : chars.charAt(byte4));
  }
  return output;
};

export interface GeneratingCourse {
  id: string;
topic: string;
  difficulty: string;
  step: string;
  percent: number;
}

interface UserContextType {
  dbUser: User | null;
  isLoadingDbUser: boolean;
  refetchDbUser: () => Promise<void>;
  updateUserStats: (xpGain: number, gemsGain: number) => Promise<void>;
  claimDailyStreak: () => Promise<{ success: boolean; streakCount: number; alreadyClaimed: boolean }>;
  updateUserProfile: (profileUpdates: { avatarId?: string; bio?: string; faction?: string }) => Promise<void>;
  levels: Level[];
  enrolledCourses: UserCourse[];
  activeCourse: UserCourse | null;
  isLoadingCourses: boolean;
  enrollInCourse: (
    courseId: string,
    title: string,
    lessonsCount?: number,
    xpReward?: number,
    gemReward?: number,
    accentColor?: string
  ) => Promise<void>;
  createCustomCourse: (
    title: string,
    difficulty?: string,
    courseData?: string | null,
    imagePrompt?: string | null,
    imageUrl?: string | null,
    lessonsCount?: number
  ) => Promise<void>;
  setActiveCourse: (courseId: string) => Promise<void>;
  refetchCourses: () => Promise<void>;
  trophies: Trophy[];
  userTrophies: UserTrophy[];
  refetchTrophies: () => Promise<void>;
  toggleUserPaidStatus: () => Promise<void>;
  generatingCourses: GeneratingCourse[];
  generateCourse: (topic: string, difficulty: "easy" | "medium" | "hard") => Promise<void>;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => Promise<void>;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => Promise<void>;
  hapticsEnabled: boolean;
  setHapticsEnabled: (enabled: boolean) => Promise<void>;
}

const UserContext = createContext<UserContextType>({
  dbUser: null,
  isLoadingDbUser: true,
  refetchDbUser: async () => {},
  updateUserStats: async () => {},
  claimDailyStreak: async () => ({ success: false, streakCount: 0, alreadyClaimed: false }),
  updateUserProfile: async () => {},
  levels: [],
  enrolledCourses: [],
  activeCourse: null,
  isLoadingCourses: true,
  enrollInCourse: async () => {},
  createCustomCourse: async () => {},
  setActiveCourse: async () => {},
  refetchCourses: async () => {},
  trophies: [],
  userTrophies: [],
  refetchTrophies: async () => {},
  toggleUserPaidStatus: async () => {},
  generatingCourses: [],
  generateCourse: async () => {},
  notificationsEnabled: true,
  setNotificationsEnabled: async () => {},
  soundEnabled: true,
  setSoundEnabled: async () => {},
  hapticsEnabled: true,
  setHapticsEnabled: async () => {},
});

function mapDbUser(data: any): User {
  return {
    id: data.id,
    email: data.email,
    displayName: data.display_name || "Cadet",
    xp: data.xp ?? 0,
    gems: data.gems ?? 0,
    citadelLevel: data.citadel_level ?? 1,
    isPaid: data.is_paid ?? false,
    streak: data.streak ?? 0,
    lastStreakUpdate: data.last_streak_update ? new Date(data.last_streak_update) : null,
    avatarId: data.avatar_id || "hacker",
    bio: data.bio || "A mysterious cadet training in the cyber frontier.",
    faction: data.faction || "Independent",
    createdAt: data.created_at ? new Date(data.created_at) : new Date(),
    updatedAt: data.updated_at ? new Date(data.updated_at) : new Date(),
  };
}

function mapDbLevel(data: any): Level {
  return {
    level: data.level,
    xpRequired: data.xp_required ?? 0,
    coinsRequired: data.coins_required ?? 0,
    coinsReward: data.coins_reward ?? 0,
    title: data.title || "Nomad Cadet",
    createdAt: data.created_at ? new Date(data.created_at) : new Date(),
    updatedAt: data.updated_at ? new Date(data.updated_at) : new Date(),
  };
}

function mapDbCourse(data: any): UserCourse {
  return {
    id: data.id,
    userId: data.user_id,
    courseId: data.course_id,
    title: data.title,
    progress: data.progress ?? 0.0,
    lessonsCount: data.lessons_count ?? 10,
    completedLessons: data.completed_lessons ?? 0,
    nextLesson: data.next_lesson || "Getting Started",
    xpReward: data.xp_reward ?? 100,
    gemReward: data.gem_reward ?? 10,
    accentColor: data.accent_color || "#a855f7",
    isActive: data.is_active ?? false,
    difficulty: data.difficulty || "easy",
    courseData: data.course_data || null,
    imagePrompt: data.image_prompt || null,
    imageUrl: data.image_url || null,
    createdAt: data.created_at ? new Date(data.created_at) : new Date(),
    updatedAt: data.updated_at ? new Date(data.updated_at) : new Date(),
  };
}

function mapDbTrophy(data: any): Trophy {
  return {
    id: data.id,
    title: data.title,
    description: data.description,
    conditionText: data.condition_text || data.conditionText || "",
    iconName: data.icon_name || data.iconName || "medal",
    xpReward: data.xp_reward ?? data.xpReward ?? 0,
    gemReward: data.gem_reward ?? data.gemReward ?? 0,
    createdAt: data.created_at ? new Date(data.created_at) : new Date(),
    updatedAt: data.updated_at ? new Date(data.updated_at) : new Date(),
  };
}

function mapDbUserTrophy(data: any): UserTrophy {
  return {
    id: data.id,
    userId: data.user_id || data.userId,
    trophyId: data.trophy_id || data.trophyId,
    earnedAt: data.earned_at ? new Date(data.earned_at) : new Date(),
  };
}

const FALLBACK_LEVELS: Level[] = [
  { level: 1, xpRequired: 0, coinsRequired: 0, coinsReward: 0, title: "Nomad Cadet", createdAt: new Date(), updatedAt: new Date() },
  { level: 2, xpRequired: 500, coinsRequired: 0, coinsReward: 50, title: "Nomad Cadet", createdAt: new Date(), updatedAt: new Date() },
  { level: 3, xpRequired: 1000, coinsRequired: 10, coinsReward: 50, title: "Nomad Cadet", createdAt: new Date(), updatedAt: new Date() },
  { level: 4, xpRequired: 1500, coinsRequired: 20, coinsReward: 50, title: "Nomad Cadet", createdAt: new Date(), updatedAt: new Date() },
  { level: 5, xpRequired: 2000, coinsRequired: 50, coinsReward: 100, title: "Code Apprentice", createdAt: new Date(), updatedAt: new Date() },
  { level: 6, xpRequired: 2500, coinsRequired: 60, coinsReward: 100, title: "Code Apprentice", createdAt: new Date(), updatedAt: new Date() },
  { level: 7, xpRequired: 3000, coinsRequired: 70, coinsReward: 100, title: "Code Apprentice", createdAt: new Date(), updatedAt: new Date() },
  { level: 8, xpRequired: 3500, coinsRequired: 80, coinsReward: 100, title: "Code Apprentice", createdAt: new Date(), updatedAt: new Date() },
  { level: 9, xpRequired: 4000, coinsRequired: 90, coinsReward: 100, title: "Code Apprentice", createdAt: new Date(), updatedAt: new Date() },
  { level: 10, xpRequired: 4500, coinsRequired: 150, coinsReward: 200, title: "Aether Knight", createdAt: new Date(), updatedAt: new Date() },
  { level: 11, xpRequired: 5000, coinsRequired: 170, coinsReward: 200, title: "Aether Knight", createdAt: new Date(), updatedAt: new Date() },
  { level: 12, xpRequired: 5500, coinsRequired: 190, coinsReward: 200, title: "Aether Knight", createdAt: new Date(), updatedAt: new Date() },
  { level: 13, xpRequired: 6000, coinsRequired: 210, coinsReward: 200, title: "Aether Knight", createdAt: new Date(), updatedAt: new Date() },
  { level: 14, xpRequired: 6500, coinsRequired: 230, coinsReward: 200, title: "Aether Knight", createdAt: new Date(), updatedAt: new Date() },
  { level: 15, xpRequired: 7000, coinsRequired: 350, coinsReward: 300, title: "Neural Sorcerer", createdAt: new Date(), updatedAt: new Date() },
  { level: 16, xpRequired: 7500, coinsRequired: 380, coinsReward: 300, title: "Neural Sorcerer", createdAt: new Date(), updatedAt: new Date() },
  { level: 17, xpRequired: 8000, coinsRequired: 410, coinsReward: 300, title: "Neural Sorcerer", createdAt: new Date(), updatedAt: new Date() },
  { level: 18, xpRequired: 8500, coinsRequired: 440, coinsReward: 300, title: "Neural Sorcerer", createdAt: new Date(), updatedAt: new Date() },
  { level: 19, xpRequired: 9000, coinsRequired: 470, coinsReward: 300, title: "Neural Sorcerer", createdAt: new Date(), updatedAt: new Date() },
  { level: 20, xpRequired: 9500, coinsRequired: 600, coinsReward: 500, title: "Citadel Archmage", createdAt: new Date(), updatedAt: new Date() }
];

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoaded: isClerkUserLoaded } = useUser();
  const { isSignedIn, isLoaded: isClerkAuthLoaded } = useAuth();
  const [dbUser, setDbUser] = useState<User | null>(null);
  const [levels, setLevels] = useState<Level[]>([]);
  const [isLoadingDbUser, setIsLoadingDbUser] = useState<boolean>(true);
  const [syncedUserId, setSyncedUserId] = useState<string | null>(null);
  const syncInProgressRef = useRef<string | null>(null);

  // Course State variables
  const [enrolledCourses, setEnrolledCourses] = useState<UserCourse[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState<boolean>(true);
  const [generatingCourses, setGeneratingCourses] = useState<GeneratingCourse[]>([]);
  const [notificationsEnabled, setNotificationsEnabledState] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(true);
  const [hapticsEnabled, setHapticsEnabledState] = useState<boolean>(true);

  // Active course selector
  const activeCourse = enrolledCourses.find((c) => c.isActive) || null;

  // Trophy State variables
  const [trophies, setTrophies] = useState<Trophy[]>([]);
  const [userTrophies, setUserTrophies] = useState<UserTrophy[]>([]);

  const fetchTrophies = useCallback(async () => {
    if (!isSignedIn || !user) {
      setTrophies([]);
      setUserTrophies([]);
      return;
    }

    try {
      console.log(`[UserSync] Fetching trophies for user: ${user.id}`);
      const [{ data: allTrophies, error: trophiesError }, { data: earnedTrophies, error: earnedError }] = await Promise.all([
        supabase.from("trophies").select("*").order("id", { ascending: true }),
        supabase.from("user_trophies").select("*").eq("user_id", user.id)
      ]);

      if (trophiesError) {
        console.error("[UserSync] Error fetching available trophies:", trophiesError);
      } else if (allTrophies) {
        setTrophies(allTrophies.map(mapDbTrophy));
      }

      if (earnedError) {
        console.error("[UserSync] Error fetching user earned trophies:", earnedError);
      } else if (earnedTrophies) {
        setUserTrophies(earnedTrophies.map(mapDbUserTrophy));
      }
    } catch (err) {
      console.error("[UserSync] Exception in fetchTrophies:", err);
    }
  }, [isSignedIn, user]);

  const fetchCourses = useCallback(async () => {
    if (!isSignedIn || !user) {
      setEnrolledCourses([]);
      setIsLoadingCourses(false);
      return;
    }

    try {
      setIsLoadingCourses(true);
      console.log(`[UserSync] Fetching enrolled courses for user: ${user.id}`);
      const { data, error } = await supabase
        .from("user_courses")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("[UserSync] Error fetching user courses:", error);
      } else if (data) {
        console.log(`[UserSync] Fetched ${data.length} enrolled courses.`);
        setEnrolledCourses(data.map(mapDbCourse));
      }
    } catch (err) {
      console.error("[UserSync] Exception in fetchCourses:", err);
    } finally {
      setIsLoadingCourses(false);
    }
  }, [isSignedIn, user]);

  const fetchAndSyncUser = useCallback(async () => {
    if (!isSignedIn || !user) {
      setDbUser(null);
      setIsLoadingDbUser(false);
      setSyncedUserId(null);
      syncInProgressRef.current = null;
      return;
    }

    // Prevent concurrent syncs for the same user ID
    if (syncInProgressRef.current === user.id || syncedUserId === user.id) {
      return;
    }

    try {
      syncInProgressRef.current = user.id;
      setIsLoadingDbUser(true);
      console.log(`[UserSync] Checking database for user ID: ${user.id}`);
      
      // 1. Query database for existing user profile and levels in parallel
      const [{ data: existingUser, error: fetchError }, { data: levelsData, error: levelsError }] = await Promise.all([
        supabase.from("users").select("*").eq("id", user.id).single(),
        supabase.from("levels").select("*").order("level", { ascending: true })
      ]);

      if (fetchError && fetchError.code !== "PGRST116") {
        // Log other database errors, but still proceed
        console.error("[UserSync] Error fetching user profile:", fetchError);
      }

      if (levelsError) {
        console.error("[UserSync] Error fetching levels config:", levelsError);
      } else if (levelsData) {
        console.log(`[UserSync] Fetched ${levelsData.length} levels from DB.`);
        setLevels(levelsData.map(mapDbLevel));
      }

      if (existingUser) {
        console.log("[UserSync] Existing user verified in DB.");
        setDbUser(mapDbUser(existingUser));
      } else {
        // 2. User is new or does not exist in DB yet, insert them
        console.log("[UserSync] New user detected or profile missing. Saving to DB...");
        
        const email = user.emailAddresses[0]?.emailAddress || "";
        const displayName = user.fullName || user.username || email.split("@")[0] || "Cadet";

        const { data: newUser, error: insertError } = await supabase
          .from("users")
          .insert({
            id: user.id,
            email: email,
            display_name: displayName,
            xp: 0,
            gems: 0,
            citadel_level: 1,
          })
          .select()
          .single();

        if (insertError) {
          if (insertError.code === "23505") {
            console.log("[UserSync] Profile already exists in DB (insert conflict), fetching existing profile...");
          } else {
            console.error("[UserSync] Error creating user profile in DB:", insertError);
          }
          // If insert fails (e.g. RLS block or conflict), try a fallback fetch
          const { data: fallbackUser } = await supabase
            .from("users")
            .select("*")
            .eq("id", user.id)
            .single();

          if (fallbackUser) {
            setDbUser(mapDbUser(fallbackUser));
          }
        } else if (newUser) {
          console.log("[UserSync] New user profile created successfully.");
          setDbUser(mapDbUser(newUser));
        }
      }
      setSyncedUserId(user.id);
      
      // Fetch courses and trophies too
      await Promise.all([
        fetchCourses(),
        fetchTrophies()
      ]);
    } catch (err) {
      console.error("[UserSync] Critical error in sync workflow:", err);
      // Reset lock on failure so it can retry
      syncInProgressRef.current = null;
    } finally {
      setIsLoadingDbUser(false);
    }
  }, [isSignedIn, user, syncedUserId, fetchCourses, fetchTrophies]);

  const updateUserStats = useCallback(async (xpGain: number, gemsGain: number) => {
    if (!isSignedIn || !user || !dbUser) return;

    try {
      const newXp = Math.max(0, dbUser.xp + xpGain);
      const newGems = Math.max(0, dbUser.gems + gemsGain);
      
      // Determine level dynamically based on levels from database or fallback
      const activeLevels = levels.length > 0 ? levels : FALLBACK_LEVELS;
      let newLevel = 1;
      for (const lvl of activeLevels) {
        if (newXp >= lvl.xpRequired && newGems >= lvl.coinsRequired) {
          newLevel = Math.max(newLevel, lvl.level);
        }
      }

      // Update local state immediately for snappy UI feel
      const updatedUser = {
        ...dbUser,
        xp: newXp,
        gems: newGems,
        citadelLevel: newLevel,
        updatedAt: new Date(),
      };
      const hasLeveledUp = newLevel > dbUser.citadelLevel;
      setDbUser(updatedUser);

      if (hasLeveledUp) {
        const matchedLevel = activeLevels.find((lvl) => lvl.level === newLevel);
        const levelTitle = matchedLevel ? matchedLevel.title : "Nomad Cadet";
        Alert.alert(
          "LEVEL UP! 🚀",
          `Congratulations Explorer! You are now Level ${newLevel} and have reached the rank of ${levelTitle}!`,
          [{ text: "OK" }]
        );
      }

      // Persist changes to Supabase users table
      const { error } = await supabase
        .from("users")
        .update({
          xp: newXp,
          gems: newGems,
          citadel_level: newLevel,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (error) {
        console.error("[UserSync] Error updating user stats in DB:", error);
        // Fallback to reload state from DB on error
        const { data } = await supabase
          .from("users")
          .select("*")
          .eq("id", user.id)
          .single();
        if (data) {
          setDbUser(mapDbUser(data));
        }
      } else {
        if (xpGain > 0) {
          (async () => {
            try {
              const dateStr = new Date().toLocaleDateString("sv-SE");
              const activityId = `${user.id}_${dateStr}`;
              
              const { data: existingActivity } = await supabase
                .from("user_daily_activity")
                .select("xp_earned")
                .eq("id", activityId)
                .single();

              const currentXp = existingActivity?.xp_earned ?? 0;
              await supabase
                .from("user_daily_activity")
                .upsert({
                  id: activityId,
                  user_id: user.id,
                  date: dateStr,
                  xp_earned: currentXp + xpGain,
                  updated_at: new Date().toISOString(),
                });
            } catch (e) {
              console.error("[UserSync] Error logging daily XP activity:", e);
            }
          })();
        }

        // Unlock citadel-builder if Citadel Level 5 is reached
        if (newLevel >= 5 && dbUser.citadelLevel < 5) {
          (async () => {
            try {
              const { data: existing } = await supabase
                .from("user_trophies")
                .select("id")
                .eq("user_id", user.id)
                .eq("trophy_id", "citadel-builder")
                .single();
                
              if (!existing) {
                await supabase
                  .from("user_trophies")
                  .insert({
                    id: `${user.id}_citadel-builder`,
                    user_id: user.id,
                    trophy_id: "citadel-builder",
                    earned_at: new Date().toISOString()
                  });
                  
                await updateUserStats(200, 50);
                await fetchTrophies();
                
                if (notificationsEnabled) {
                  const permitted = await requestNotificationPermissions();
                  if (permitted) {
                    await sendLocalNotification(
                      "New Achievement Unlocked! 💎",
                      "Unlocked: Citadel Builder! Earned 200 XP and 50 Gems!"
                    );
                  }
                }
              }
            } catch (e) {
              console.error("Error unlocking citadel-builder trophy:", e);
            }
          })();
        }
      }
    } catch (err) {
      console.error("[UserSync] Exception in updateUserStats:", err);
    }
  }, [isSignedIn, user, dbUser, levels, fetchTrophies, notificationsEnabled]);

  const enrollInCourse = useCallback(async (
    courseId: string,
    title: string,
    lessonsCount = 10,
    xpReward = 100,
    gemReward = 10,
    accentColor = "#a855f7"
  ) => {
    if (!isSignedIn || !user) return;

    try {
      setIsLoadingCourses(true);
      const enrollmentId = `${user.id}_${courseId}`;

      // First, set all other courses to inactive in the database
      await supabase
        .from("user_courses")
        .update({ is_active: false })
        .eq("user_id", user.id);

      // Now insert or upsert the new course enrollment as active
      const { error } = await supabase
        .from("user_courses")
        .upsert({
          id: enrollmentId,
          user_id: user.id,
          course_id: courseId,
          title: title,
          lessons_count: lessonsCount,
          completed_lessons: 0,
          progress: 0.0,
          next_lesson: "Introduction & Fundamentals",
          xp_reward: xpReward,
          gem_reward: gemReward,
          accent_color: accentColor,
          is_active: true,
          updated_at: new Date().toISOString(),
        });

      if (error) {
        console.error("[UserSync] Error enrolling in course:", error);
      } else {
        console.log(`[UserSync] Successfully enrolled in ${title}`);
        await fetchCourses();
      }
    } catch (err) {
      console.error("[UserSync] Exception in enrollInCourse:", err);
    } finally {
      setIsLoadingCourses(false);
    }
  }, [isSignedIn, user, fetchCourses]);

  const createCustomCourse = useCallback(async (
    title: string,
    difficulty = "easy",
    courseData: string | null = null,
    imagePrompt: string | null = null,
    imageUrl: string | null = null,
    lessonsCount = 10
  ) => {
    if (!isSignedIn || !user) return;

    try {
      setIsLoadingCourses(true);
      const courseId = `custom_${Date.now()}`;
      
      const colors = ["#a855f7", "#10b981", "#38bdf8", "#f43f5e", "#fbbf24"];
      const accentColor = colors[Math.floor(Math.random() * colors.length)];
      
      const xpReward = lessonsCount * 40;
      const gemReward = lessonsCount * 5;

      const enrollmentId = `${user.id}_${courseId}`;

      // Set other courses inactive
      await supabase
        .from("user_courses")
        .update({ is_active: false })
        .eq("user_id", user.id);

      // Insert custom course
      const { error } = await supabase
        .from("user_courses")
        .insert({
          id: enrollmentId,
          user_id: user.id,
          course_id: courseId,
          title: title,
          lessons_count: lessonsCount,
          completed_lessons: 0,
          progress: 0.0,
          next_lesson: "Introduction to " + title,
          xp_reward: xpReward,
          gem_reward: gemReward,
          accent_color: accentColor,
          is_active: true,
          difficulty: difficulty,
          course_data: courseData,
          image_prompt: imagePrompt,
          image_url: imageUrl,
        });

      if (error) {
        console.error("[UserSync] Error creating custom course:", error);
        return;
      }

      console.log(`[UserSync] Parent course created. Inserting syllabus structure into DB...`);

      // Write syllabus details to chapters, subtopics, and quizzes tables
      if (courseData) {
        try {
          const parsed = JSON.parse(courseData);
          if (parsed && parsed.chapters && Array.isArray(parsed.chapters)) {
            const chaptersToInsert = parsed.chapters.map((ch: any, chIndex: number) => ({
              id: `${enrollmentId}_ch_${chIndex}`,
              user_course_id: enrollmentId,
              title: ch.title,
              sort_order: chIndex,
            }));

            const { error: chErr } = await supabase.from("chapters").insert(chaptersToInsert);
            if (chErr) {
              console.error("[UserSync] Error inserting chapters:", chErr);
            }

            const subtopicsToInsert: any[] = [];
            const quizzesToInsert: any[] = [];

            parsed.chapters.forEach((ch: any, chIndex: number) => {
              const chapterId = `${enrollmentId}_ch_${chIndex}`;
              ch.subtopics.forEach((sub: any, subIndex: number) => {
                const subtopicId = `${chapterId}_sub_${subIndex}`;
                subtopicsToInsert.push({
                  id: subtopicId,
                  chapter_id: chapterId,
                  title: sub.title,
                  content: sub.content,
                  sort_order: subIndex,
                  completed: false,
                });

                if (sub.quizzes && Array.isArray(sub.quizzes)) {
                  sub.quizzes.forEach((quiz: any, quizIndex: number) => {
                    quizzesToInsert.push({
                      id: `${subtopicId}_quiz_${quizIndex}`,
                      subtopic_id: subtopicId,
                      question: quiz.question,
                      options: JSON.stringify(quiz.options),
                      correct_index: quiz.correctIndex,
                      explanation: quiz.explanation,
                    });
                  });
                } else if (sub.quiz) {
                  quizzesToInsert.push({
                    id: `${subtopicId}_quiz_0`,
                    subtopic_id: subtopicId,
                    question: sub.quiz.question,
                    options: JSON.stringify(sub.quiz.options),
                    correct_index: sub.quiz.correctIndex,
                    explanation: sub.quiz.explanation,
                  });
                }
              });
            });

            if (subtopicsToInsert.length > 0) {
              const { error: subErr } = await supabase.from("subtopics").insert(subtopicsToInsert);
              if (subErr) console.error("[UserSync] Error inserting subtopics:", subErr);
            }

            if (quizzesToInsert.length > 0) {
              const { error: quizErr } = await supabase.from("quizzes").insert(quizzesToInsert);
              if (quizErr) console.error("[UserSync] Error inserting quizzes:", quizErr);
            }
          }
        } catch (parseErr) {
          console.error("[UserSync] Failed to parse courseData for relational insertion:", parseErr);
        }
      }

      console.log(`[UserSync] Successfully created custom campaign: ${title}`);
      await fetchCourses();
      const result = await checkAndRewardAchievements(
        user.id,
        "CREATE_COURSE",
        { courseTitle: title },
        updateUserStats
      );
      await fetchTrophies();
      if (result && (result.completedBounties.length > 0 || result.unlockedTrophies.length > 0)) {
        if (notificationsEnabled) {
          const permitted = await requestNotificationPermissions();
          if (permitted) {
            for (const b of result.completedBounties) {
              await sendLocalNotification(
                "Bounty Completed! 🏆",
                `Completed: "${b.task}". Earned ${b.rewardValue} ${b.type.toUpperCase()}!`
              );
            }
            for (const t of result.unlockedTrophies) {
              await sendLocalNotification(
                "New Achievement Unlocked! 💎",
                `Unlocked: "${t.title}"! Earned ${t.xpReward} XP and ${t.gemReward} Gems!`
              );
            }
          }
        }
      }
    } catch (err) {
      console.error("[UserSync] Exception in createCustomCourse:", err);
    } finally {
      setIsLoadingCourses(false);
    }
  }, [isSignedIn, user, fetchCourses, fetchTrophies, updateUserStats, notificationsEnabled]);

  // Load preferences configuration
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const [notifs, sound, haptics] = await Promise.all([
          SecureStore.getItemAsync("notifications_enabled"),
          SecureStore.getItemAsync("sound_enabled"),
          SecureStore.getItemAsync("haptics_enabled"),
        ]);
        if (notifs !== null) {
          setNotificationsEnabledState(notifs === "true");
        }
        if (sound !== null) {
          setSoundEnabledState(sound === "true");
        }
        if (haptics !== null) {
          setHapticsEnabledState(haptics === "true");
        }
      } catch (err) {
        console.error("[UserSync] Failed to load preferences settings:", err);
      }
    };
    loadSettings();
  }, []);

  const setNotificationsEnabled = useCallback(async (enabled: boolean) => {
    setNotificationsEnabledState(enabled);
    try {
      await SecureStore.setItemAsync("notifications_enabled", String(enabled));
    } catch (err) {
      console.error("[UserSync] Failed to save notification settings:", err);
    }
  }, []);

  const setSoundEnabled = useCallback(async (enabled: boolean) => {
    setSoundEnabledState(enabled);
    try {
      await SecureStore.setItemAsync("sound_enabled", String(enabled));
    } catch (err) {
      console.error("[UserSync] Failed to save sound settings:", err);
    }
  }, []);

  const setHapticsEnabled = useCallback(async (enabled: boolean) => {
    setHapticsEnabledState(enabled);
    try {
      await SecureStore.setItemAsync("haptics_enabled", String(enabled));
    } catch (err) {
      console.error("[UserSync] Failed to save haptics settings:", err);
    }
  }, []);

  const generateLocalFallbackCourse = useCallback((topicName: string, level: string) => {
    const chaptersCount = level === "hard" ? 10 : 6;
    const chapters = [];
    
    for (let c = 1; c <= chaptersCount; c++) {
      const subtopics = [];
      // 3 content subtopics
      for (let s = 1; s <= 3; s++) {
        subtopics.push({
          id: `ch${c}_sub${s}`,
          title: `Milestone ${s}: ${topicName} Fundamentals`,
          content: `In this segment of your campaign, we explore the core mechanics of ${topicName}. Topic details include theoretical models, computational representations, and advanced application mechanics. Cadets should review this carefully to understand the concepts before validation.`,
          quizzes: []
        });
      }
      // 1 final quiz subtopic with multiple questions
      subtopics.push({
        id: `ch${c}_sub_quiz`,
        title: `Chapter ${c} Validation Challenge`,
        content: `Prepare for chapter validation. Answer the questions below correctly to lock in your progress and advance.`,
        quizzes: [
          {
            question: `What is the core focus of Chapter ${c} under the ${level} ruleset?`,
            options: [
              `To validate operational parameters of ${topicName}`,
              "To override target directory paths",
              "To reset Clerk session caches",
              "To clear active combat queues"
            ],
            correctIndex: 0,
            explanation: `Option 1 is correct because Chapter ${c} focuses on validating parameters of ${topicName}.`
          },
          {
            question: `Which component coordinates ${topicName} actions?`,
            options: [
              "The root node supervisor",
              "The local storage controller",
              "The active context provider",
              "The system-wide daemon"
            ],
            correctIndex: 2,
            explanation: "Option 3 is correct because the active context provider coordinates these actions."
          }
        ]
      });

      chapters.push({
        id: `ch${c}`,
        title: `Chapter ${c}: Mastering ${topicName} Level ${c}`,
        subtopics: subtopics
      });
    }

    return {
      title: `${topicName} Campaign`,
      difficulty: level,
      description: `A comprehensive campaign to master ${topicName} at ${level} level.`,
      imagePrompt: `An isometric 3D render of a central theme object related to ${topicName} on a dark background, cyberpunk neon glow`,
      chapters: chapters
    };
  }, []);

  const generateCourse = useCallback(async (topicName: string, level: "easy" | "medium" | "hard" = "easy") => {
    if (!isSignedIn || !user) return;
    
    const generationId = `gen_${Date.now()}`;
    const newGen: GeneratingCourse = {
      id: generationId,
      topic: topicName,
      difficulty: level,
      step: "Analyzing target domain...",
      percent: 15,
    };
    
    setGeneratingCourses((prev) => [...prev, newGen]);
    
    // Launch async background generator immediately
    (async () => {
      try {
        let courseResult: any = null;
        const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

        const updateGenStep = (stepName: string, pct: number) => {
          setGeneratingCourses((prev) =>
            prev.map((g) => (g.id === generationId ? { ...g, step: stepName, percent: pct } : g))
          );
        };

        if (GEMINI_API_KEY) {
          updateGenStep("Scribing course syllabus...", 40);
          const prompt = `
You are the AI Campaign Scribe for CourseIQ, a gamified learning platform.
Your task is to generate a comprehensive learning course syllabus in JSON format on the topic: "${topicName}".
The difficulty level is: "${level}" (Easy: fundamental overview, Medium: moderate depth, Hard: advanced academic depth).

Choose a dynamic number of chapters suitable for the topic and difficulty level, but it MUST be below 15 chapters (e.g. between 5 and 14 chapters).
For each chapter, generate a sequence of subtopics:
- The first few subtopics (e.g. 3 to 5 subtopics) should contain detailed, educational content about the chapter's concepts. These content subtopics should NOT have any quizzes (or the "quizzes" field should be an empty array []).
- The final subtopic of each chapter (named "Chapter Validation" or similar) should contain the assessment for the entire chapter. It should contain a list of multiple choice quiz questions ("quizzes" array), with as many questions as required to test the chapter's content (e.g. 3 to 5 questions).
- The content text for each subtopic should be rich, detailed, and educational (2-3 paragraphs of detailed explanation to provide deep understanding). Use a gamified, engaging narration tone suitable for a cadet learning this field.

For each quiz question in the "quizzes" array, generate:
1. "question": The question string.
2. "options": An array of exactly 4 option strings.
3. "correctIndex": The index (0, 1, 2, or 3) of the correct option.
4. "explanation": A detailed explanation string.

Also generate:
- "imagePrompt": A highly detailed prompt to generate an isometric game-style thumbnail icon for this course following these guidelines: An isometric 3D render of a central theme object related to "${topicName}" on a dark background, cyberpunk neon glow, low-poly Blender render.

You MUST respond with a single valid JSON object. Do not wrap the JSON in markdown formatting (like \`\`\`json).
The response JSON structure must match this EXACT schema:
{
  "title": "${topicName} Campaign",
  "difficulty": "${level}",
  "description": "A comprehensive campaign to master ${topicName} at ${level} level.",
  "imagePrompt": "...",
  "chapters": [
    {
      "id": "ch1",
      "title": "Chapter 1: ...",
      "subtopics": [
        {
          "id": "ch1_sub1",
          "title": "...",
          "content": "...",
          "quizzes": []
        },
        ...
        {
          "id": "ch1_sub5",
          "title": "Chapter 1 Validation Challenge",
          "content": "Prepare for chapter validation. Answer the questions below correctly to lock in your progress.",
          "quizzes": [
            {
              "question": "...",
              "options": ["...", "...", "...", "..."],
              "correctIndex": 0,
              "explanation": "..."
            },
            ...
          ]
        }
      ]
    },
    ...
  ]
}
`;
          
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

            if (response.ok) {
              const data = await response.json();
              const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
              if (rawText) {
                updateGenStep("Forging chapter quizzes...", 70);
                courseResult = JSON.parse(rawText.trim());
              }
            }
          } catch (e) {
            console.error("Gemini course generation error: ", e);
          }
        }

        if (!courseResult) {
          updateGenStep("Forging syllabus (local backup fallback)...", 60);
          await new Promise((r) => setTimeout(r, 1500));
          courseResult = generateLocalFallbackCourse(topicName, level);
        }

        updateGenStep("Synthesizing dynamic thumbnails...", 85);
        let imageUrl = `https://images.unsplash.com/featured/800x600/?gaming,technology,${encodeURIComponent(topicName)}`;
        const IMAGEKIT_PRIVATE_KEY = process.env.EXPO_PUBLIC_IMAGEKIT_PRIVATE_KEY;

        if (GEMINI_API_KEY && IMAGEKIT_PRIVATE_KEY && IMAGEKIT_PRIVATE_KEY !== "your_private_key_here") {
          try {
            console.log(`[UserSync] Generating course thumbnail with Gemini...`);
            const imageResponse = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${GEMINI_API_KEY}`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  contents: [{ parts: [{ text: courseResult.imagePrompt || `An isometric 3D render of a central theme object related to ${topicName} on a dark background, cyberpunk neon glow, low-poly` }] }],
                  generationConfig: {
                    responseModalities: ["IMAGE", "TEXT"]
                  }
                })
              }
            );

            if (imageResponse.ok) {
              const imageData = await imageResponse.json();
              const parts = imageData.candidates?.[0]?.content?.parts;
              let base64Data = null;
              if (Array.isArray(parts)) {
                const imagePart = parts.find((p: any) => p.inlineData && p.inlineData.data);
                if (imagePart) {
                  base64Data = imagePart.inlineData.data;
                }
              }

              if (base64Data) {
                console.log(`[UserSync] Uploading generated thumbnail to ImageKit...`);
                const formData = new FormData();
                formData.append("file", `data:image/jpeg;base64,${base64Data}`);
                formData.append("fileName", `course_${Date.now()}.jpg`);

                const uploadResponse = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
                  method: "POST",
                  headers: {
                    "Authorization": `Basic ${base64Encode(IMAGEKIT_PRIVATE_KEY + ":")}`,
                  },
                  body: formData,
                });

                if (uploadResponse.ok) {
                  const uploadData = await uploadResponse.json();
                  if (uploadData.url) {
                    imageUrl = uploadData.url;
                    console.log(`[UserSync] Successfully saved ImageKit thumbnail URL: ${imageUrl}`);
                  }
                } else {
                  console.error(`[UserSync] ImageKit upload error status: ${uploadResponse.status}`);
                }
              } else {
                console.error(`[UserSync] No inlineData data found in Gemini response parts`);
              }
            } else {
              console.error(`[UserSync] Gemini image generation error status: ${imageResponse.status}`);
            }
          } catch (imgErr) {
            console.error("[UserSync] Error in dynamic thumbnail flow:", imgErr);
          }
        } else {
          console.log(`[UserSync] Skipping dynamic image generation. API keys not configured or using placeholders.`);
        }

        const totalLessons = courseResult.chapters.reduce((sum: number, ch: any) => sum + ch.subtopics.length, 0);

        updateGenStep("Registering quest logs...", 95);

        const courseId = `custom_${Date.now()}`;
        const colors = ["#a855f7", "#10b981", "#38bdf8", "#f43f5e", "#fbbf24"];
        const accentColor = colors[Math.floor(Math.random() * colors.length)];
        const xpReward = totalLessons * 40;
        const gemReward = totalLessons * 5;
        const enrollmentId = `${user.id}_${courseId}`;

        // Set other courses inactive
        await supabase
          .from("user_courses")
          .update({ is_active: false })
          .eq("user_id", user.id);

        // Insert custom course
        const { error: insertErr } = await supabase
          .from("user_courses")
          .insert({
            id: enrollmentId,
            user_id: user.id,
            course_id: courseId,
            title: courseResult.title,
            lessons_count: totalLessons,
            completed_lessons: 0,
            progress: 0.0,
            next_lesson: "Introduction to " + courseResult.title,
            xp_reward: xpReward,
            gem_reward: gemReward,
            accent_color: accentColor,
            is_active: true,
            difficulty: level,
            course_data: JSON.stringify(courseResult),
            image_prompt: courseResult.imagePrompt,
            image_url: imageUrl,
          });

        if (insertErr) {
          throw new Error("Failed to insert user course: " + insertErr.message);
        }

        // Write syllabus details to chapters, subtopics, and quizzes tables
        const chaptersToInsert = courseResult.chapters.map((ch: any, chIndex: number) => ({
          id: `${enrollmentId}_ch_${chIndex}`,
          user_course_id: enrollmentId,
          title: ch.title,
          sort_order: chIndex,
        }));

        const { error: chErr } = await supabase.from("chapters").insert(chaptersToInsert);
        if (chErr) console.error("Error inserting chapters:", chErr);

        const subtopicsToInsert: any[] = [];
        const quizzesToInsert: any[] = [];

        courseResult.chapters.forEach((ch: any, chIndex: number) => {
          const chapterId = `${enrollmentId}_ch_${chIndex}`;
          ch.subtopics.forEach((sub: any, subIndex: number) => {
            const subtopicId = `${chapterId}_sub_${subIndex}`;
            subtopicsToInsert.push({
              id: subtopicId,
              chapter_id: chapterId,
              title: sub.title,
              content: sub.content,
              sort_order: subIndex,
              completed: false,
            });

            if (sub.quizzes && Array.isArray(sub.quizzes)) {
              sub.quizzes.forEach((quiz: any, quizIndex: number) => {
                quizzesToInsert.push({
                  id: `${subtopicId}_quiz_${quizIndex}`,
                  subtopic_id: subtopicId,
                  question: quiz.question,
                  options: JSON.stringify(quiz.options),
                  correct_index: quiz.correctIndex,
                  explanation: quiz.explanation,
                });
              });
            } else if (sub.quiz) {
              quizzesToInsert.push({
                id: `${subtopicId}_quiz_0`,
                subtopic_id: subtopicId,
                question: sub.quiz.question,
                options: JSON.stringify(sub.quiz.options),
                correct_index: sub.quiz.correctIndex,
                explanation: sub.quiz.explanation,
              });
            }
          });
        });

        if (subtopicsToInsert.length > 0) {
          const { error: subErr } = await supabase.from("subtopics").insert(subtopicsToInsert);
          if (subErr) console.error("Error inserting subtopics:", subErr);
        }

        if (quizzesToInsert.length > 0) {
          const { error: quizErr } = await supabase.from("quizzes").insert(quizzesToInsert);
          if (quizErr) console.error("Error inserting quizzes:", quizErr);
        }

        // Remove from generating list
        setGeneratingCourses((prev) => prev.filter((g) => g.id !== generationId));

        // Refetch courses so they populate the UI and set active course
        await fetchCourses();

        // Trigger achievements & bounties check for CREATE_COURSE
        const result = await checkAndRewardAchievements(
          user.id,
          "CREATE_COURSE",
          { courseTitle: courseResult.title },
          updateUserStats
        );
        await fetchTrophies();

        // Send local notification
        if (notificationsEnabled) {
          const permitted = await requestNotificationPermissions();
          if (permitted) {
            await sendLocalNotification(
              "Campaign Forged! 🚀",
              `Your campaign "${courseResult.title}" is ready! Tap to start learning.`
            );
            
            // Also notify for any earned rewards
            if (result) {
              for (const b of result.completedBounties) {
                await sendLocalNotification(
                  "Bounty Completed! 🏆",
                  `Completed: "${b.task}". Earned ${b.rewardValue} ${b.type.toUpperCase()}!`
                );
              }
              for (const t of result.unlockedTrophies) {
                await sendLocalNotification(
                  "New Achievement Unlocked! 💎",
                  `Unlocked: "${t.title}"! Earned ${t.xpReward} XP and ${t.gemReward} Gems!`
                );
              }
            }
          }
        }
      } catch (err) {
        console.error("Background course generation exception: ", err);
        // Remove from generating list
        setGeneratingCourses((prev) => prev.filter((g) => g.id !== generationId));
        
        // Send failure notification
        if (notificationsEnabled) {
          const permitted = await requestNotificationPermissions();
          if (permitted) {
            await sendLocalNotification(
              "Forge Failed ❌",
              `Failed to generate campaign for "${topicName}". Please try again.`
            );
          }
        }
      }
    })();
  }, [isSignedIn, user, notificationsEnabled, fetchCourses, generateLocalFallbackCourse, fetchTrophies, updateUserStats]);

  const setActiveCourse = useCallback(async (courseId: string) => {
    if (!isSignedIn || !user) return;

    try {
      setIsLoadingCourses(true);
      
      // Set all to inactive
      await supabase
        .from("user_courses")
        .update({ is_active: false })
        .eq("user_id", user.id);

      // Set target to active
      const enrollmentId = `${user.id}_${courseId}`;
      const { error } = await supabase
        .from("user_courses")
        .update({ is_active: true })
        .eq("id", enrollmentId);

      if (error) {
        console.error("[UserSync] Error setting active course:", error);
      } else {
        console.log(`[UserSync] Set active course: ${courseId}`);
        await fetchCourses();
      }
    } catch (err) {
      console.error("[UserSync] Exception in setActiveCourse:", err);
    } finally {
      setIsLoadingCourses(false);
    }
  }, [isSignedIn, user, fetchCourses]);

  // Sync user status on Clerk authentication changes
  useEffect(() => {
    if (isClerkUserLoaded && isClerkAuthLoaded) {
      if (isSignedIn && user) {
        // Run sync if we haven't synced for this user ID yet
        if (syncedUserId !== user.id) {
          fetchAndSyncUser();
        } else {
          // If already synced, make sure we have courses and trophies
          fetchCourses();
          fetchTrophies();
        }
      } else {
        // User signed out, clear state
        setDbUser(null);
        setIsLoadingDbUser(false);
        setEnrolledCourses([]);
        setIsLoadingCourses(false);
        setTrophies([]);
        setUserTrophies([]);
        setSyncedUserId(null);
        syncInProgressRef.current = null;
      }
    }
  }, [isSignedIn, user, isClerkUserLoaded, isClerkAuthLoaded, syncedUserId, fetchAndSyncUser, fetchCourses, fetchTrophies]);

  // Initialize RevenueCat Purchases SDK
  useEffect(() => {
    if (isSignedIn && user?.id) {
      const apiKey = Platform.select({
        ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY || process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
        android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY || process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
      });

      if (apiKey && Purchases) {
        try {
          console.log(`[RevenueCat] Initializing Purchases for user: ${user.id}`);
          Purchases.setLogLevel(LOG_LEVEL.VERBOSE);
          Purchases.configure({ apiKey, appUserID: user.id });
          
          // Sync entitlements on start
          const syncEntitlements = async () => {
            try {
              const customerInfo = await Purchases.getCustomerInfo();
              const hasActivePremium = customerInfo.entitlements.active["premium"] !== undefined;
              if (dbUser && dbUser.isPaid !== hasActivePremium) {
                // Update local state
                setDbUser((prev) => prev ? { ...prev, isPaid: hasActivePremium } : null);
                // Sync to Supabase
                await supabase
                  .from("users")
                  .update({ is_paid: hasActivePremium })
                  .eq("id", user.id);
                console.log(`[RevenueCat] Entitlements synced: premium=${hasActivePremium}`);
              }
            } catch (err) {
              console.warn("[RevenueCat] Error syncing customer info entitlements:", err);
            }
          };
          
          if (dbUser) {
            syncEntitlements();
          }
        } catch (err) {
          console.warn("[RevenueCat] Configuration error:", err);
        }
      } else {
        console.log("[RevenueCat] API Key not set or Purchases native module not found, running in mock/demo mode.");
      }
    }
  }, [isSignedIn, user?.id, dbUser]);

  const toggleUserPaidStatus = useCallback(async () => {
    if (!isSignedIn || !user || !dbUser) return;
    try {
      const nextPaid = !dbUser.isPaid;
      
      // Update local state immediately
      setDbUser((prev) => prev ? { ...prev, isPaid: nextPaid } : null);
      
      // Update Supabase
      const { error } = await supabase
        .from("users")
        .update({ is_paid: nextPaid })
        .eq("id", user.id);

      if (error) {
        console.error("[UserSync] Error updating paid status:", error);
      } else {
        console.log(`[UserSync] Successfully toggled premium status to ${nextPaid}`);
      }
    } catch (err) {
      console.error("[UserSync] Exception in toggleUserPaidStatus:", err);
    }
  }, [isSignedIn, user, dbUser]);

  const claimDailyStreak = useCallback(async () => {
    if (!isSignedIn || !user || !dbUser) {
      return { success: false, streakCount: 0, alreadyClaimed: false };
    }

    try {
      const now = new Date();
      const lastUpdate = dbUser.lastStreakUpdate ? new Date(dbUser.lastStreakUpdate) : null;
      let newStreak = 1;
      let alreadyClaimed = false;

      if (lastUpdate) {
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const lastDay = new Date(lastUpdate.getFullYear(), lastUpdate.getMonth(), lastUpdate.getDate());

        const diffTime = today.getTime() - lastDay.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
          alreadyClaimed = true;
          newStreak = dbUser.streak;
        } else if (diffDays === 1) {
          newStreak = dbUser.streak + 1;
        } else {
          newStreak = 1;
        }
      } else {
        newStreak = 1;
      }

      if (alreadyClaimed) {
        return { success: false, streakCount: newStreak, alreadyClaimed: true };
      }

      const xpReward = 50;
      const gemReward = 10;
      const newXp = Math.max(0, dbUser.xp + xpReward);
      const newGems = Math.max(0, dbUser.gems + gemReward);

      const activeLevels = levels.length > 0 ? levels : FALLBACK_LEVELS;
      let newLevel = 1;
      for (const lvl of activeLevels) {
        if (newXp >= lvl.xpRequired && newGems >= lvl.coinsRequired) {
          newLevel = Math.max(newLevel, lvl.level);
        }
      }

      const updatedUser = {
        ...dbUser,
        xp: newXp,
        gems: newGems,
        citadelLevel: newLevel,
        streak: newStreak,
        lastStreakUpdate: now,
        updatedAt: now,
      };
      setDbUser(updatedUser);

      const hasLeveledUp = newLevel > dbUser.citadelLevel;
      if (hasLeveledUp) {
        const matchedLevel = activeLevels.find((lvl) => lvl.level === newLevel);
        const levelTitle = matchedLevel ? matchedLevel.title : "Nomad Cadet";
        Alert.alert(
          "LEVEL UP! 🚀",
          `Congratulations Explorer! You are now Level ${newLevel} and have reached the rank of ${levelTitle}!`,
          [{ text: "OK" }]
        );
      }

      const { error } = await supabase
        .from("users")
        .update({
          xp: newXp,
          gems: newGems,
          citadel_level: newLevel,
          streak: newStreak,
          last_streak_update: now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq("id", user.id);

      if (error) {
        console.error("[UserSync] Error claiming daily streak in DB:", error);
        await fetchAndSyncUser();
        return { success: false, streakCount: dbUser.streak, alreadyClaimed: false };
      }

      // Upsert daily activity for the daily check-in XP reward (+50 XP)
      (async () => {
        try {
          const dateStr = now.toLocaleDateString("sv-SE");
          const activityId = `${user.id}_${dateStr}`;
          
          const { data: existingActivity } = await supabase
            .from("user_daily_activity")
            .select("xp_earned")
            .eq("id", activityId)
            .single();

          const currentXp = existingActivity?.xp_earned ?? 0;
          await supabase
            .from("user_daily_activity")
            .upsert({
              id: activityId,
              user_id: user.id,
              date: dateStr,
              xp_earned: currentXp + xpReward,
              updated_at: now.toISOString(),
            });
        } catch (e) {
          console.error("[UserSync] Error logging daily streak XP activity:", e);
        }
      })();

      try {
        if (newStreak >= 7) {
          const { data: existing } = await supabase
            .from("user_trophies")
            .select("id")
            .eq("user_id", user.id)
            .eq("trophy_id", "7-day-streak")
            .single();

          if (!existing) {
            await supabase
              .from("user_trophies")
              .insert({
                id: `${user.id}_7-day-streak`,
                user_id: user.id,
                trophy_id: "7-day-streak",
                earned_at: now.toISOString(),
              });
            await updateUserStats(100, 20);
            await fetchTrophies();
            if (notificationsEnabled) {
              const permitted = await requestNotificationPermissions();
              if (permitted) {
                await sendLocalNotification(
                  "Achievement Unlocked! 🔥",
                  "Unlocked: 7-Day Streak! Earned 100 XP and 20 Gems!"
                );
              }
            }
          }
        }
      } catch (achErr) {
        console.error("Error unlocking 7-day-streak trophy:", achErr);
      }

      return { success: true, streakCount: newStreak, alreadyClaimed: false };
    } catch (err) {
      console.error("[UserSync] Exception in claimDailyStreak:", err);
      return { success: false, streakCount: dbUser.streak, alreadyClaimed: false };
    }
  }, [isSignedIn, user, dbUser, levels, fetchAndSyncUser, fetchTrophies, notificationsEnabled, updateUserStats]);

  const updateUserProfile = useCallback(async (profileUpdates: { avatarId?: string; bio?: string; faction?: string }) => {
    if (!isSignedIn || !user || !dbUser) return;

    try {
      const updatedFields: any = {};
      if (profileUpdates.avatarId !== undefined) {
        updatedFields.avatar_id = profileUpdates.avatarId;
      }
      if (profileUpdates.bio !== undefined) {
        updatedFields.bio = profileUpdates.bio;
      }
      if (profileUpdates.faction !== undefined) {
        updatedFields.faction = profileUpdates.faction;
      }

      if (Object.keys(updatedFields).length === 0) return;

      setDbUser((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          avatarId: profileUpdates.avatarId !== undefined ? profileUpdates.avatarId : prev.avatarId,
          bio: profileUpdates.bio !== undefined ? profileUpdates.bio : prev.bio,
          faction: profileUpdates.faction !== undefined ? profileUpdates.faction : prev.faction,
          updatedAt: new Date(),
        };
      });

      const { error } = await supabase
        .from("users")
        .update(updatedFields)
        .eq("id", user.id);

      if (error) {
        console.error("[UserSync] Error updating user profile in DB:", error);
        await fetchAndSyncUser();
      } else {
        console.log(`[UserSync] Successfully updated user profile fields:`, Object.keys(updatedFields));
      }
    } catch (err) {
      console.error("[UserSync] Exception in updateUserProfile:", err);
    }
  }, [isSignedIn, user, dbUser, fetchAndSyncUser]);

  return (
    <UserContext.Provider
      value={{
        dbUser,
        isLoadingDbUser,
        refetchDbUser: fetchAndSyncUser,
        updateUserStats,
        claimDailyStreak,
        updateUserProfile,
        levels: levels.length > 0 ? levels : FALLBACK_LEVELS,
        enrolledCourses,
        activeCourse,
        isLoadingCourses,
        enrollInCourse,
        createCustomCourse,
        setActiveCourse,
        refetchCourses: fetchCourses,
        trophies,
        userTrophies,
        refetchTrophies: fetchTrophies,
        toggleUserPaidStatus,
        generatingCourses,
        generateCourse,
        notificationsEnabled,
        setNotificationsEnabled,
        soundEnabled,
        setSoundEnabled,
        hapticsEnabled,
        setHapticsEnabled,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useDbUser = () => useContext(UserContext);