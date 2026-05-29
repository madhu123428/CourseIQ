import React from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
  ActivityIndicator,
  Modal,
  Animated,
  RefreshControl,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import {
  Play,
  Sparkles,
  CheckCircle2,
  Lock,
  ChevronRight,
  Award,
  Compass,
  Plus,
  BookOpen,
} from "lucide-react-native";
import { useDbUser } from "@/context/UserContext";
import { useUser } from "@clerk/expo";
import { useRouter, useLocalSearchParams } from "expo-router";
import { supabase } from "@/lib/supabase";
import { checkAndRewardAchievements } from "@/lib/achievementService";
import { UserCourse } from "@/db/schema";
import {
  getOrGenerateBounties,
  toggleBountyCompletion,
  getRemainingTimeMs,
  formatRemainingTime,
  generateFallbackBounties,
  Bounty
} from "@/lib/bountyService";

const { width } = Dimensions.get("window");

const ProgressRing = ({ progress, size = 52, strokeWidth = 4, color = "#38bdf8" }: { progress: number; size?: number; strokeWidth?: number; color?: string }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.max(0, Math.min(100, progress)) / 100) * circumference;

  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: "-90deg" }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#1e293b"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
};

interface Realm {
  id: string;
  title: string;
  type: "trending" | "suggested" | "new" | "locked";
  label: string;
  image: any;
  progress: number;
  nextLesson: string;
  rewardXp: number;
  prereq?: string;
  accentColor?: string;
}

const REALMS: Realm[] = [
  {
    id: "neural-networks",
    title: "Neural Networks Realm",
    type: "trending",
    label: "TRENDING",
    image: require("../../../assets/images/citadel.png"),
    progress: 60,
    nextLesson: "Backpropagation Demystified",
    rewardXp: 300,
    accentColor: "#a855f7",
  },
  {
    id: "postgres-citadel",
    title: "Postgres Citadel",
    type: "suggested",
    label: "SUGGESTED",
    image: require("../../../assets/images/fortress.png"),
    progress: 25,
    nextLesson: "Indexing & Query Optimization",
    rewardXp: 450,
    accentColor: "#38bdf8",
  },
  {
    id: "drizzle-dungeon",
    title: "Drizzle Dungeon",
    type: "new",
    label: "NEW",
    image: require("../../../assets/images/outpost.png"),
    progress: 10,
    nextLesson: "Schema Migrations 101",
    rewardXp: 200,
    accentColor: "#10b981",
  },
  {
    id: "react-native",
    title: "React Native Realm",
    type: "locked",
    label: "LOCKED",
    image: require("../../../assets/images/rocket.png"),
    progress: 0,
    nextLesson: "LOCKED",
    rewardXp: 500,
    prereq: "JavaScript Basics",
    accentColor: "#f43f5e",
  },
];

const TROPHY_ICONS: Record<string, any> = {
  medal: require("../../../assets/images/medal.png"),
  shield: require("../../../assets/images/002-shield.png"),
  trophy: require("../../../assets/images/trophy.png"),
  fort: require("../../../assets/images/fort.png"),
  chest: require("../../../assets/images/chest.png"),
};

const TROPHY_GLOWS: Record<string, string> = {
  "7-day-streak": "#fbbf24",
  "night-owl": "#a855f7",
  "perfect-ace": "#38bdf8",
  "citadel-builder": "#f43f5e",
  "campaign-forger": "#10b981",
  "first-ascent": "#fb7185",
  "grand-scholar": "#eab308",
  "gem-hoarder": "#2dd4bf",
  "speed-runner": "#f97316",
};

const getComplementaryColor = (accent: string) => {
  switch (accent) {
    case "#a855f7": return "#ec4899"; // Purple -> Pink
    case "#38bdf8": return "#6366f1"; // Sky Blue -> Indigo
    case "#10b981": return "#eab308"; // Emerald -> Gold/Yellow
    case "#f43f5e": return "#fb923c"; // Rose -> Orange
    case "#fbbf24": return "#10b981"; // Amber -> Emerald
    default: return "#ec4899";
  }
};

const getCourseCategory = (title: string) => {
  const titleLower = (title || "").toLowerCase();
  if (
    titleLower.includes("python") ||
    titleLower.includes("js") ||
    titleLower.includes("react") ||
    titleLower.includes("native") ||
    titleLower.includes("postgres") ||
    titleLower.includes("sql") ||
    titleLower.includes("drizzle") ||
    titleLower.includes("code") ||
    titleLower.includes("program") ||
    titleLower.includes("develop") ||
    titleLower.includes("engine") ||
    titleLower.includes("git")
  ) {
    return "PROGRAMMING";
  }
  if (
    titleLower.includes("math") ||
    titleLower.includes("calculus") ||
    titleLower.includes("algebra") ||
    titleLower.includes("geometry") ||
    titleLower.includes("physic") ||
    titleLower.includes("chem") ||
    titleLower.includes("science")
  ) {
    return "SCIENCE";
  }
  if (
    titleLower.includes("french") ||
    titleLower.includes("spanish") ||
    titleLower.includes("english") ||
    titleLower.includes("language") ||
    titleLower.includes("speak") ||
    titleLower.includes("german")
  ) {
    return "LANGUAGES";
  }
  if (
    titleLower.includes("history") ||
    titleLower.includes("war") ||
    titleLower.includes("ancient") ||
    titleLower.includes("world")
  ) {
    return "HISTORY";
  }
  return "CAMPAIGN";
};


export default function CampScreen() {
  const {
    dbUser,
    isLoadingDbUser,
    updateUserStats,
    levels,
    enrolledCourses,
    activeCourse,
    setActiveCourse,
    trophies,
    userTrophies,
    refetchCourses,
    refetchTrophies,
    refetchDbUser,
    generatingCourses,
  } = useDbUser();
  const { user } = useUser();
  const router = useRouter();
  const params = useLocalSearchParams();
  const modalOpenedRef = React.useRef(false);
  const scrollViewRef = React.useRef<ScrollView>(null);

  React.useEffect(() => {
    if (params.openPlayer === "true" && activeCourse?.courseData) {
      if (!modalOpenedRef.current) {
        setPlayerModalVisible(true);
        modalOpenedRef.current = true;
      }
    } else if (params.openPlayer !== "true") {
      modalOpenedRef.current = false;
    }
  }, [params.openPlayer, activeCourse]);

  const activeRealmId = activeCourse?.courseId || "neural-networks";
  const matchedRealm = REALMS.find((r) => r.id === activeRealmId);
  const activeRealm = {
    id: activeRealmId,
    title: activeCourse?.title || matchedRealm?.title || "Custom Campaign",
    type: (matchedRealm?.type || "new") as "trending" | "suggested" | "new" | "locked",
    label: matchedRealm?.label || "CUSTOM",
    image: matchedRealm?.image || require("../../../assets/images/outpost.png"),
    progress: activeCourse ? Math.round(activeCourse.progress * 100) : (matchedRealm?.progress || 0),
    nextLesson: activeCourse?.nextLesson || matchedRealm?.nextLesson || "Next Milestone",
    rewardXp: activeCourse?.xpReward || matchedRealm?.rewardXp || 200,
    accentColor: activeCourse?.accentColor || matchedRealm?.accentColor || "#a855f7",
  };

  const currentLevel = dbUser?.citadelLevel ?? 1;
  const xp = dbUser?.xp ?? 0;
  const gems = dbUser?.gems ?? 0;
  const welcomeName = (dbUser?.displayName || user?.firstName || "Cadet").toUpperCase();

  // Dynamic Level title and progression logic from database config
  const currentLevelConfig = levels.find((l) => l.level === currentLevel) || levels[0];
  const nextLevelConfig = levels.find((l) => l.level === currentLevel + 1);

  let xpProgress = 0;
  let currentLevelXp = 0;
  let xpPerLevel = 0;
  let nextRankMessage = "Maximum level reached!";
  const levelTitle = currentLevelConfig?.title || "Nomad Cadet";

  if (nextLevelConfig) {
    const prevXpReq = currentLevelConfig?.xpRequired ?? 0;
    const nextXpReq = nextLevelConfig.xpRequired;
    xpPerLevel = nextXpReq - prevXpReq;
    currentLevelXp = Math.max(0, xp - prevXpReq);
    xpProgress = xpPerLevel > 0 ? currentLevelXp / xpPerLevel : 1;

    const xpNeeded = Math.max(0, nextXpReq - xp);
    const coinsNeeded = Math.max(0, nextLevelConfig.coinsRequired - gems);

    if (xpNeeded > 0 && coinsNeeded > 0) {
      nextRankMessage = `${xpNeeded} XP & ${coinsNeeded} Gems until next rank upgrade`;
    } else if (xpNeeded > 0) {
      nextRankMessage = `${xpNeeded} XP until next rank upgrade`;
    } else if (coinsNeeded > 0) {
      nextRankMessage = `${coinsNeeded} Gems until next rank upgrade`;
    } else {
      nextRankMessage = "Ready for Citadel Upgrade!";
    }
  }

  // Play button pulsing animation
  const pulseAnim = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1.0,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  // Floating reward toast
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [toastType, setToastType] = React.useState<"reward" | "info" | "warning" | "chapter">("reward");
  const toastY = React.useRef(new Animated.Value(30)).current;
  const toastOpacity = React.useRef(new Animated.Value(0)).current;

  const [selectedTrophy, setSelectedTrophy] = React.useState<any | null>(null);

  // Pull to refresh state
  const [refreshing, setRefreshing] = React.useState(false);
  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refetchCourses(),
        refetchTrophies(),
        refetchDbUser()
      ]);
    } catch (err) {
      console.error("Error refreshing camp content:", err);
    } finally {
      setRefreshing(false);
    }
  }, [refetchCourses, refetchTrophies, refetchDbUser]);

  // Course Player State
  const [playerModalVisible, setPlayerModalVisible] = React.useState(false);
  const [activePlayerTab, setActivePlayerTab] = React.useState<"lesson" | "map">("lesson");
  const [quizState, setQuizState] = React.useState<"idle" | "taking" | "correct" | "incorrect">("idle");
  const [selectedOptionIndex, setSelectedOptionIndex] = React.useState<number | null>(null);

  // Relational Database Course Data
  const [playerLoading, setPlayerLoading] = React.useState(false);
  const [playerChapters, setPlayerChapters] = React.useState<any[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = React.useState(0);
  const [reviewSubtopicIndex, setReviewSubtopicIndex] = React.useState<number | null>(null);
  const [courseCompletionVisible, setCourseCompletionVisible] = React.useState(false);

  const loadCoursePlayerContent = React.useCallback(async () => {
    if (!activeCourse) return;
    try {
      setPlayerLoading(true);
      const enrollmentId = `${dbUser?.id || user?.id}_${activeCourse.courseId}`;

      // Fetch entire hierarchy in a single relational join query using PostgREST foreign key joins
      const { data, error } = await supabase
        .from("chapters")
        .select(`
          id,
          title,
          sort_order,
          subtopics (
            id,
            title,
            content,
            completed,
            sort_order,
            quizzes (
              id,
              question,
              options,
              correct_index,
              explanation
            )
          )
        `)
        .eq("user_course_id", enrollmentId)
        .order("sort_order", { ascending: true })
        .order("sort_order", { foreignTable: "subtopics", ascending: true });

      if (error) {
        console.error("Error fetching structured course syllabus:", error);
        return;
      }

      if (!data || data.length === 0) {
        console.log("No relational course syllabus found.");
        setPlayerChapters([]);
        return;
      }

      // Map to nested structure (parsing JSON options strings)
      const mapped = data.map((ch: any) => {
        const sortedSubtopics = Array.isArray(ch.subtopics) ? ch.subtopics : [];
        const subtopicsWithQuizzes = sortedSubtopics.map((sub: any) => {
          const rawQuizzes = Array.isArray(sub.quizzes) ? sub.quizzes : (sub.quizzes ? [sub.quizzes] : []);
          const parsedQuizzes = rawQuizzes.map((q: any) => ({
            id: q.id,
            question: q.question,
            options: JSON.parse(q.options),
            correctIndex: q.correct_index ?? q.correctIndex,
            explanation: q.explanation,
          }));
          return {
            id: sub.id,
            title: sub.title,
            content: sub.content,
            completed: sub.completed,
            quizzes: parsedQuizzes,
            quiz: parsedQuizzes[0] || null
          };
        });
        return {
          id: ch.id,
          title: ch.title,
          subtopics: subtopicsWithQuizzes
        };
      });

      setPlayerChapters(mapped);
    } catch (e) {
      console.error("Error loading course content from DB:", e);
    } finally {
      setPlayerLoading(false);
    }
  }, [activeCourse, dbUser?.id, user?.id]);

  // Load course details when modal opens
  React.useEffect(() => {
    if (playerModalVisible) {
      loadCoursePlayerContent();
      setQuizState("idle");
      setSelectedOptionIndex(null);
      setCurrentQuestionIndex(0);
    }
  }, [playerModalVisible, activeCourse, loadCoursePlayerContent]);

  // Course Scribe Data parsed from chapters
  const courseDetails = React.useMemo(() => {
    if (!activeCourse?.courseData) return null;
    try {
      return JSON.parse(activeCourse.courseData);
    } catch (e) {
      console.error("Error parsing courseData JSON:", e);
      return null;
    }
  }, [activeCourse?.courseData]);

  const flatSubtopics = React.useMemo(() => {
    const list: any[] = [];
    playerChapters.forEach((chapter: any, chIndex: number) => {
      chapter.subtopics.forEach((sub: any, subIndex: number) => {
        list.push({
          ...sub,
          chapterTitle: chapter.title,
          chapterIndex: chIndex,
          subIndexWithinChapter: subIndex,
        });
      });
    });
    return list;
  }, [playerChapters]);

  const { totalCourseXp, totalCourseGems } = React.useMemo(() => {
    let subtopicsXp = 0;
    let subtopicsGems = 0;
    let chaptersBonusXp = 0;
    
    playerChapters.forEach((chapter: any) => {
      const subtopicsCount = chapter.subtopics?.length || 0;
      subtopicsXp += subtopicsCount * 20; // 20 XP per subtopic quiz
      subtopicsGems += subtopicsCount * 5; // 5 Gems per subtopic quiz
      chaptersBonusXp += 100; // 100 XP per chapter completed
    });

    const completionXp = activeCourse?.xpReward || 500;
    const completionGems = activeCourse?.gemReward || 50;

    return {
      totalCourseXp: subtopicsXp + chaptersBonusXp + completionXp,
      totalCourseGems: subtopicsGems + completionGems,
    };
  }, [playerChapters, activeCourse]);

  const currentSubtopicIndex = activeCourse?.completedLessons ?? 0;
  const isCourseCompleted = flatSubtopics.length > 0 && currentSubtopicIndex >= flatSubtopics.length;
  const activeSubtopicIndex = reviewSubtopicIndex !== null 
    ? reviewSubtopicIndex 
    : (isCourseCompleted ? 0 : currentSubtopicIndex);
  const currentSubtopic = flatSubtopics[activeSubtopicIndex] || flatSubtopics[flatSubtopics.length - 1];
  const isReviewing = reviewSubtopicIndex !== null || isCourseCompleted;

  const handleOptionSelect = (index: number) => {
    if (quizState === "correct" || quizState === "incorrect") return;
    setSelectedOptionIndex(index);
  };

  const handleSubmitQuiz = async () => {
    const quizzesList = currentSubtopic?.quizzes || [];
    const currentQuiz = quizzesList[currentQuestionIndex] || currentSubtopic?.quiz;
    if (!currentQuiz || selectedOptionIndex === null || !dbUser || !activeCourse) return;

    const isCorrect = selectedOptionIndex === currentQuiz.correctIndex;
    if (isCorrect) {
      setQuizState("correct");
      await updateUserStats(20, 5);
      showToast("Question Complete! +20 XP, +5 Gems!", "reward");
      
      const isLastQuestion = currentQuestionIndex >= quizzesList.length - 1;
      if (isLastQuestion) {
        try {
          const result = await checkAndRewardAchievements(
            dbUser.id,
            "COMPLETE_QUIZ",
            {
              courseTitle: activeCourse.title,
              subtopicTitle: currentSubtopic.title,
              isCorrect: true,
            },
            updateUserStats
          );
          await refetchTrophies();
          handleRewardResults(result);
        } catch (err) {
          console.error("Error checking achievements after quiz completion:", err);
        }
      }
    } else {
      setQuizState("incorrect");
      showToast("Incorrect Answer. Try again!", "warning");
    }
  };

  const handleAdvanceLesson = async () => {
    if (!activeCourse || !dbUser || !currentSubtopic) return;

    // Handle review mode progression
    if (reviewSubtopicIndex !== null) {
      const nextReview = reviewSubtopicIndex + 1;
      if (nextReview >= currentSubtopicIndex) {
        setReviewSubtopicIndex(null);
      } else {
        setReviewSubtopicIndex(nextReview);
      }
      setQuizState("idle");
      setSelectedOptionIndex(null);
      return;
    }

    // 1. Mark subtopic completed in database
    const { error: subtopicErr } = await supabase
      .from("subtopics")
      .update({ completed: true, updated_at: new Date().toISOString() })
      .eq("id", currentSubtopic.id);

    if (subtopicErr) {
      console.error("Error marking subtopic completed:", subtopicErr);
    }
    
    const nextCompleted = currentSubtopicIndex + 1;
    const totalLessons = flatSubtopics.length;
    const isCompletedCourse = nextCompleted >= totalLessons;
    const newProgress = Math.min(1.0, nextCompleted / totalLessons);
    
    const nextSub = flatSubtopics[nextCompleted];
    const nextLessonTitle = nextSub ? nextSub.title : "Campaign Completed!";
    
    const enrollmentId = `${dbUser.id}_${activeCourse.courseId}`;
    const { error } = await supabase
      .from("user_courses")
      .update({
        completed_lessons: Math.min(totalLessons, nextCompleted),
        progress: newProgress,
        next_lesson: nextLessonTitle,
        updated_at: new Date().toISOString()
      })
      .eq("id", enrollmentId);
      
    if (error) {
      console.error("Error updating course progress:", error);
    } else {
      console.log("Successfully advanced custom course progress.");
      await refetchCourses();
      // Reload updated completion statuses from relational tables
      await loadCoursePlayerContent();
      
      try {
        const result = await checkAndRewardAchievements(
          dbUser.id,
          "COMPLETE_LESSON",
          {
            courseTitle: activeCourse.title,
            subtopicTitle: currentSubtopic.title,
          },
          updateUserStats
        );
        await refetchTrophies();
        handleRewardResults(result);
      } catch (err) {
        console.error("Error checking achievements after lesson completion:", err);
      }

      // Check for chapter completion
      const currentChapterIndex = currentSubtopic.chapterIndex;
      const currentChapter = playerChapters[currentChapterIndex];
      const isChapterEnd = currentChapter && currentSubtopic.subIndexWithinChapter === currentChapter.subtopics.length - 1;
      
      if (isChapterEnd) {
        await updateUserStats(100, 0); // +100 XP
        showToast("🏆 Chapter Complete! Bonus +100 XP!", "chapter");
      }
    }

    setQuizState("idle");
    setSelectedOptionIndex(null);
    setCurrentQuestionIndex(0);
    setActivePlayerTab("lesson");

    if (isCompletedCourse) {
      setPlayerModalVisible(false);
      setCourseCompletionVisible(true);
    }
  };

  const handleNextQuestion = () => {
    setCurrentQuestionIndex((prev) => prev + 1);
    setSelectedOptionIndex(null);
    setQuizState("taking");
  };

  const handleRetryQuiz = () => {
    setQuizState("taking");
    setSelectedOptionIndex(null);
    setCurrentQuestionIndex(0);
  };

  const showToast = (message: string, type: "reward" | "info" | "warning" | "chapter" = "reward") => {
    setToastMessage(message);
    setToastType(type);
    toastY.setValue(30);
    toastOpacity.setValue(0);

    Animated.parallel([
      Animated.timing(toastY, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(toastOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setTimeout(() => {
        Animated.timing(toastOpacity, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }).start(() => {
          setToastMessage(null);
        });
      }, 1500);
    });
  };

  const handleRewardResults = (result: any) => {
    if (!result) return;
    let messages: string[] = [];
    result.completedBounties.forEach((b: any) => {
      messages.push(`Bounty Slayed: "${b.task}" (+${b.rewardValue} ${b.type.toUpperCase()})`);
    });
    result.unlockedTrophies.forEach((t: any) => {
      messages.push(`Trophy Unlocked: "${t.title}"! (+${t.xpReward} XP, +${t.gemReward} Gems)`);
    });
    if (messages.length > 0) {
      messages.forEach((msg, index) => {
        setTimeout(() => {
          showToast(msg, "reward");
        }, index * 2200);
      });
    }
  };


  const handleSelectCourse = async (course: UserCourse) => {
    if (course.isActive) {
      if (course.courseData) {
        setPlayerModalVisible(true);
      } else {
        showToast(`Already exploring ${course.title}!`, "info");
      }
      return;
    }

    try {
      await setActiveCourse(course.courseId);
      showToast(`Switched to active campaign: ${course.title}!`, "info");
      if (course.courseData) {
        setPlayerModalVisible(true);
      }
    } catch (err) {
      console.error("Error setting active course:", err);
      showToast("Failed to switch campaign.", "warning");
    }
  };

  // Daily Bounties dynamic state & integration
  const [bounties, setBounties] = React.useState<Bounty[]>([]);
  const [generatedAt, setGeneratedAt] = React.useState<string | null>(null);
  const [isGeneratingBounties, setIsGeneratingBounties] = React.useState<boolean>(false);
  const [countdownText, setCountdownText] = React.useState<string>("RESET IN 6H");

  const loadOrGenerateBounties = React.useCallback(async (force = false) => {
    const userId = dbUser?.id || user?.id;
    if (isLoadingDbUser || !userId) return;
    try {
      setIsGeneratingBounties(true);
      
      // If we don't have any bounties loaded in state yet, load local defaults immediately
      // so the user sees an interactive checklist while the background fetch/generation runs.
      if (bounties.length === 0) {
        setBounties(generateFallbackBounties(enrolledCourses));
      }

      const state = await getOrGenerateBounties(userId, enrolledCourses, force);
      setBounties(state.bounties);
      setGeneratedAt(state.generatedAt);
    } catch (error) {
      console.error("[CampScreen] Error loading/generating daily daily_bounties:", error);
    } finally {
      setIsGeneratingBounties(false);
    }
  }, [isLoadingDbUser, dbUser?.id, user?.id, enrolledCourses, bounties.length]);

  // Initial load when screen mounts or enrolledCourses changes
  React.useEffect(() => {
    if (!isLoadingDbUser) {
      loadOrGenerateBounties(false);
    }
  }, [isLoadingDbUser, enrolledCourses, loadOrGenerateBounties]);

  // Countdown timer for 6-hour refresh
  React.useEffect(() => {
    if (!generatedAt) return;

    const updateTimer = () => {
      const remainingMs = getRemainingTimeMs(generatedAt);
      if (remainingMs <= 0) {
        setCountdownText("RESETTING...");
        loadOrGenerateBounties(true);
      } else {
        setCountdownText(`RESET IN ${formatRemainingTime(remainingMs).toUpperCase()}`);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000); // update every second for high fidelity
    return () => clearInterval(interval);
  }, [generatedAt, loadOrGenerateBounties]);

  const toggleBounty = async (id: string) => {
    let xpGain = 0;
    let gemsGain = 0;
    let rewardText = "";

    const targetBounty = bounties.find((b) => b.id === id);
    if (!targetBounty) return;

    const nextCompleted = !targetBounty.completed;
    if (nextCompleted) {
      if (targetBounty.type === "xp") {
        xpGain = targetBounty.rewardValue;
        rewardText = `+${xpGain} XP Claimed!`;
      } else if (targetBounty.type === "gems") {
        gemsGain = targetBounty.rewardValue;
        rewardText = `+${gemsGain} Gems Claimed!`;
      }
    } else {
      if (targetBounty.type === "xp") {
        xpGain = -targetBounty.rewardValue;
        rewardText = `Removed ${targetBounty.rewardValue} XP`;
      } else if (targetBounty.type === "gems") {
        gemsGain = -targetBounty.rewardValue;
        rewardText = `Removed ${targetBounty.rewardValue} Gems`;
      }
    }

    // Toggle immediately in local state
    setBounties((prev) =>
      prev.map((b) => (b.id === id ? { ...b, completed: nextCompleted } : b))
    );

    // Persist to Supabase
    const userId = dbUser?.id || user?.id;
    if (userId) {
      const updated = await toggleBountyCompletion(userId, id);
      if (updated) {
        setBounties(updated);
      }
    }

    if (xpGain !== 0 || gemsGain !== 0) {
      await updateUserStats(xpGain, gemsGain);
      showToast(rewardText, "reward");
    }
  };

  if (isLoadingDbUser) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#10b981" />
          <Text style={styles.loadingText}>Loading Gaming Arena...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      {/* Atmospheric Background Glows */}
      <View style={[styles.glow, styles.glowTopRight]} pointerEvents="none" />
      <View style={[styles.glow, styles.glowBottomLeft]} pointerEvents="none" />

      {/* Header Row */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.headerLabel}>WELCOME BACK, {welcomeName}</Text>
          <Text style={styles.headerTitle}>Learning Arena</Text>
        </View>
        
        {/* Quick stats floating indicator */}
        <View style={styles.topStatsRow}>
          <View style={[styles.topStatBadge, styles.topStatXpBadge]}>
            <Image
              source={require("../../../assets/images/lightning.png")}
              style={styles.topStatIcon}
              contentFit="contain"
            />
            <Text style={styles.topStatText}>{xp} XP</Text>
          </View>
          <View style={styles.topStatBadge}>
            <Image
              source={require("../../../assets/images/coin-stack.png")}
              style={styles.topStatIcon}
              contentFit="contain"
            />
            <Text style={styles.topStatText}>{gems}</Text>
          </View>
        </View>
      </View>

      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#a855f7" colors={["#a855f7"]} />
        }
      >

        {/* 1. The "Player Card" (Header Section) */}
        <View style={styles.playerCard}>
          <View style={styles.playerCardHeader}>
            <View style={styles.avatarContainer}>
              {user?.imageUrl ? (
                <Image
                  source={{ uri: user.imageUrl }}
                  style={styles.avatarImage}
                  contentFit="cover"
                />
              ) : (
                <Image
                  source={require("../../../assets/images/avatar.png")}
                  style={styles.avatarImage}
                  contentFit="contain"
                />
              )}
              <View style={styles.levelBadge}>
                <Text style={styles.levelBadgeText}>LVL {currentLevel}</Text>
              </View>
            </View>

            <View style={styles.playerMeta}>
              <Text style={styles.playerName} numberOfLines={1}>
                {dbUser?.displayName || "Player One"}
              </Text>
              <View style={styles.playerTitleBadge}>
                <Sparkles size={10} color="#94a3b8" style={{ marginRight: 4 }} />
                <Text style={styles.playerTitleText}>
                  {levelTitle.toUpperCase()}
                </Text>
              </View>
            </View>
          </View>

          {/* XP Progress Bar */}
          <View style={styles.xpProgressSection}>
            <View style={styles.xpProgressLabels}>
              <Text style={styles.xpProgressLabel}>Progression XP</Text>
              <Text style={styles.xpProgressValue}>
                {nextLevelConfig ? `${currentLevelXp}/${xpPerLevel} XP` : "MAX"}
              </Text>
            </View>
            <View style={styles.xpProgressBarBg}>
              <View
                style={[
                  styles.xpProgressBarFill,
                  { width: `${Math.max(5, xpProgress * 100)}%` },
                ]}
              />
            </View>
            <Text style={styles.xpProgressFooter}>
              {nextRankMessage}
            </Text>
          </View>
        </View>

        {/* 2. "Active Quest" (Continue Course) */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>CURRENT QUEST</Text>
          </View>

          {activeCourse ? (
            <View style={[styles.activeQuestCard, { borderColor: `${activeRealm.accentColor || "#38bdf8"}44` }]}>
              <View style={[styles.activeQuestGlowBorder, { backgroundColor: activeRealm.accentColor || "#38bdf8" }]} />
              <View style={styles.activeQuestContent}>
                <View style={styles.activeQuestHeader}>
                  <View style={styles.questProgressRingContainer}>
                    <ProgressRing progress={activeRealm.progress} color={activeRealm.accentColor || "#38bdf8"} />
                    <View style={[styles.questProgressRingInner, { position: "absolute" }]}>
                      <Text style={[styles.questProgressText, { color: activeRealm.accentColor || "#38bdf8" }]}>{activeRealm.progress}%</Text>
                    </View>
                  </View>

                  <View style={styles.questMeta}>
                    <Text style={[styles.questSubText, { color: activeRealm.accentColor || "#a855f7" }]}>ACTIVE CAMPAIGN</Text>
                    <Text style={styles.questTitle} numberOfLines={2}>
                      {activeRealm.title}
                    </Text>
                    <Text style={styles.questNextLesson} numberOfLines={1}>
                      Next: {activeRealm.nextLesson}
                    </Text>
                  </View>

                  <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                    <TouchableOpacity 
                      style={styles.playButtonGlow} 
                      activeOpacity={0.85}
                      onPress={() => {
                        if (activeCourse?.courseData) {
                          setPlayerModalVisible(true);
                        } else {
                          showToast(`Launching next lesson: "${activeRealm.nextLesson}"!`, "info");
                        }
                      }}
                    >
                      <LinearGradient
                        colors={[activeRealm.accentColor || "#a855f7", "#6366f1"]}
                        style={styles.playButton}
                      >
                        <Play size={18} color="#ffffff" fill="#ffffff" style={{ marginLeft: 2 }} />
                      </LinearGradient>
                    </TouchableOpacity>
                  </Animated.View>
                </View>

                {/* Reward Hook */}
                <View style={styles.questRewardHook}>
                  <Image
                    source={require("../../../assets/images/lightning.png")}
                    style={styles.rewardHookIcon}
                    contentFit="contain"
                  />
                  <Text style={styles.rewardHookText}>
                    Finish this chapter to unlock <Text style={[styles.rewardHighlight, { color: activeRealm.accentColor || "#a855f7" }]}>{Math.round(activeRealm.rewardXp / 3)} XP</Text>
                  </Text>
                </View>
              </View>
            </View>
          ) : generatingCourses && generatingCourses.length > 0 ? (
            <View style={[styles.activeQuestCard, { borderColor: "#10b98144" }]}>
              <View style={[styles.activeQuestGlowBorder, { backgroundColor: "#10b981" }]} />
              <View style={styles.activeQuestContent}>
                <View style={styles.activeQuestHeader}>
                  <View style={styles.questProgressRingContainer}>
                    <ProgressRing progress={generatingCourses[0].percent} color="#10b981" />
                    <View style={[styles.questProgressRingInner, { position: "absolute" }]}>
                      <Text style={[styles.questProgressText, { color: "#10b981" }]}>{generatingCourses[0].percent}%</Text>
                    </View>
                  </View>

                  <View style={styles.questMeta}>
                    <Text style={[styles.questSubText, { color: "#10b981" }]}>FORGING CAMPAIGN...</Text>
                    <Text style={styles.questTitle} numberOfLines={2}>
                      {generatingCourses[0].topic}
                    </Text>
                    <Text style={styles.questNextLesson} numberOfLines={1}>
                      Status: {generatingCourses[0].step}
                    </Text>
                  </View>

                  <View style={{ opacity: 0.5 }}>
                    <View style={styles.playButtonGlow}>
                      <LinearGradient
                        colors={["#10b981", "#1e293b"]}
                        style={styles.playButton}
                      >
                        <ActivityIndicator size="small" color="#ffffff" />
                      </LinearGradient>
                    </View>
                  </View>
                </View>

                {/* Reward Hook */}
                <View style={styles.questRewardHook}>
                  <Sparkles size={14} color="#fbbf24" style={{ marginRight: 6 }} />
                  <Text style={styles.rewardHookText}>
                    AI Scribe at work. Check back in a few seconds...
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.emptyQuestCard}>
              <View style={styles.emptyQuestGlow} />
              <View style={styles.emptyQuestContent}>
                <View style={styles.emptyIconContainer}>
                  <Compass size={28} color="#a855f7" />
                </View>
                <Text style={styles.emptyQuestTitle}>Forge Your Path</Text>
                <Text style={styles.emptyQuestSubtitle}>
                  You don&apos;t have any active campaigns right now. Choose a path to start earning XP and Gems.
                </Text>
                <View style={styles.emptyQuestActions}>
                  <TouchableOpacity
                    style={styles.emptyExploreButton}
                    activeOpacity={0.8}
                    onPress={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
                  >
                    <Compass size={14} color="#ffffff" style={{ marginRight: 6 }} />
                    <Text style={styles.emptyExploreButtonText}>Explore Realms</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.emptyForgeButton}
                    activeOpacity={0.8}
                    onPress={() => router.replace("/(tabs)/quests")}
                  >
                    <Plus size={14} color="#ffffff" style={{ marginRight: 6 }} />
                    <Text style={styles.emptyForgeButtonText}>Forge with AI</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* 3. "Daily Bounties" (Daily Challenges) */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Image
                source={require("../../../assets/images/chest.png")}
                style={styles.sectionIcon}
                contentFit="contain"
              />
              <Text style={styles.sectionTitle}>
                DAILY BOUNTIES{isGeneratingBounties ? <Text style={styles.scribingText}> (SCRIBING...)</Text> : ""}
              </Text>
            </View>
            <Text style={styles.bountyHeaderReward}>{countdownText}</Text>
          </View>

          <View style={styles.bountiesContainer}>
            {bounties.length > 0 ? (
              bounties.map((bounty) => (
                <TouchableOpacity
                  key={bounty.id}
                  style={[
                    styles.bountyRow,
                    bounty.completed && styles.bountyRowCompleted,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => toggleBounty(bounty.id)}
                >
                  <View style={styles.bountyCheckbox}>
                    {bounty.completed ? (
                      <View style={styles.bountyCheckboxChecked}>
                        <CheckCircle2 size={16} color="#fbbf24" fill="#fbbf2415" />
                      </View>
                    ) : (
                      <View style={styles.bountyCheckboxUnchecked} />
                    )}
                  </View>

                  <Text
                    style={[
                      styles.bountyTaskText,
                      bounty.completed && styles.bountyTaskTextCompleted,
                    ]}
                  >
                    {bounty.task}
                  </Text>

                  <View style={styles.bountyRewardPill}>
                    {bounty.type === "xp" && (
                      <Image
                        source={require("../../../assets/images/lightning.png")}
                        style={styles.bountyRewardIcon}
                        contentFit="contain"
                      />
                    )}
                    {bounty.type === "gems" && (
                      <Image
                        source={require("../../../assets/images/gem.png")}
                        style={styles.bountyRewardIcon}
                        contentFit="contain"
                      />
                    )}
                    {bounty.type === "coins" && (
                      <Image
                        source={require("../../../assets/images/coin.png")}
                        style={styles.bountyRewardIcon}
                        contentFit="contain"
                      />
                    )}
                    <Text style={styles.bountyRewardText}>{bounty.reward}</Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.bountiesLoading}>
                <Text style={styles.bountiesLoadingText}>No daily bounties available.</Text>
              </View>
            )}
          </View>
        </View>

        {/* 4. Trophy Cabinet (Recent Achievements) */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Image
                source={require("../../../assets/images/trophy.png")}
                style={styles.sectionIcon}
                contentFit="contain"
              />
              <Text style={styles.sectionTitle}>TROPHY CABINET</Text>
            </View>
            <TouchableOpacity style={styles.viewAllButton}>
              <Text style={styles.viewAllText}>SHELF</Text>
              <ChevronRight size={12} color="#a855f7" />
            </TouchableOpacity>
          </View>

          <View style={styles.trophyCabinetGrid}>
            <ScrollView
              horizontal
              nestedScrollEnabled={true}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.trophyScrollView}
            >
              {trophies.map((trophy) => {
                const isUnlocked = userTrophies.some((ut) => ut.trophyId === trophy.id);
                const icon = TROPHY_ICONS[trophy.iconName] || TROPHY_ICONS.medal;
                const glowColor = TROPHY_GLOWS[trophy.id] || "#fbbf24";

                return (
                  <TouchableOpacity
                    key={trophy.id}
                    style={styles.trophyItem}
                    activeOpacity={0.85}
                    onPress={() => setSelectedTrophy(trophy)}
                  >
                    <View style={[styles.trophyBadgeContainer, !isUnlocked && { opacity: 0.35 }]}>
                      <View style={[styles.trophyGlow, { backgroundColor: glowColor }]} />
                      <Image
                        source={icon}
                        style={styles.trophyBadgeImage}
                        contentFit="contain"
                      />
                      {!isUnlocked && (
                        <View style={styles.trophyLockBadge}>
                          <Lock size={10} color="#94a3b8" />
                        </View>
                      )}
                    </View>
                    <Text style={styles.trophyName} numberOfLines={1}>
                      {trophy.title}
                    </Text>
                    <Text style={styles.trophyDesc} numberOfLines={1}>
                      {isUnlocked ? "Earned" : trophy.conditionText}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>

        {/* 5. "User Realms" (Dynamic Course List) */}
        <View style={styles.sectionContainer}>
          <View style={styles.yourRealmsHeaderRow}>
            <View style={styles.yourRealmsTitleContainer}>
              <Text style={styles.yourRealmsTitle}>YOUR REALMS</Text>
              <Text style={styles.yourRealmsSubtitle}>Continue your mastery in these worlds</Text>
            </View>
            <TouchableOpacity 
              style={styles.yourRealmsViewAllButton}
              activeOpacity={0.85}
              onPress={() => router.replace("/(tabs)/quests")}
              hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
            >
              <Text style={styles.yourRealmsViewAllText}>VIEW ALL</Text>
              <ChevronRight size={10} color="#a855f7" style={{ marginLeft: 2 }} />
            </TouchableOpacity>
          </View>

          {enrolledCourses && enrolledCourses.length > 0 ? (
            <ScrollView
              horizontal
              nestedScrollEnabled={true}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.realmsScrollContainer}
            >
              {enrolledCourses.map((course) => {
                const isActive = activeCourse?.courseId === course.courseId;
                const progressPercent = Math.round(course.progress * 100);
                const category = getCourseCategory(course.title);
                const compColor = getComplementaryColor(course.accentColor);
                
                // Beautiful vibrant gradients for all cards to blend them into the background
                const gradientColors: [string, string, ...string[]] = [
                  `${course.accentColor}d0`, // Start with course accent color with high opacity
                  `${compColor}60`,         // Transition to complementary color
                  '#0b0c15'                  // Blend into the exact deep app background color
                ];

                return (
                  <TouchableOpacity
                    key={course.id}
                    style={styles.userRealmCardTouch}
                    activeOpacity={0.8}
                    onPress={() => handleSelectCourse(course)}
                  >
                    <LinearGradient
                      colors={gradientColors}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[
                        styles.userRealmCard,
                        { borderColor: `${course.accentColor}25`, borderWidth: 1.2 },
                        isActive && { borderColor: `${course.accentColor}99`, borderWidth: 1.8 },
                      ]}
                    >
                      <View style={styles.userRealmTopRow}>
                        <View style={[styles.userRealmCategoryPill, { backgroundColor: 'rgba(0, 0, 0, 0.45)' }]}>
                          <BookOpen size={10} color={course.accentColor} style={{ marginRight: 4 }} />
                          <Text style={[styles.userRealmCategoryText, { color: course.accentColor }]}>
                            {category}
                          </Text>
                        </View>
                        {isActive && (
                          <View style={[styles.userRealmActiveBadge, { backgroundColor: `${course.accentColor}22`, borderColor: `${course.accentColor}44` }]}>
                            <Sparkles size={8} color={course.accentColor} fill={course.accentColor} />
                            <Text style={[styles.userRealmActiveBadgeText, { color: course.accentColor }]}>ACTIVE</Text>
                          </View>
                        )}
                      </View>

                      <Text style={styles.userRealmTitle} numberOfLines={2}>
                        {course.title}
                      </Text>

                      <View style={styles.userRealmFooter}>
                        <View style={styles.userRealmProgressLabelRow}>
                          <Text style={styles.userRealmProgressText}>PROGRESS SYNC</Text>
                          <Text style={styles.userRealmProgressPercent}>{progressPercent}%</Text>
                        </View>
                        <View style={styles.userRealmProgressBarBg}>
                          <View style={[styles.userRealmProgressBarFill, { width: `${progressPercent}%`, backgroundColor: course.accentColor }]} />
                        </View>
                      </View>
                    </LinearGradient>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <View style={styles.emptyRealmsCard}>
              <View style={styles.emptyRealmsGlow} />
              <View style={styles.emptyRealmsIconContainer}>
                <Plus size={24} color="#a855f7" />
              </View>
              <Text style={styles.emptyRealmsTitle}>No Summoned Realms</Text>
              <Text style={styles.emptyRealmsSubtitle}>
                You haven&apos;t generated any custom courses yet. Forge one using the AI Scribe!
              </Text>
              <TouchableOpacity
                style={styles.emptyRealmsButton}
                activeOpacity={0.8}
                onPress={() => router.replace("/(tabs)/quests")}
              >
                <Sparkles size={14} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.emptyRealmsButtonText}>Forge a Realm</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>

      {toastMessage && (
        <Animated.View
          style={[
            styles.toastContainer,
            {
              transform: [{ translateY: toastY }],
              opacity: toastOpacity,
            },
            toastType === "chapter" && {
              shadowColor: "#10b981",
              shadowOpacity: 0.6,
              shadowRadius: 16,
              elevation: 10,
            }
          ]}
        >
          <LinearGradient
            colors={
              toastType === "warning"
                ? ["#ef4444", "#b91c1c"]
                : toastType === "info"
                ? ["#a855f7", "#3b82f6"]
                : toastType === "chapter"
                ? ["#10b981", "#059669"] // Emerald success color for chapter completion
                : ["#fbbf24", "#d97706"]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.toastGradient}
          >
            {toastType === "warning" ? (
              <Lock size={16} color="#ffffff" style={{ marginRight: 6 }} />
            ) : toastType === "chapter" ? (
              <Award size={18} color="#ffffff" fill="#ffffff22" style={{ marginRight: 6 }} />
            ) : (
              <Sparkles
                size={16}
                color={toastType === "info" ? "#ffffff" : "#0b0c15"}
                style={{ marginRight: 6 }}
              />
            )}
            <Text
              style={[
                styles.toastText,
                { color: (toastType === "reward") ? "#0b0c15" : "#ffffff" },
              ]}
            >
              {toastMessage}
            </Text>
          </LinearGradient>
        </Animated.View>
      )}

      {/* Trophy Detail Bottom Sheet Overlay */}
      {/* Campaign Completion Summary Dialog */}
      <Modal
        visible={courseCompletionVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setCourseCompletionVisible(false)}
      >
        <View style={styles.completionModalOverlay}>
          <View style={styles.completionModalContent}>
            <LinearGradient
              colors={["#fbbf24", "#d97706"]}
              style={styles.completionBadgeContainer}
            >
              <Award size={36} color="#0b0c15" fill="#0b0c1522" />
            </LinearGradient>
            
            <Text style={styles.upgradeTitle}>Campaign Mastered! 🚀</Text>

            <Text style={styles.upgradeDescription}>
              You have completed all chapters of &quot;{activeCourse?.title}&quot;. Here is your journey summary and rewards earned:
            </Text>

            {/* List of Finished Chapters and rewards */}
            <Text style={[styles.chapterRewardsTitle, { alignSelf: "flex-start", marginBottom: 8 }]}>CHAPTERS COMPLETED</Text>
            <ScrollView 
              style={styles.completionChaptersScroll} 
              contentContainerStyle={{ paddingBottom: 8 }}
              showsVerticalScrollIndicator={false}
            >
              {playerChapters.map((chapter: any, index: number) => {
                const totalSubtopics = chapter.subtopics?.length || 0;
                const quizXp = totalSubtopics * 20; // 20 XP per subtopic quiz
                const quizGems = totalSubtopics * 5; // 5 Gems/Coins per subtopic quiz
                const chapterXpBonus = 100; // 100 XP per chapter completed
                
                const chapterXp = quizXp + chapterXpBonus;
                const chapterCoins = quizGems;

                return (
                  <View key={index} style={styles.completionChapterRow}>
                    <View style={styles.completionChapterHeader}>
                      <CheckCircle2 size={14} color="#10b981" fill="#10b98122" style={{ marginRight: 6 }} />
                      <Text style={styles.completionChapterTitle} numberOfLines={1}>
                        Chapter {index + 1}: {chapter.title}
                      </Text>
                    </View>
                    <View style={styles.completionChapterRewards}>
                      <View style={styles.completionRewardBadge}>
                        <Image
                          source={require("../../../assets/images/lightning.png")}
                          style={styles.completionRewardIcon}
                          contentFit="contain"
                        />
                        <Text style={styles.completionRewardText}>+{chapterXp} XP</Text>
                      </View>
                      <View style={[styles.completionRewardBadge, styles.completionRewardGemsBadge]}>
                        <Image
                          source={require("../../../assets/images/coin-stack.png")}
                          style={styles.completionRewardIcon}
                          contentFit="contain"
                        />
                        <Text style={[styles.completionRewardText, { color: "#fbbf24" }]}>+{chapterCoins} Gems</Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            {/* Total rewards box */}
            <View style={styles.completionTotalBox}>
              <Text style={styles.completionTotalTitle}>GRAND TOTAL REWARDS</Text>
              <View style={styles.completionTotalRow}>
                <View style={styles.completionTotalItem}>
                  <Image
                    source={require("../../../assets/images/lightning.png")}
                    style={styles.completionTotalIcon}
                    contentFit="contain"
                  />
                  <Text style={styles.completionTotalVal}>+{totalCourseXp} XP</Text>
                </View>
                <View style={styles.completionTotalItem}>
                  <Image
                    source={require("../../../assets/images/coin-stack.png")}
                    style={styles.completionTotalIcon}
                    contentFit="contain"
                  />
                  <Text style={[styles.completionTotalVal, { color: "#fbbf24" }]}>+{totalCourseGems} Gems</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.upgradeBtn, { backgroundColor: "#fbbf24", marginTop: 12 }]}
              activeOpacity={0.8}
              onPress={() => setCourseCompletionVisible(false)}
            >
              <Text style={[styles.upgradeBtnText, { color: "#000000" }]}>Claim & Exit Citadel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {selectedTrophy && (
        <View style={styles.modalOverlay} pointerEvents="box-none">
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setSelectedTrophy(null)}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            
            <View style={styles.modalHeader}>
              <View style={[styles.modalIconContainer, !userTrophies.some(ut => ut.trophyId === selectedTrophy.id) && { opacity: 0.4 }]}>
                <View style={[styles.modalIconGlow, { backgroundColor: TROPHY_GLOWS[selectedTrophy.id] || "#fbbf24" }]} />
                <Image
                  source={TROPHY_ICONS[selectedTrophy.iconName] || TROPHY_ICONS.medal}
                  style={styles.modalIconImage}
                  contentFit="contain"
                />
              </View>
              <View style={styles.modalHeaderMeta}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <Text style={styles.modalTitle}>{selectedTrophy.title}</Text>
                  {userTrophies.some(ut => ut.trophyId === selectedTrophy.id) ? (
                    <View style={styles.earnedBadge}>
                      <Text style={styles.earnedBadgeText}>EARNED</Text>
                    </View>
                  ) : (
                    <View style={styles.lockedBadge}>
                      <Lock size={8} color="#94a3b8" />
                      <Text style={styles.lockedBadgeText}>LOCKED</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.modalSubTitle}>{selectedTrophy.description}</Text>
              </View>
            </View>

            <View style={styles.modalContent}>
              <View style={styles.modalReqRow}>
                <Award size={16} color="#fbbf24" style={{ marginRight: 8 }} />
                <Text style={styles.modalReqLabel}>Requirement:</Text>
                <Text style={styles.modalReqText}>{selectedTrophy.conditionText}</Text>
              </View>

              <View style={styles.modalRewardsContainer}>
                <Text style={styles.modalRewardsTitle}>COMPLETION REWARDS</Text>
                <View style={styles.modalRewardsRow}>
                  {selectedTrophy.xpReward > 0 && (
                    <View style={styles.modalRewardBadge}>
                      <Image
                        source={require("../../../assets/images/lightning.png")}
                        style={styles.modalRewardIcon}
                        contentFit="contain"
                      />
                      <Text style={styles.modalRewardText}>{selectedTrophy.xpReward} XP</Text>
                    </View>
                  )}
                  {selectedTrophy.gemReward > 0 && (
                    <View style={styles.modalRewardBadge}>
                      <Image
                        source={require("../../../assets/images/gem.png")}
                        style={styles.modalRewardIcon}
                        contentFit="contain"
                      />
                      <Text style={styles.modalRewardText}>{selectedTrophy.gemReward} Gems</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={styles.modalCloseButton}
              activeOpacity={0.8}
              onPress={() => setSelectedTrophy(null)}
            >
              <Text style={styles.modalCloseButtonText}>DISMISS</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      {/* 4. Course Player Modal */}
      <Modal
        visible={playerModalVisible}
        transparent={false}
        animationType="slide"
        onRequestClose={() => setPlayerModalVisible(false)}
      >
        <View style={styles.playerOverlay}>
          {/* Header */}
          <View style={styles.playerHeader}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.playerCourseLabel} numberOfLines={1}>
                {(activeCourse?.title || courseDetails?.title || "CUSTOM CAMPAIGN").toUpperCase()}
              </Text>
              {activePlayerTab === "lesson" && currentSubtopic ? (
                <Text style={[styles.playerHeaderChapterTitle, { color: activeRealm.accentColor || "#a855f7" }]} numberOfLines={1}>
                  Chapter {currentSubtopic.chapterIndex + 1}: {currentSubtopic.chapterTitle}
                </Text>
              ) : (
                <Text style={[styles.playerHeaderChapterTitle, { color: "#94a3b8" }]} numberOfLines={1}>
                  Campaign Map & Syllabus
                </Text>
              )}
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={styles.playerDifficulty}>
                {activeCourse?.difficulty?.toUpperCase() || "EASY"} MODE
              </Text>
              <TouchableOpacity
                style={styles.playerCloseBtn}
                onPress={() => {
                  setPlayerModalVisible(false);
                  setQuizState("idle");
                  setSelectedOptionIndex(null);
                  setReviewSubtopicIndex(null);
                }}
              >
                <Text style={styles.playerCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Tab bar */}
          <View style={styles.playerTabBar}>
            <TouchableOpacity
              style={[
                styles.playerTab,
                activePlayerTab === "lesson" && styles.playerTabActive,
              ]}
              onPress={() => setActivePlayerTab("lesson")}
            >
              <Text
                style={[
                  styles.playerTabText,
                  activePlayerTab === "lesson" && styles.playerTabTextActive,
                ]}
              >
                ACTIVE MILESTONE
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.playerTab,
                activePlayerTab === "map" && styles.playerTabActive,
              ]}
              onPress={() => setActivePlayerTab("map")}
            >
              <Text
                style={[
                  styles.playerTabText,
                  activePlayerTab === "map" && styles.playerTabTextActive,
                ]}
              >
                CAMPAIGN MAP
              </Text>
            </TouchableOpacity>
          </View>

          {/* Body */}
          <View style={styles.playerBody}>
            {playerLoading ? (
              <View style={styles.playerLoadingOverlay}>
                <ActivityIndicator size="large" color="#a855f7" />
                <Text style={styles.playerLoadingText}>Scribing Course Data...</Text>
              </View>
            ) : activePlayerTab === "lesson" ? (
              <ScrollView contentContainerStyle={styles.playerScroll} showsVerticalScrollIndicator={false}>
                {currentSubtopic ? (
                  <View>
                    {/* Milestone Header */}
                    <View style={styles.lessonMilestoneHeader}>
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 4 }}>
                        <Text style={[styles.lessonMilestoneLabel, { color: activeRealm.accentColor || "#38bdf8" }]}>
                          MILESTONE {currentSubtopic.subIndexWithinChapter + 1} OF {playerChapters[currentSubtopic.chapterIndex]?.subtopics.length || 0}
                        </Text>
                        {isReviewing && (
                          <View style={styles.reviewModeBadge}>
                            <Text style={styles.reviewModeBadgeText}>REVIEW MODE</Text>
                          </View>
                        )}
                      </View>

                      {/* Horizontal Segmented Subtopic Progress Bar */}
                      <View style={styles.chapterSubtopicsProgressRow}>
                        {(playerChapters[currentSubtopic.chapterIndex]?.subtopics || []).map((sub: any, idx: number) => {
                          const isSubCompleted = sub.completed;
                          const isSubActive = idx === currentSubtopic.subIndexWithinChapter;
                          
                          return (
                            <View
                              key={idx}
                              style={[
                                styles.chapterSubtopicProgressBar,
                                isSubCompleted && { backgroundColor: activeRealm.accentColor || "#a855f7" },
                                isSubActive && { 
                                  backgroundColor: "#ffffff", 
                                  shadowColor: activeRealm.accentColor || "#a855f7",
                                  shadowOffset: { width: 0, height: 0 },
                                  shadowOpacity: 0.8,
                                  shadowRadius: 4,
                                  elevation: 4
                                },
                                !isSubCompleted && !isSubActive && { backgroundColor: "#1e293b" }
                              ]}
                            />
                          );
                        })}
                      </View>

                      <Text style={styles.lessonTitle}>
                        {currentSubtopic.title}
                      </Text>
                    </View>

                    {/* Progress indicator */}
                    <View style={styles.lessonProgressSection}>
                      <Text style={styles.lessonProgressLabel}>
                        Campaign Progress: {currentSubtopicIndex} of {flatSubtopics.length} Milestones Reached
                      </Text>
                      <View style={styles.lessonProgressBg}>
                        <View
                          style={[
                            styles.lessonProgressFill,
                            { width: `${(currentSubtopicIndex / flatSubtopics.length) * 100}%` },
                          ]}
                        />
                      </View>
                    </View>

                    {/* Show content if not taking quiz, or correct/incorrect results */}
                    {quizState === "idle" && (
                      <View>
                        <View style={styles.lessonContentCard}>
                          <Text style={styles.lessonContentText}>{currentSubtopic.content}</Text>
                        </View>
                        {isReviewing ? (
                          <View style={{ gap: 10 }}>
                            <View style={{ flexDirection: "row", gap: 12 }}>
                              {activeSubtopicIndex > 0 ? (
                                <TouchableOpacity
                                  style={[styles.lessonActionBtn, { flex: 1, backgroundColor: "#1e293b", borderColor: "#334155", borderWidth: 1 }]}
                                  activeOpacity={0.8}
                                  onPress={() => {
                                    setReviewSubtopicIndex(activeSubtopicIndex - 1);
                                    setQuizState("idle");
                                    setSelectedOptionIndex(null);
                                  }}
                                >
                                  <Text style={styles.lessonActionBtnText}>Previous</Text>
                                </TouchableOpacity>
                              ) : (
                                <View style={{ flex: 1 }} />
                              )}
                              
                              {activeSubtopicIndex < flatSubtopics.length - 1 ? (
                                <TouchableOpacity
                                  style={[styles.lessonActionBtn, { flex: 1 }]}
                                  activeOpacity={0.8}
                                  onPress={() => {
                                    setReviewSubtopicIndex(activeSubtopicIndex + 1);
                                    setQuizState("idle");
                                    setSelectedOptionIndex(null);
                                  }}
                                >
                                  <Text style={styles.lessonActionBtnText}>Next</Text>
                                  <ChevronRight size={16} color="#ffffff" style={{ marginLeft: 6 }} />
                                </TouchableOpacity>
                              ) : (
                                <View style={{ flex: 1 }} />
                              )}
                            </View>

                            {!isCourseCompleted && reviewSubtopicIndex !== null && (
                              <TouchableOpacity
                                style={[styles.lessonActionBtn, { backgroundColor: "#1e293b", borderColor: "#334155", borderWidth: 1 }]}
                                activeOpacity={0.85}
                                onPress={() => {
                                  setReviewSubtopicIndex(null);
                                  setQuizState("idle");
                                  setSelectedOptionIndex(null);
                                }}
                              >
                                <Text style={styles.lessonActionBtnText}>Resume Active Spot</Text>
                              </TouchableOpacity>
                            )}

                            {isCourseCompleted && (
                              <TouchableOpacity
                                style={[styles.lessonActionBtn, { backgroundColor: "#10b981" }]}
                                activeOpacity={0.8}
                                onPress={() => {
                                  setActivePlayerTab("map");
                                }}
                              >
                                <Text style={styles.lessonActionBtnText}>View Campaign Map</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        ) : currentSubtopic.quizzes && currentSubtopic.quizzes.length > 0 ? (
                          <TouchableOpacity
                            style={styles.lessonActionBtn}
                            activeOpacity={0.8}
                            onPress={() => setQuizState("taking")}
                          >
                            <Sparkles size={16} color="#ffffff" style={{ marginRight: 6 }} />
                            <Text style={styles.lessonActionBtnText}>Slay the Quiz</Text>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            style={styles.lessonActionBtn}
                            activeOpacity={0.8}
                            onPress={handleAdvanceLesson}
                          >
                            <Text style={styles.lessonActionBtnText}>Complete Milestone</Text>
                            <ChevronRight size={16} color="#ffffff" style={{ marginLeft: 6 }} />
                          </TouchableOpacity>
                        )}
                      </View>
                    )}

                    {quizState === "taking" && currentSubtopic.quizzes && currentSubtopic.quizzes.length > 0 && (
                      <View style={styles.quizCard}>
                        <Text style={styles.quizQuestion}>
                          {`Question ${currentQuestionIndex + 1} of ${currentSubtopic.quizzes.length}:\n\n` + 
                           currentSubtopic.quizzes[currentQuestionIndex].question}
                        </Text>
                        <View style={styles.quizOptionsList}>
                          {currentSubtopic.quizzes[currentQuestionIndex].options.map((option: string, optIndex: number) => (
                            <TouchableOpacity
                              key={optIndex}
                              style={[
                                styles.quizOptionBtn,
                                selectedOptionIndex === optIndex && styles.quizOptionBtnSelected,
                              ]}
                              onPress={() => handleOptionSelect(optIndex)}
                            >
                              <Text
                                style={[
                                  styles.quizOptionText,
                                  selectedOptionIndex === optIndex && styles.quizOptionTextSelected,
                                ]}
                              >
                                {option}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>

                        <TouchableOpacity
                          style={[
                            styles.quizSubmitBtn,
                            selectedOptionIndex === null && styles.quizSubmitBtnDisabled,
                          ]}
                          disabled={selectedOptionIndex === null}
                          onPress={handleSubmitQuiz}
                        >
                          <Text style={styles.quizSubmitBtnText}>Submit Answer</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.lessonActionBtn, { backgroundColor: "#1e293b", borderColor: "#334155", borderWidth: 1, marginTop: 12 }]}
                          activeOpacity={0.8}
                          onPress={() => {
                            setQuizState("idle");
                            setSelectedOptionIndex(null);
                            setCurrentQuestionIndex(0);
                          }}
                        >
                          <Text style={styles.lessonActionBtnText}>Back to Lesson</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {quizState === "correct" && currentSubtopic.quizzes && currentSubtopic.quizzes.length > 0 && (
                      <View>
                        <View style={[styles.resultCard, styles.resultCardCorrect]}>
                          <Text style={styles.resultTitleCorrect}>VICTORY!</Text>
                          <Text style={styles.resultExplanation}>
                            {currentSubtopic.quizzes[currentQuestionIndex]?.explanation || currentSubtopic.quiz?.explanation}
                          </Text>

                          <View style={styles.rewardSummaryRow}>
                            <View style={styles.rewardSummaryBadge}>
                              <Text style={styles.rewardSummaryText}>+20 XP</Text>
                            </View>
                            <View style={styles.rewardSummaryBadge}>
                              <Text style={[styles.rewardSummaryText, styles.rewardSummaryTextGems]}>+5 Gems</Text>
                            </View>
                          </View>
                        </View>

                        {currentQuestionIndex < currentSubtopic.quizzes.length - 1 ? (
                          <TouchableOpacity
                            style={styles.lessonActionBtn}
                            activeOpacity={0.8}
                            onPress={handleNextQuestion}
                          >
                            <Text style={styles.lessonActionBtnText}>Next Question</Text>
                            <ChevronRight size={16} color="#ffffff" style={{ marginLeft: 6 }} />
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            style={styles.lessonActionBtn}
                            activeOpacity={0.8}
                            onPress={handleAdvanceLesson}
                          >
                            <Text style={styles.lessonActionBtnText}>Advance to Next Milestone</Text>
                            <ChevronRight size={16} color="#ffffff" style={{ marginLeft: 6 }} />
                          </TouchableOpacity>
                        )}

                        <TouchableOpacity
                          style={[styles.lessonActionBtn, { backgroundColor: "#1e293b", borderColor: "#334155", borderWidth: 1, marginTop: 12 }]}
                          activeOpacity={0.8}
                          onPress={() => {
                            setQuizState("idle");
                            setSelectedOptionIndex(null);
                            setCurrentQuestionIndex(0);
                          }}
                        >
                          <Text style={styles.lessonActionBtnText}>Back to Lesson</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {quizState === "incorrect" && currentSubtopic.quizzes && currentSubtopic.quizzes.length > 0 && (
                      <View>
                        <View style={[styles.resultCard, styles.resultCardIncorrect]}>
                          <Text style={styles.resultTitleIncorrect}>DEFEAT!</Text>
                          <Text style={styles.resultExplanation}>
                            Incorrect answer Cadet. Review the concepts and try again:{"\n\n"}
                            {currentSubtopic.quizzes[currentQuestionIndex]?.explanation || currentSubtopic.quiz?.explanation}
                          </Text>
                        </View>

                        <TouchableOpacity
                          style={[styles.lessonActionBtn, { backgroundColor: "#f43f5e" }]}
                          activeOpacity={0.8}
                          onPress={handleRetryQuiz}
                        >
                          <Text style={styles.lessonActionBtnText}>Retry Quiz</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.lessonActionBtn, { backgroundColor: "#1e293b", borderColor: "#334155", borderWidth: 1, marginTop: 12 }]}
                          activeOpacity={0.8}
                          onPress={() => {
                            setQuizState("idle");
                            setSelectedOptionIndex(null);
                            setCurrentQuestionIndex(0);
                          }}
                        >
                          <Text style={styles.lessonActionBtnText}>Back to Lesson</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ) : (
                  <View style={{ alignItems: "center", justifyContent: "center", flex: 1, marginTop: 40 }}>
                    <Text style={{ color: "#94a3b8" }}>No active milestone content found.</Text>
                  </View>
                )}
              </ScrollView>
            ) : (
              <ScrollView contentContainerStyle={styles.playerScroll} showsVerticalScrollIndicator={false}>
                {(playerChapters && playerChapters.length > 0 ? playerChapters : (courseDetails?.chapters || [])).map((chapter: any, chIndex: number) => {
                  const totalSubtopics = chapter.subtopics.length;
                  const completedSubtopics = chapter.subtopics.filter((sub: any) => sub.completed).length;
                  const progressPercent = totalSubtopics > 0 ? (completedSubtopics / totalSubtopics) * 100 : 0;

                  // A chapter is clickable if the user has reached/unlocked it
                  const firstSub = chapter.subtopics[0];
                  const firstSubAbsIndex = firstSub ? flatSubtopics.findIndex(fs => fs.id === firstSub.id) : -1;
                  const isChapterClickable = firstSubAbsIndex !== -1 && firstSubAbsIndex <= currentSubtopicIndex;

                  return (
                    <View key={chIndex} style={styles.mapChapterItem}>
                      <TouchableOpacity
                        style={[styles.mapChapterHeaderRow, { opacity: isChapterClickable ? 1 : 0.6 }]}
                        disabled={!isChapterClickable}
                        activeOpacity={0.7}
                        onPress={() => {
                          const firstSubOfChapter = chapter.subtopics[0];
                          if (firstSubOfChapter) {
                            const absIdx = flatSubtopics.findIndex(fs => fs.id === firstSubOfChapter.id);
                            if (absIdx !== -1) {
                              setReviewSubtopicIndex(absIdx);
                              setActivePlayerTab("lesson");
                              setQuizState("idle");
                              setSelectedOptionIndex(null);
                              showToast(`Exploring Chapter ${chIndex + 1}: ${chapter.title}`, "info");
                            }
                          }
                        }}
                      >
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text style={styles.mapChapterTitle}>{chapter.title.toUpperCase()}</Text>
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <Text style={styles.mapChapterProgressText}>
                            {completedSubtopics}/{totalSubtopics} Done
                          </Text>
                          {isChapterClickable && (
                            <ChevronRight size={12} color={activeRealm.accentColor || "#a855f7"} />
                          )}
                        </View>
                      </TouchableOpacity>
                      <View style={styles.mapChapterMiniBarBg}>
                        <View style={[styles.mapChapterMiniBarFill, { width: `${progressPercent}%` }]} />
                      </View>

                      {chapter.subtopics.map((sub: any, subIndex: number) => {
                        const absoluteIndex = flatSubtopics.findIndex((fs) => fs.id === sub.id);
                        const isCompleted = sub.completed;
                        const isActive = absoluteIndex === currentSubtopicIndex;
                        const isLocked = absoluteIndex > currentSubtopicIndex;
                        const isClickable = absoluteIndex !== -1 && absoluteIndex <= currentSubtopicIndex;

                        return (
                          <TouchableOpacity
                            key={subIndex}
                            style={[
                              styles.mapSubtopicItem,
                              isActive && styles.mapSubtopicItemActive,
                              !isClickable && { opacity: 0.5 }
                            ]}
                            disabled={!isClickable}
                            activeOpacity={0.7}
                            onPress={() => {
                              setReviewSubtopicIndex(absoluteIndex);
                              setActivePlayerTab("lesson");
                              setQuizState("idle");
                              setSelectedOptionIndex(null);
                            }}
                          >
                            <View
                              style={[
                                styles.mapStatusIndicator,
                                isCompleted && styles.mapStatusIndicatorCompleted,
                                isActive && styles.mapStatusIndicatorActive,
                                isLocked && styles.mapStatusIndicatorLocked,
                              ]}
                            >
                              {isCompleted && <Text style={{ color: "#ffffff", fontSize: 10 }}>✓</Text>}
                              {isActive && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#ffffff" }} />}
                              {isLocked && <Lock size={8} color="#94a3b8" />}
                            </View>
                            <View style={{ flex: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                              <Text
                                style={[
                                  styles.mapSubtopicText,
                                  isCompleted && styles.mapSubtopicTextCompleted,
                                  isActive && styles.mapSubtopicTextActive,
                                ]}
                              >
                                {sub.title}
                              </Text>
                              {isCompleted && (
                                <View style={styles.subtopicBadgeCompleted}>
                                  <Text style={styles.subtopicBadgeTextCompleted}>COMPLETED</Text>
                                </View>
                              )}
                              {isActive && (
                                <View style={styles.subtopicBadgeActive}>
                                  <Text style={styles.subtopicBadgeTextActive}>ACTIVE</Text>
                                </View>
                              )}
                              {isLocked && (
                                <View style={styles.subtopicBadgeLocked}>
                                  <Text style={styles.subtopicBadgeTextLocked}>LOCKED</Text>
                                </View>
                              )}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#0b0c15", // Cyber pitch-black background
  },
  lessonCourseTitle: {
    fontSize: 11,
    fontWeight: "900",
    color: "#a855f7",
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  mapChapterHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  mapChapterProgressText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#a855f7",
    letterSpacing: 0.5,
  },
  mapChapterMiniBarBg: {
    height: 4,
    backgroundColor: "#1e293b",
    borderRadius: 2,
    overflow: "hidden",
    marginBottom: 12,
    width: "100%",
  },
  mapChapterMiniBarFill: {
    height: "100%",
    backgroundColor: "#a855f7",
    borderRadius: 2,
  },
  rewardsSummaryBox: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: "#0f172a",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    width: "100%",
    marginVertical: 16,
    gap: 12,
  },
  rewardsSummaryItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rewardsSummaryIcon: {
    width: 24,
    height: 24,
  },
  rewardsSummaryText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "bold",
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: Platform.OS === "ios" ? 120 : 100, // accommodate tab bar
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0b0c15",
  },
  loadingText: {
    marginTop: 12,
    color: "#94a3b8",
    fontSize: 14,
    fontWeight: "600",
  },
  // Background Glows
  glow: {
    position: "absolute",
    width: width * 0.8,
    height: width * 0.8,
    borderRadius: (width * 0.8) / 2,
    opacity: 0.1,
  },
  glowTopRight: {
    top: -width * 0.1,
    right: -width * 0.2,
    backgroundColor: "#a855f7", // Purple glow
  },
  glowBottomLeft: {
    bottom: width * 0.1,
    left: -width * 0.3,
    backgroundColor: "#38bdf8", // Cyan glow
  },
  // Header Row
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: "#0b0c15",
  },
  headerLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: "#a855f7",
    letterSpacing: 2,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "900",
    color: "#ffffff",
    marginTop: 2,
  },
  topStatsRow: {
    flexDirection: "row",
    gap: 8,
  },
  topStatBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111827",
    borderColor: "#fbbf2433", // Alert Amber for coins
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  topStatXpBadge: {
    borderColor: "#a855f733", // Primary Purple for XP
  },
  topStatIcon: {
    width: 14,
    height: 14,
  },
  topStatText: {
    fontSize: 12,
    color: "#ffffff",
    fontWeight: "bold",
  },
  // 1. The Player Card
  playerCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b", // Subtle slate border
    borderWidth: 1,
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
    overflow: "hidden",
  },
  playerCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 16,
  },
  avatarContainer: {
    position: "relative",
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: "#334155", // Subtle slate ring
    padding: 2,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 28,
  },
  levelBadge: {
    position: "absolute",
    bottom: -6,
    right: -8,
    backgroundColor: "#fbbf24", // Gold level badge
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: "#111827",
  },
  levelBadgeText: {
    fontSize: 8,
    fontWeight: "900",
    color: "#0b0c15",
  },
  playerMeta: {
    flex: 1,
    justifyContent: "center",
    gap: 4,
  },
  playerName: {
    fontSize: 18,
    fontWeight: "900",
    color: "#ffffff",
  },
  playerTitleBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "#1e293b",
    borderColor: "#334155",
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  playerTitleText: {
    fontSize: 8,
    fontWeight: "900",
    color: "#94a3b8",
    letterSpacing: 1,
  },
  xpProgressSection: {
    width: "100%",
  },
  xpProgressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  xpProgressLabel: {
    fontSize: 11,
    color: "#ffffff",
    fontWeight: "600",
    opacity: 0.8,
  },
  xpProgressValue: {
    fontSize: 11,
    color: "#ffffff",
    fontWeight: "900",
  },
  xpProgressBarBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "#0b0c15",
    overflow: "hidden",
    marginBottom: 6,
  },
  xpProgressBarFill: {
    height: "100%",
    backgroundColor: "#a855f7",
    borderRadius: 4,
  },
  xpProgressFooter: {
    fontSize: 9,
    color: "#ffffff",
    opacity: 0.7,
    fontStyle: "italic",
  },
  // Sections General
  sectionContainer: {
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitleWithIcon: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionIcon: {
    width: 20,
    height: 20,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "900",
    color: "#94a3b8",
    letterSpacing: 1.5,
  },
  // 2. Active Quest (Continue Course)
  activeQuestCard: {
    backgroundColor: "#111827b3", // Semi-transparent glassmorphism
    borderColor: "#38bdf844", // Glowing cyan border
    borderWidth: 1.5,
    borderRadius: 24,
    overflow: "hidden",
    position: "relative",
    ...Platform.select({
      ios: {
        shadowColor: "#38bdf8",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  emptyQuestCard: {
    backgroundColor: "#111827b3",
    borderColor: "#1e293b",
    borderWidth: 1.5,
    borderRadius: 24,
    overflow: "hidden",
    position: "relative",
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyQuestGlow: {
    position: "absolute",
    top: -50,
    right: -50,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#a855f7",
    opacity: 0.08,
  },
  emptyQuestContent: {
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  emptyIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#a855f71a",
    borderColor: "#a855f733",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyQuestTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#ffffff",
    marginBottom: 8,
    textAlign: "center",
  },
  emptyQuestSubtitle: {
    fontSize: 13,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 20,
    paddingHorizontal: 12,
  },
  emptyQuestActions: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  emptyExploreButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1e293b",
    borderColor: "#334155",
    borderWidth: 1,
    borderRadius: 14,
    height: 48,
  },
  emptyExploreButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "bold",
  },
  emptyForgeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#a855f7",
    borderRadius: 14,
    height: 48,
  },
  emptyForgeButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "bold",
  },
  activeQuestGlowBorder: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: "#38bdf8", // Cyan indicator bar
  },
  activeQuestContent: {
    padding: 16,
    paddingTop: 20,
  },
  activeQuestHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 16,
  },
  questProgressRingContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  questProgressRingOuter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 4,
    borderColor: "#1e293b",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  questProgressRingActive: {
    position: "absolute",
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 4,
    borderColor: "transparent",
    borderTopColor: "#38bdf8",
    borderRightColor: "#38bdf8",
    borderLeftColor: "#38bdf8", // 75% arc representing ~60-70% progress
    transform: [{ rotate: "45deg" }],
  },
  questProgressRingInner: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#111827",
    justifyContent: "center",
    alignItems: "center",
  },
  questProgressText: {
    color: "#38bdf8",
    fontSize: 10,
    fontWeight: "900",
  },
  questMeta: {
    flex: 1,
    gap: 2,
  },
  questSubText: {
    fontSize: 8,
    fontWeight: "900",
    color: "#a855f7",
    letterSpacing: 1,
  },
  questTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#ffffff",
  },
  questNextLesson: {
    fontSize: 11,
    color: "#94a3b8",
  },
  playButtonGlow: {
    borderRadius: 20,
    ...Platform.select({
      ios: {
        shadowColor: "#a855f7",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
      },
    }),
  },
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  questRewardHook: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0f172a",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  rewardHookIcon: {
    width: 14,
    height: 14,
  },
  rewardHookText: {
    fontSize: 11,
    color: "#94a3b8",
  },
  rewardHighlight: {
    color: "#a855f7",
    fontWeight: "bold",
  },
  // 3. Daily Bounties
  bountyHeaderReward: {
    fontSize: 10,
    fontWeight: "900",
    color: "#fbbf24",
    letterSpacing: 1.5,
  },
  scribingText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#fbbf24",
    letterSpacing: 1.0,
  },
  bountiesContainer: {
    gap: 8,
  },
  bountiesLoading: {
    paddingVertical: 32,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 16,
  },
  bountiesLoadingText: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: "600",
  },
  bountyRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  bountyRowCompleted: {
    borderColor: "#fbbf2444",
    backgroundColor: "#11182788",
  },
  bountyCheckbox: {
    justifyContent: "center",
    alignItems: "center",
  },
  bountyCheckboxUnchecked: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: "#475569",
    backgroundColor: "transparent",
  },
  bountyCheckboxChecked: {
    width: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  bountyTaskText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: "#ffffff",
  },
  bountyTaskTextCompleted: {
    color: "#64748b",
    textDecorationLine: "line-through",
  },
  bountyRewardPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1e293b",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  bountyRewardIcon: {
    width: 12,
    height: 12,
  },
  bountyRewardText: {
    fontSize: 10,
    color: "#ffffff",
    fontWeight: "bold",
  },
  // 4. Trophy Cabinet
  viewAllButton: {
    flexDirection: "row",
    alignItems: "center",
  },
  viewAllText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#a855f7",
    letterSpacing: 1,
  },
  trophyCabinetGrid: {
    backgroundColor: "#11182780",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 16,
  },
  trophyScrollView: {
    paddingHorizontal: 16,
  },
  trophyItem: {
    alignItems: "center",
    width: 80,
    gap: 6,
    marginRight: 16,
  },
  trophyBadgeContainer: {
    width: 56,
    height: 56,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  trophyGlow: {
    position: "absolute",
    width: 40,
    height: 40,
    borderRadius: 20,
    opacity: 0.15,
  },
  trophyBadgeImage: {
    width: 44,
    height: 44,
    zIndex: 2,
  },
  trophyName: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "center",
  },
  trophyDesc: {
    fontSize: 8,
    color: "#64748b",
    textAlign: "center",
  },
  // 5. Unlockable Realms (Explore Realms)
  yourRealmsHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingHorizontal: 4,
    marginTop: 8,
  },
  yourRealmsTitleContainer: {
    gap: 2,
  },
  yourRealmsTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#ffffff",
    letterSpacing: 0.5,
  },
  yourRealmsSubtitle: {
    fontSize: 12,
    color: "#64748b",
    fontWeight: "600",
  },
  yourRealmsViewAllButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#a855f71a",
    borderColor: "#a855f73a",
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  yourRealmsViewAllText: {
    fontSize: 9,
    fontWeight: "900",
    color: "#a855f7",
    letterSpacing: 0.8,
  },
  realmsScrollContainer: {
    paddingRight: 4,
  },
  userRealmCardTouch: {
    marginRight: 16,
    borderRadius: 24,
    overflow: "hidden",
  },
  userRealmCard: {
    width: width * 0.68,
    height: 180,
    borderRadius: 24,
    padding: 20,
    justifyContent: "space-between",
  },
  userRealmTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
  },
  userRealmCategoryPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  userRealmCategoryText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  userRealmTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#ffffff",
    lineHeight: 22,
    marginTop: 10,
    marginBottom: "auto",
  },
  userRealmFooter: {
    width: "100%",
    marginTop: 10,
  },
  userRealmProgressLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  userRealmProgressText: {
    fontSize: 9,
    color: "#94a3b8",
    fontWeight: "800",
    letterSpacing: 1,
  },
  userRealmProgressPercent: {
    fontSize: 12,
    fontWeight: "900",
    color: "#ffffff",
  },
  userRealmProgressBarBg: {
    height: 8,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderRadius: 4,
    overflow: "hidden",
  },
  userRealmProgressBarFill: {
    height: "100%",
    borderRadius: 4,
  },
  userRealmActiveBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  userRealmActiveBadgeText: {
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  // Empty State Styles
  emptyRealmsCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1.5,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
    width: "100%",
  },
  emptyRealmsGlow: {
    position: "absolute",
    top: -60,
    right: -60,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "#a855f7",
    opacity: 0.05,
  },
  emptyRealmsIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#a855f715",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  emptyRealmsTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#ffffff",
    marginBottom: 6,
  },
  emptyRealmsSubtitle: {
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  emptyRealmsButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#a855f7",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    ...Platform.select({
      ios: {
        shadowColor: "#a855f7",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
    }),
  },
  emptyRealmsButtonText: {
    fontSize: 12,
    fontWeight: "900",
    color: "#ffffff",
    letterSpacing: 0.5,
  },
  toastContainer: {
    position: "absolute",
    bottom: Platform.OS === "ios" ? 110 : 90,
    alignSelf: "center",
    zIndex: 999,
    ...Platform.select({
      ios: {
        shadowColor: "#fbbf24",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  toastGradient: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
  },
  toastText: {
    color: "#0b0c15",
    fontWeight: "900",
    fontSize: 14,
    letterSpacing: 0.5,
  },
  trophyLockBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    backgroundColor: "#1e293b",
    borderColor: "#334155",
    borderWidth: 1.5,
    borderRadius: 8,
    padding: 3,
    justifyContent: "center",
    alignItems: "center",
  },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "flex-end",
    zIndex: 9999,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(3, 7, 18, 0.75)",
  },
  modalSheet: {
    backgroundColor: "#111827",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderColor: "#1e293b",
    borderWidth: 1.5,
    borderBottomWidth: 0,
    padding: 24,
    paddingBottom: Platform.OS === "ios" ? 40 : 28,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#334155",
    alignSelf: "center",
    marginBottom: 20,
  },
  modalHeader: {
    flexDirection: "row",
    gap: 16,
    alignItems: "center",
    marginBottom: 20,
  },
  modalIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "#0b0c15",
    borderColor: "#1e293b",
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  modalIconGlow: {
    position: "absolute",
    width: 40,
    height: 40,
    borderRadius: 20,
    opacity: 0.15,
  },
  modalIconImage: {
    width: 36,
    height: 36,
    zIndex: 1,
  },
  modalHeaderMeta: {
    flex: 1,
    gap: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#ffffff",
  },
  modalSubTitle: {
    fontSize: 13,
    color: "#94a3b8",
    lineHeight: 18,
  },
  earnedBadge: {
    backgroundColor: "#10b98115",
    borderColor: "#10b9813b",
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  earnedBadgeText: {
    fontSize: 8,
    fontWeight: "900",
    color: "#10b981",
    letterSpacing: 0.5,
  },
  lockedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#3341551a",
    borderColor: "#4755694d",
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  lockedBadgeText: {
    fontSize: 8,
    fontWeight: "900",
    color: "#94a3b8",
    letterSpacing: 0.5,
  },
  modalContent: {
    backgroundColor: "#0b0c15",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    gap: 16,
  },
  modalReqRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  modalReqLabel: {
    fontSize: 12,
    fontWeight: "900",
    color: "#fbbf24",
    marginRight: 6,
    letterSpacing: 0.5,
  },
  modalReqText: {
    flex: 1,
    fontSize: 12,
    color: "#e2e8f0",
    fontWeight: "600",
  },
  modalRewardsContainer: {
    borderTopWidth: 1,
    borderTopColor: "#1e293b",
    paddingTop: 14,
    gap: 10,
  },
  modalRewardsTitle: {
    fontSize: 9,
    fontWeight: "900",
    color: "#64748b",
    letterSpacing: 1.5,
  },
  modalRewardsRow: {
    flexDirection: "row",
    gap: 8,
  },
  modalRewardBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1e293b",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
  },
  modalRewardIcon: {
    width: 14,
    height: 14,
  },
  modalRewardText: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#ffffff",
  },
  modalCloseButton: {
    backgroundColor: "#a855f7",
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  modalCloseButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  // Course Player Styles
  playerOverlay: {
    flex: 1,
    backgroundColor: "#0b0c15",
  },
  playerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 50 : 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#1e293b",
    backgroundColor: "#0f172a",
  },
  playerTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#ffffff",
    flex: 1,
    marginRight: 12,
  },
  playerDifficulty: {
    fontSize: 10,
    fontWeight: "900",
    color: "#fbbf24",
    letterSpacing: 1.5,
    backgroundColor: "#fbbf2414",
    borderColor: "#fbbf2433",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  playerCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#1e293b",
    justifyContent: "center",
    alignItems: "center",
  },
  playerCloseBtnText: {
    color: "#94a3b8",
    fontSize: 18,
    fontWeight: "bold",
  },
  playerTabBar: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#1e293b",
    backgroundColor: "#0f172a",
  },
  playerTab: {
    flex: 1,
    paddingVertical: 14,
    alignItems: "center",
  },
  playerTabActive: {
    borderBottomWidth: 2,
    borderBottomColor: "#a855f7",
  },
  playerTabText: {
    fontSize: 12,
    fontWeight: "900",
    color: "#64748b",
    letterSpacing: 1,
  },
  playerTabTextActive: {
    color: "#a855f7",
  },
  playerBody: {
    flex: 1,
  },
  playerScroll: {
    flexGrow: 1,
    padding: 20,
  },
  // Lesson view
  lessonMetaText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#38bdf8",
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  lessonTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#ffffff",
    marginBottom: 16,
  },
  lessonProgressSection: {
    marginBottom: 20,
  },
  lessonProgressLabel: {
    fontSize: 10,
    color: "#64748b",
    fontWeight: "700",
    marginBottom: 6,
  },
  lessonProgressBg: {
    height: 6,
    backgroundColor: "#1e293b",
    borderRadius: 3,
    overflow: "hidden",
  },
  lessonProgressFill: {
    height: "100%",
    backgroundColor: "#10b981",
    borderRadius: 3,
  },
  lessonContentCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
  },
  lessonContentText: {
    fontSize: 14,
    color: "#f8fafc",
    lineHeight: 22,
    marginBottom: 12,
  },
  lessonActionBtn: {
    backgroundColor: "#a855f7",
    height: 52,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    ...Platform.select({
      ios: {
        shadowColor: "#a855f7",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
      },
    }),
  },
  lessonActionBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  // Quiz View
  quizCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
  },
  quizQuestion: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#ffffff",
    lineHeight: 24,
    marginBottom: 20,
  },
  quizOptionsList: {
    gap: 12,
  },
  quizOptionBtn: {
    backgroundColor: "#0b0c15",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  quizOptionBtnSelected: {
    borderColor: "#a855f7",
    backgroundColor: "#a855f714",
  },
  quizOptionText: {
    fontSize: 14,
    color: "#f8fafc",
    lineHeight: 20,
  },
  quizOptionTextSelected: {
    color: "#a855f7",
    fontWeight: "bold",
  },
  quizSubmitBtn: {
    backgroundColor: "#10b981",
    height: 50,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  quizSubmitBtnDisabled: {
    backgroundColor: "#1e293b",
  },
  quizSubmitBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "bold",
  },
  // Result views
  resultCard: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
    alignItems: "center",
    borderWidth: 1.5,
    gap: 12,
  },
  resultCardCorrect: {
    backgroundColor: "#10b98114",
    borderColor: "#10b98144",
  },
  resultCardIncorrect: {
    backgroundColor: "#f43f5e14",
    borderColor: "#f43f5e44",
  },
  resultTitleCorrect: {
    fontSize: 20,
    fontWeight: "900",
    color: "#10b981",
    letterSpacing: 0.5,
  },
  resultTitleIncorrect: {
    fontSize: 20,
    fontWeight: "900",
    color: "#f43f5e",
    letterSpacing: 0.5,
  },
  resultExplanation: {
    fontSize: 13,
    color: "#94a3b8",
    lineHeight: 20,
    textAlign: "center",
  },
  rewardSummaryRow: {
    flexDirection: "row",
    gap: 12,
    marginVertical: 8,
  },
  rewardSummaryBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1e293b",
    borderColor: "#334155",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 6,
  },
  rewardSummaryText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "bold",
  },
  rewardSummaryTextGems: {
    color: "#fbbf24",
  },
  // Map View
  mapChapterItem: {
    marginBottom: 24,
  },
  mapChapterTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: "#fbbf24",
    letterSpacing: 1,
    marginBottom: 12,
  },
  mapSubtopicItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderLeftWidth: 1,
    borderLeftColor: "#1e293b",
    paddingLeft: 16,
    marginLeft: 8,
    gap: 12,
  },
  mapSubtopicItemActive: {
    borderLeftColor: "#38bdf8",
  },
  mapStatusIndicator: {
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: -25,
  },
  mapStatusIndicatorCompleted: {
    backgroundColor: "#10b981",
  },
  mapStatusIndicatorActive: {
    backgroundColor: "#38bdf8",
    borderWidth: 2,
    borderColor: "#0b0c15",
  },
  mapStatusIndicatorLocked: {
    backgroundColor: "#1e293b",
  },
  mapSubtopicText: {
    fontSize: 13,
    color: "#64748b",
  },
  mapSubtopicTextCompleted: {
    color: "#94a3b8",
    textDecorationLine: "line-through",
  },
  mapSubtopicTextActive: {
    color: "#ffffff",
    fontWeight: "bold",
  },
  upgradeModalContent: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    width: "90%",
    maxWidth: 400,
  },
  upgradeIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: "#fbbf2433",
    backgroundColor: "#fbbf2415",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  upgradeTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#ffffff",
    marginBottom: 12,
    textAlign: "center",
  },
  upgradeDescription: {
    fontSize: 14,
    color: "#94a3b8",
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 20,
  },
  upgradeBtn: {
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  upgradeBtnText: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  playerCourseLabel: {
    fontSize: 16,
    fontWeight: "900",
    color: "#ffffff",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  playerHeaderChapterTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#94a3b8",
    marginTop: 0,
  },
  lessonMilestoneHeader: {
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1e293b",
  },
  lessonMilestoneLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: "#38bdf8",
    letterSpacing: 2,
    marginBottom: 4,
  },
  reviewModeBadge: {
    backgroundColor: "#f59e0b22",
    borderColor: "#f59e0b44",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  reviewModeBadgeText: {
    fontSize: 9,
    fontWeight: "900",
    color: "#f59e0b",
    letterSpacing: 1,
  },
  lastChapterCompletedBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fbbf2410",
    borderColor: "#fbbf2433",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16,
    width: "100%",
    justifyContent: "center",
  },
  lastChapterCompletedText: {
    color: "#fbbf24",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  rewardsSummarySubtext: {
    fontSize: 10,
    color: "#64748b",
    fontWeight: "700",
    marginTop: 2,
  },
  chapterRewardsBox: {
    backgroundColor: "#1e293b50",
    borderColor: "#334155",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    width: "100%",
    marginBottom: 20,
  },
  chapterRewardsTitle: {
    fontSize: 10,
    fontWeight: "900",
    color: "#94a3b8",
    letterSpacing: 1.5,
    textAlign: "center",
    marginBottom: 12,
  },
  chapterRewardsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  chapterRewardItem: {
    alignItems: "center",
  },
  chapterRewardVal: {
    fontSize: 16,
    fontWeight: "900",
    color: "#10b981",
  },
  chapterRewardLabel: {
    fontSize: 10,
    color: "#64748b",
    marginTop: 2,
  },
  subtopicBadgeCompleted: {
    backgroundColor: "#10b98122",
    borderColor: "#10b98144",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  subtopicBadgeTextCompleted: {
    fontSize: 8,
    fontWeight: "900",
    color: "#10b981",
    letterSpacing: 0.5,
  },
  subtopicBadgeActive: {
    backgroundColor: "#38bdf822",
    borderColor: "#38bdf844",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  subtopicBadgeTextActive: {
    fontSize: 8,
    fontWeight: "900",
    color: "#38bdf8",
    letterSpacing: 0.5,
  },
  subtopicBadgeLocked: {
    backgroundColor: "#1e293b50",
    borderColor: "#334155",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  subtopicBadgeTextLocked: {
    fontSize: 8,
    fontWeight: "900",
    color: "#64748b",
    letterSpacing: 0.5,
  },
  playerLoadingOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0b0c15",
  },
  playerLoadingText: {
    marginTop: 12,
    color: "#94a3b8",
    fontSize: 14,
    fontWeight: "600",
  },
  // Subtopic progress segmented bar styles
  chapterSubtopicsProgressRow: {
    flexDirection: "row",
    gap: 6,
    marginVertical: 12,
    width: "100%",
  },
  chapterSubtopicProgressBar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  // Completion modal centering overlay
  completionModalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(3, 7, 18, 0.85)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10000,
  },
  completionModalContent: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1.5,
    borderRadius: 28,
    padding: 24,
    width: "90%",
    maxWidth: 400,
    alignItems: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#a855f7",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  completionBadgeContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#fbbf24",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  completionChaptersScroll: {
    maxHeight: 200,
    width: "100%",
    marginVertical: 12,
  },
  completionChapterRow: {
    backgroundColor: "#1e293b44",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  completionChapterHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  completionChapterTitle: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "bold",
    flex: 1,
  },
  completionChapterRewards: {
    flexDirection: "row",
    gap: 8,
  },
  completionRewardBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#1e293b",
    borderColor: "#334155",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  completionRewardGemsBadge: {
    borderColor: "#fbbf2433",
  },
  completionRewardIcon: {
    width: 12,
    height: 12,
  },
  completionRewardText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#ffffff",
  },
  completionTotalBox: {
    width: "100%",
    backgroundColor: "#1e293b66",
    borderColor: "#334155",
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 14,
    marginTop: 8,
    marginBottom: 12,
  },
  completionTotalTitle: {
    fontSize: 10,
    fontWeight: "900",
    color: "#fbbf24",
    letterSpacing: 1.5,
    textAlign: "center",
    marginBottom: 8,
  },
  completionTotalRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  completionTotalItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  completionTotalIcon: {
    width: 16,
    height: 16,
  },
  completionTotalVal: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#ffffff",
  },
});
