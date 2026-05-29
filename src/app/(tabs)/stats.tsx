import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Dimensions,
  Platform,
  ActivityIndicator,
  Modal,
  TouchableOpacity,
  Pressable,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import {
  Zap,
  Gem,
  CheckCircle2,
  TrendingUp,
  Lock,
  Flame,
  Crown,
  Check,
} from "lucide-react-native";
import { useDbUser } from "@/context/UserContext";
import { supabase } from "@/lib/supabase";

const { width } = Dimensions.get("window");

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

export default function StatsScreen() {
  const {
    dbUser,
    isLoadingDbUser,
    trophies,
    userTrophies,
    claimDailyStreak,
    enrolledCourses,
    refetchDbUser,
  } = useDbUser();

  const xp = dbUser?.xp ?? 0;
  const gems = dbUser?.gems ?? 0;
  const currentStreak = dbUser?.streak ?? 0;

  // Calculate real completed courses from context
  const completedCampaigns = enrolledCourses.filter((c) => c.progress >= 1.0).length;

  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState(true);
  const [isClaimingStreak, setIsClaimingStreak] = useState(false);
  const [isStreakModalVisible, setIsStreakModalVisible] = useState(false);
  const [streakClaimResult, setStreakClaimResult] = useState<{
    success: boolean;
    streakCount: number;
    alreadyClaimed: boolean;
  } | null>(null);
  const [selectedTrophy, setSelectedTrophy] = useState<any>(null);

  // Check if daily streak has been checked in today
  const hasClaimedToday = (() => {
    if (!dbUser?.lastStreakUpdate) return false;
    const now = new Date();
    const lastUpdate = new Date(dbUser.lastStreakUpdate);
    return (
      now.getFullYear() === lastUpdate.getFullYear() &&
      now.getMonth() === lastUpdate.getMonth() &&
      now.getDate() === lastUpdate.getDate()
    );
  })();

  const [weeklyProgress, setWeeklyProgress] = useState<any[]>([]);
  const [isLoadingWeeklyProgress, setIsLoadingWeeklyProgress] = useState(true);

  const fetchLeaderboard = useCallback(async () => {
    try {
      setIsLoadingLeaderboard(true);
      const { data, error } = await supabase
        .from("users")
        .select("id, display_name, xp, citadel_level, gems")
        .order("xp", { ascending: false })
        .limit(10);

      if (error) {
        console.error("Error fetching global leaderboard:", error);
      } else if (data) {
        setLeaderboard(data);
      }
    } catch (err) {
      console.error("Exception fetching leaderboard:", err);
    } finally {
      setIsLoadingLeaderboard(false);
    }
  }, []);

  const fetchWeeklyActivity = useCallback(async () => {
    if (!dbUser) return;
    try {
      setIsLoadingWeeklyProgress(true);
      const daysLabel = ["S", "M", "T", "W", "T", "F", "S"];
      const last7Days: { dateStr: string; day: string; xp: number }[] = [];
      const dateStrings: string[] = [];

      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toLocaleDateString("sv-SE");
        dateStrings.push(dateStr);
        last7Days.push({
          dateStr,
          day: daysLabel[d.getDay()],
          xp: 0,
        });
      }

      const { data, error } = await supabase
        .from("user_daily_activity")
        .select("date, xp_earned")
        .eq("user_id", dbUser.id)
        .in("date", dateStrings);

      if (error) {
        console.error("Error fetching weekly activity:", error);
      } else if (data) {
        data.forEach((row: any) => {
          const matchedDay = last7Days.find((d) => d.dateStr === row.date);
          if (matchedDay) {
            matchedDay.xp = row.xp_earned;
          }
        });
      }

      const DAILY_XP_GOAL = 300;
      const formattedProgress = last7Days.map((d) => ({
        day: d.day,
        xp: d.xp,
        pct: Math.min(1.0, d.xp / DAILY_XP_GOAL),
      }));

      setWeeklyProgress(formattedProgress);
    } catch (err) {
      console.error("Exception fetching weekly activity:", err);
    } finally {
      setIsLoadingWeeklyProgress(false);
    }
  }, [dbUser]);

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refetchDbUser(),
        fetchLeaderboard(),
        fetchWeeklyActivity(),
      ]);
    } catch (err) {
      console.error("Error refreshing stats screen:", err);
    } finally {
      setRefreshing(false);
    }
  }, [refetchDbUser, fetchLeaderboard, fetchWeeklyActivity]);

  useEffect(() => {
    fetchLeaderboard();
    fetchWeeklyActivity();
  }, [dbUser?.xp, fetchLeaderboard, fetchWeeklyActivity]);

  const handleStreakCheckIn = async () => {
    setIsClaimingStreak(true);
    const result = await claimDailyStreak();
    setIsClaimingStreak(false);
    setStreakClaimResult(result);
    setIsStreakModalVisible(true);
    if (result.success) {
      fetchWeeklyActivity();
    }
  };

  const renderTrophyCabinet = () => {
    if (trophies.length === 0) {
      return (
        <View style={styles.cabinetLoading}>
          <ActivityIndicator size="small" color="#10b981" />
          <Text style={styles.cabinetLoadingText}>Loading cabinet items...</Text>
        </View>
      );
    }

    const cabinetTrophies = trophies.slice(0, 9);
    while (cabinetTrophies.length < 9) {
      cabinetTrophies.push({
        id: `mock-${cabinetTrophies.length}`,
        title: "Mystery Trophy",
        description: "Continue learning to discover this secret award.",
        conditionText: "Requirements unknown",
        iconName: "lock",
        xpReward: 0,
        gemReward: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    const rows = [];
    for (let i = 0; i < 9; i += 3) {
      rows.push(cabinetTrophies.slice(i, i + 3));
    }

    return (
      <View style={styles.cabinetGrid}>
        {rows.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.cabinetRow}>
            {row.map((trophy) => {
              const isUnlocked =
                userTrophies.some((ut) => ut.trophyId === trophy.id) &&
                !trophy.id.startsWith("mock-");
              const icon = TROPHY_ICONS[trophy.iconName] || TROPHY_ICONS.medal;
              const glowColor = TROPHY_GLOWS[trophy.id] || "#fbbf24";

              return (
                <TouchableOpacity
                  key={trophy.id}
                  style={[
                    styles.cabinetItem,
                    isUnlocked
                      ? { borderColor: `${glowColor}40`, backgroundColor: "#111827" }
                      : styles.cabinetItemLocked,
                  ]}
                  onPress={() => setSelectedTrophy({ ...trophy, isUnlocked })}
                  activeOpacity={0.7}
                >
                  {/* Lock Indicator badge in top right corner if locked */}
                  {!isUnlocked && (
                    <View style={styles.lockBadgeCorner}>
                      <Lock size={9} color="#64748b" />
                    </View>
                  )}

                  <View
                    style={[
                      styles.cabinetIconContainer,
                      { position: "relative", overflow: "hidden" },
                      !isUnlocked && { opacity: 0.35 }
                    ]}
                  >
                    {/* Glowing background ring */}
                    <View style={{ backgroundColor: glowColor, position: "absolute", width: 28, height: 28, borderRadius: 14, opacity: 0.15 }} />
                    <Image
                      source={icon}
                      style={{ width: 28, height: 28, zIndex: 2 }}
                      contentFit="contain"
                    />
                  </View>
                  <Text
                    style={[
                      styles.cabinetItemTitle,
                      isUnlocked ? { color: "#ffffff" } : { color: "#64748b" },
                    ]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {trophy.title}
                  </Text>
                  {isUnlocked && (
                    <View style={[styles.unlockedDot, { backgroundColor: glowColor }]} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>
    );
  };

  const renderLeaderboard = () => {
    if (isLoadingLeaderboard) {
      return (
        <View style={styles.leaderboardLoading}>
          <ActivityIndicator size="small" color="#38bdf8" />
          <Text style={styles.leaderboardLoadingText}>Retrieving global records...</Text>
        </View>
      );
    }

    return (
      <View style={styles.leaderboardCard}>
        {leaderboard.map((leader, index) => {
          const isCurrentUser = leader.id === dbUser?.id;
          const rank = index + 1;

          return (
            <View
              key={leader.id || index}
              style={[
                styles.leaderboardRow,
                isCurrentUser && styles.leaderboardRowHighlight,
                index === leaderboard.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              {/* Rank column */}
              <View style={styles.rankCol}>
                {rank === 1 ? (
                  <Crown size={16} color="#fbbf24" fill="#fbbf24" />
                ) : rank === 2 ? (
                  <Crown size={16} color="#cbd5e1" fill="#cbd5e1" />
                ) : rank === 3 ? (
                  <Crown size={16} color="#b45309" fill="#b45309" />
                ) : (
                  <Text style={styles.rankText}>{rank}</Text>
                )}
              </View>

              {/* User Avatar Initial */}
              <View
                style={[
                  styles.avatarContainer,
                  isCurrentUser && { borderColor: "#a855f7" },
                ]}
              >
                <Text style={styles.avatarText}>
                  {(leader.display_name || "C").charAt(0).toUpperCase()}
                </Text>
              </View>

              {/* User Name and Level */}
              <View style={styles.leaderMeta}>
                <Text
                  style={[
                    styles.leaderName,
                    isCurrentUser && styles.leaderNameHighlight,
                  ]}
                  numberOfLines={1}
                >
                  {leader.display_name || "Anonymous Explorer"}
                </Text>
                <Text style={styles.leaderSubtext}>Citadel Level {leader.citadel_level || 1}</Text>
              </View>

              {/* XP column */}
              <View style={styles.xpCol}>
                <Zap size={11} color="#a855f7" fill="#a855f7" style={{ marginRight: 2 }} />
                <Text style={styles.xpValueText}>{leader.xp} XP</Text>
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  if (isLoadingDbUser) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#10b981" />
          <Text style={styles.loadingText}>Loading performance data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      {/* Background Glows */}
      <View style={[styles.glow, styles.glowTopRight]} pointerEvents="none" />
      <View style={[styles.glow, styles.glowBottomLeft]} pointerEvents="none" />

      {/* Header Row */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.headerLabel}>CADET DATA</Text>
          <Text style={styles.headerTitle}>Performance Stats</Text>
        </View>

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
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#38bdf8"
            colors={["#38bdf8"]}
          />
        }
      >
        {/* Streak Check-In Card */}
        <View style={styles.streakCheckInCard}>
          <LinearGradient
            colors={hasClaimedToday ? ["#111827", "#0f172a"] : ["#3b0764", "#0f172a"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.streakGradient}
          >
            <View style={styles.streakHeaderRow}>
              <View style={styles.streakHeaderInfo}>
                <Text style={styles.streakCardLabel}>DAILY SYSTEM CHECK-IN</Text>
                <Text style={styles.streakCardTitle}>
                  {hasClaimedToday ? "Streak Active! 🔥" : "Daily Streak Ready!"}
                </Text>
                <Text style={styles.streakCardDesc}>
                  {hasClaimedToday
                    ? "Check back tomorrow to keep the flame alive."
                    : "Secure today's system sync for +50 XP and +10 Gems!"}
                </Text>
              </View>
              <View
                style={[
                  styles.streakFireIconContainer,
                  hasClaimedToday
                    ? { backgroundColor: "#f43f5e15", borderColor: "#f43f5e30" }
                    : { backgroundColor: "#fbbf2415", borderColor: "#fbbf2430" },
                ]}
              >
                <Flame
                  size={32}
                  color={hasClaimedToday ? "#f43f5e" : "#fbbf24"}
                  fill={hasClaimedToday ? "#f43f5e" : "transparent"}
                />
                <Text style={styles.streakCountBadge}>{currentStreak}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.streakActionButton,
                hasClaimedToday ? styles.streakActionButtonClaimed : styles.streakActionButtonReady,
              ]}
              onPress={
                hasClaimedToday
                  ? () => {
                      setStreakClaimResult({
                        success: false,
                        streakCount: currentStreak,
                        alreadyClaimed: true,
                      });
                      setIsStreakModalVisible(true);
                    }
                  : handleStreakCheckIn
              }
              disabled={isClaimingStreak}
            >
              {isClaimingStreak ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : hasClaimedToday ? (
                <>
                  <Check size={16} color="#10b981" style={{ marginRight: 6 }} />
                  <Text style={styles.streakActionButtonTextClaimed}>View Streak Status</Text>
                </>
              ) : (
                <Text style={styles.streakActionButtonText}>Initialize Check-In</Text>
              )}
            </TouchableOpacity>
          </LinearGradient>
        </View>

        {/* Metrics Grid */}
        <View style={styles.metricsGrid}>
          {/* Card 1: XP */}
          <View style={styles.metricCard}>
            <View style={[styles.metricIconContainer, { backgroundColor: "#a855f715" }]}>
              <Zap size={18} color="#a855f7" />
            </View>
            <View style={styles.metricMeta}>
              <Text style={styles.metricLabelText}>TOTAL XP</Text>
              <Text style={styles.metricValueText}>{xp}</Text>
            </View>
          </View>

          {/* Card 2: Gems */}
          <View style={styles.metricCard}>
            <View style={[styles.metricIconContainer, { backgroundColor: "#fbbf2415" }]}>
              <Gem size={18} color="#fbbf24" />
            </View>
            <View style={styles.metricMeta}>
              <Text style={styles.metricLabelText}>GEMS HELD</Text>
              <Text style={styles.metricValueText}>{gems}</Text>
            </View>
          </View>

          {/* Card 3: Campaigns */}
          <View style={styles.metricCard}>
            <View style={[styles.metricIconContainer, { backgroundColor: "#10b98115" }]}>
              <CheckCircle2 size={18} color="#10b981" />
            </View>
            <View style={styles.metricMeta}>
              <Text style={styles.metricLabelText}>COMPLETED</Text>
              <Text style={styles.metricValueText}>{completedCampaigns}</Text>
            </View>
          </View>

          {/* Card 4: Streak */}
          <View style={styles.metricCard}>
            <View style={[styles.metricIconContainer, { backgroundColor: "#f43f5e15" }]}>
              <Flame size={18} color="#f43f5e" />
            </View>
            <View style={styles.metricMeta}>
              <Text style={styles.metricLabelText}>STREAK</Text>
              <Text style={styles.metricValueText}>{currentStreak} Days</Text>
            </View>
          </View>
        </View>

        {/* Weekly Progress Chart */}
        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <TrendingUp size={16} color="#38bdf8" />
            <Text style={styles.chartTitle}>Weekly XP Activity</Text>
          </View>

          <View style={styles.chartVisualContainer}>
            {isLoadingWeeklyProgress ? (
              <View style={{ flex: 1, justifyContent: "center", alignItems: "center", height: 100 }}>
                <ActivityIndicator size="small" color="#38bdf8" />
              </View>
            ) : (
              weeklyProgress.map((dayData, idx) => (
                <View key={idx} style={styles.chartColumn}>
                  <View style={styles.chartBarBg}>
                    {dayData.pct > 0 && (
                      <View
                        style={[
                          styles.chartBarFill,
                          {
                            height: `${dayData.pct * 100}%`,
                            backgroundColor: dayData.pct > 0.8 ? "#a855f7" : "#38bdf8",
                          },
                        ]}
                      />
                    )}
                  </View>
                  <Text style={styles.chartDayLabel}>{dayData.day}</Text>
                  {dayData.xp > 0 && <Text style={styles.chartXpText}>{dayData.xp}</Text>}
                </View>
              ))
            )}
          </View>
        </View>

        {/* Trophy Cabinet Section (3x3 grid) */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>TROPHY CABINET</Text>
          {renderTrophyCabinet()}
        </View>

        {/* Global Rankings Section */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>GLOBAL LEADERBOARD</Text>
          {renderLeaderboard()}
        </View>
      </ScrollView>

      {/* Streak Modal */}
      <Modal
        visible={isStreakModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsStreakModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsStreakModalVisible(false)} />
          <View style={styles.modalContentWrapper}>
            <LinearGradient
              colors={["#1e1b4b", "#0f172a"]}
              style={styles.modalGradientContainer}
            >
              <View style={styles.modalFlameContainer}>
                <View style={styles.modalFlameBackground} />
                <Flame size={64} color="#fbbf24" fill="#f59e0b" />
              </View>

              <Text style={styles.modalStreakTitle}>
                {streakClaimResult?.alreadyClaimed ? "STREAK ACTIVE" : "SYNC COMPLETED"}
              </Text>
              <Text style={styles.modalStreakCount}>
                {streakClaimResult?.streakCount ?? 0} Day Streak!
              </Text>

              <Text style={styles.modalStreakMessage}>
                {streakClaimResult?.alreadyClaimed
                  ? "Your daily learning sync is active for today. Return tomorrow to build your streak!"
                  : "Database sync established! Your daily learning streak has been recorded. Keep exploring!"}
              </Text>

              {!streakClaimResult?.alreadyClaimed && (
                <View style={styles.rewardsRow}>
                  <View style={styles.rewardItem}>
                    <Zap size={20} color="#a855f7" fill="#a855f7" />
                    <Text style={styles.rewardText}>+50 XP</Text>
                  </View>
                  <View style={styles.rewardItem}>
                    <Gem size={20} color="#fbbf24" fill="#fbbf24" />
                    <Text style={styles.rewardText}>+10 Gems</Text>
                  </View>
                </View>
              )}

              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setIsStreakModalVisible(false)}
              >
                <Text style={styles.modalCloseButtonText}>Acknowledged</Text>
              </TouchableOpacity>
            </LinearGradient>
          </View>
        </View>
      </Modal>

      {/* Trophy Detail Modal */}
      <Modal
        visible={!!selectedTrophy}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedTrophy(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectedTrophy(null)} />
          <View style={styles.modalContentWrapper}>
            {selectedTrophy && (() => {
              const icon = TROPHY_ICONS[selectedTrophy.iconName] || TROPHY_ICONS.medal;
              const glowColor = TROPHY_GLOWS[selectedTrophy.id] || "#fbbf24";

              return (
                <LinearGradient
                  colors={["#0f172a", "#1e293b"]}
                  style={[
                    styles.modalGradientContainer,
                    { borderColor: selectedTrophy.isUnlocked ? `${glowColor}40` : "#334155" },
                  ]}
                >
                  <View
                    style={[
                      styles.trophyDetailIconBox,
                      selectedTrophy.isUnlocked
                        ? { borderColor: `${glowColor}40`, backgroundColor: "#11182750" }
                        : { borderColor: "#334155", backgroundColor: "#1e293b" },
                      !selectedTrophy.isUnlocked && { opacity: 0.35 }
                    ]}
                  >
                    <View style={{ backgroundColor: glowColor, position: "absolute", width: 48, height: 48, borderRadius: 24, opacity: 0.25 }} />
                    <Image
                      source={icon}
                      style={{ width: 44, height: 44, zIndex: 2 }}
                      contentFit="contain"
                    />
                  </View>

                  <Text style={styles.trophyDetailTitle}>{selectedTrophy.title}</Text>
                  <Text
                    style={[
                      styles.trophyDetailStatus,
                      selectedTrophy.isUnlocked ? { color: glowColor } : { color: "#64748b" },
                    ]}
                  >
                    {selectedTrophy.isUnlocked ? "UNLOCKED" : "LOCKED"}
                  </Text>

                  <Text style={styles.trophyDetailDesc}>{selectedTrophy.description}</Text>

                  <View style={styles.trophyDetailConditionBox}>
                    <Text style={styles.trophyConditionLabel}>REQUIREMENT</Text>
                    <Text style={styles.trophyConditionValue}>
                      {selectedTrophy.conditionText}
                    </Text>
                  </View>

                  <View style={styles.rewardsRow}>
                    <View style={styles.rewardItem}>
                      <Zap size={16} color="#a855f7" fill="#a855f7" />
                      <Text style={styles.rewardText}>+{selectedTrophy.xpReward} XP</Text>
                    </View>
                    <View style={styles.rewardItem}>
                      <Gem size={16} color="#fbbf24" fill="#fbbf24" />
                      <Text style={styles.rewardText}>+{selectedTrophy.gemReward} Gems</Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.modalCloseButton}
                    onPress={() => setSelectedTrophy(null)}
                  >
                    <Text style={styles.modalCloseButtonText}>Close</Text>
                  </TouchableOpacity>
                </LinearGradient>
              );
            })()}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#0b0c15",
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: Platform.OS === "ios" ? 100 : 80,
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
    opacity: 0.12,
  },
  glowTopRight: {
    top: -width * 0.1,
    right: -width * 0.2,
    backgroundColor: "#38bdf8",
  },
  glowBottomLeft: {
    bottom: width * 0.1,
    left: -width * 0.3,
    backgroundColor: "#a855f7",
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
    fontSize: 11,
    fontWeight: "900",
    color: "#38bdf8",
    letterSpacing: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#ffffff",
    marginTop: 2,
  },
  // Daily Streak Card
  streakCheckInCard: {
    borderRadius: 24,
    overflow: "hidden",
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#33415540",
  },
  streakGradient: {
    padding: 20,
  },
  streakHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  streakHeaderInfo: {
    flex: 1,
    marginRight: 12,
  },
  streakCardLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: "#a855f7",
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  streakCardTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 4,
  },
  streakCardDesc: {
    fontSize: 11,
    color: "#94a3b8",
    lineHeight: 15,
  },
  streakFireIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  streakCountBadge: {
    position: "absolute",
    bottom: -6,
    backgroundColor: "#ef4444",
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "bold",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
    overflow: "hidden",
  },
  streakActionButton: {
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
  },
  streakActionButtonReady: {
    backgroundColor: "#7c3aed",
  },
  streakActionButtonClaimed: {
    backgroundColor: "#1f2937",
    borderWidth: 1,
    borderColor: "#374151",
  },
  streakActionButtonText: {
    color: "#ffffff",
    fontWeight: "bold",
    fontSize: 14,
  },
  streakActionButtonTextClaimed: {
    color: "#94a3b8",
    fontWeight: "bold",
    fontSize: 13,
  },
  // Metrics Grid
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  metricCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    width: (width - 52) / 2,
    gap: 10,
  },
  metricIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  metricMeta: {
    flex: 1,
  },
  metricLabelText: {
    fontSize: 8,
    fontWeight: "900",
    color: "#64748b",
    letterSpacing: 1,
    marginBottom: 2,
  },
  metricValueText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#ffffff",
  },
  // Chart Card
  chartCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
  },
  chartHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 24,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#ffffff",
  },
  chartVisualContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 140,
    paddingHorizontal: 8,
  },
  chartColumn: {
    alignItems: "center",
    width: 28,
  },
  chartBarBg: {
    height: 100,
    width: 10,
    backgroundColor: "#1e293b",
    borderRadius: 5,
    justifyContent: "flex-end",
    overflow: "hidden",
    marginBottom: 8,
  },
  chartBarFill: {
    width: "100%",
    borderRadius: 5,
    ...Platform.select({
      ios: {
        shadowColor: "#38bdf8",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 4,
      },
    }),
  },
  chartDayLabel: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#64748b",
    marginBottom: 2,
  },
  chartXpText: {
    fontSize: 8,
    fontWeight: "700",
    color: "#94a3b8",
    position: "absolute",
    top: -16,
  },
  // Section container
  sectionContainer: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "900",
    color: "#94a3b8",
    letterSpacing: 1.5,
    marginBottom: 14,
  },
  // 3x3 Trophy Cabinet Grid
  cabinetLoading: {
    padding: 40,
    alignItems: "center",
  },
  cabinetLoadingText: {
    color: "#64748b",
    marginTop: 8,
    fontSize: 12,
  },
  cabinetGrid: {
    backgroundColor: "#11182750",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 24,
    padding: 16,
    gap: 12,
  },
  cabinetRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  cabinetItem: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center",
    padding: 8,
  },
  cabinetItemLocked: {
    backgroundColor: "#0d0e15",
    borderColor: "#1e202a",
    opacity: 0.75,
  },
  lockBadgeCorner: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: "#1e293b",
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#334155",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 2,
  },
  cabinetIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
  },
  cabinetItemTitle: {
    fontSize: 10,
    fontWeight: "700",
    textAlign: "center",
    width: "100%",
  },
  unlockedDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  // Global Leaderboard
  leaderboardLoading: {
    padding: 40,
    alignItems: "center",
  },
  leaderboardLoadingText: {
    color: "#64748b",
    marginTop: 8,
    fontSize: 12,
  },
  leaderboardCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 24,
    overflow: "hidden",
  },
  leaderboardRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1e293b50",
  },
  leaderboardRowHighlight: {
    backgroundColor: "#7c3aed10",
  },
  rankCol: {
    width: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  rankText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#64748b",
  },
  avatarContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#1e293b",
    borderWidth: 1,
    borderColor: "#334155",
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 10,
  },
  avatarText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "bold",
  },
  leaderMeta: {
    flex: 1,
    justifyContent: "center",
  },
  leaderName: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#e2e8f0",
  },
  leaderNameHighlight: {
    color: "#c084fc",
  },
  leaderSubtext: {
    fontSize: 10,
    color: "#64748b",
    marginTop: 1,
  },
  xpCol: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1e1b4b",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  xpValueText: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#c084fc",
  },
  // Modal Styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: "#000000bb",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalContentWrapper: {
    width: "100%",
    borderRadius: 28,
    overflow: "hidden",
  },
  modalGradientContainer: {
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#33415560",
    borderRadius: 28,
  },
  modalFlameContainer: {
    width: 96,
    height: 96,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  modalFlameBackground: {
    position: "absolute",
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#f59e0b1c",
    borderWidth: 1,
    borderColor: "#f59e0b2a",
  },
  modalStreakTitle: {
    fontSize: 11,
    fontWeight: "900",
    color: "#a855f7",
    letterSpacing: 2,
    marginBottom: 6,
  },
  modalStreakCount: {
    fontSize: 28,
    fontWeight: "900",
    color: "#ffffff",
    marginBottom: 12,
    textAlign: "center",
  },
  modalStreakMessage: {
    fontSize: 13,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  rewardsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    marginBottom: 24,
    width: "100%",
  },
  rewardItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 6,
  },
  rewardText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#ffffff",
  },
  modalCloseButton: {
    height: 48,
    backgroundColor: "#7c3aed",
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  modalCloseButtonText: {
    color: "#ffffff",
    fontWeight: "bold",
    fontSize: 14,
  },
  // Trophy Detail Modal specific
  trophyDetailIconBox: {
    width: 80,
    height: 80,
    borderRadius: 24,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  trophyDetailTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "center",
    marginBottom: 4,
  },
  trophyDetailStatus: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginBottom: 16,
  },
  trophyDetailDesc: {
    fontSize: 13,
    color: "#e2e8f0",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  trophyDetailConditionBox: {
    width: "100%",
    backgroundColor: "#11182750",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 20,
    alignItems: "center",
  },
  trophyConditionLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: "#64748b",
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  trophyConditionValue: {
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "center",
    fontWeight: "600",
  },
  topStatsRow: {
    flexDirection: "row",
    gap: 8,
  },
  topStatBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111827",
    borderColor: "#fbbf2433",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  topStatXpBadge: {
    borderColor: "#a855f733",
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
});
