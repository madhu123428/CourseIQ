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
  TextInput,
  Modal,
  Animated,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import {
  Sparkles,
  Zap,
  Gem,
  Play,
  ChevronRight,
  Compass,
  Lock,
} from "lucide-react-native";
import { useDbUser } from "@/context/UserContext";
import { useRouter } from "expo-router";

const { width } = Dimensions.get("window");

const GeneratingPlaceholderCard = ({ item }: { item: any }) => {
  const pulseAnim = React.useRef(new Animated.Value(0.6)).current;

  React.useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.0,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.6,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [pulseAnim]);

  const difficultyColors = {
    easy: "#10b981",
    medium: "#fbbf24",
    hard: "#f43f5e",
  };
  const diffColor = difficultyColors[item.difficulty as "easy" | "medium" | "hard"] || "#10b981";

  return (
    <Animated.View
      style={[
        styles.campaignCard,
        {
          borderColor: `${diffColor}55`,
          borderWidth: 1.5,
          opacity: pulseAnim,
          borderStyle: "dashed",
        },
      ]}
    >
      <View style={styles.campaignHeader}>
        <View style={styles.campaignMeta}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={styles.campaignTitleText}>{item.topic} Campaign</Text>
            <View style={[styles.activePill, { backgroundColor: `${diffColor}1f`, borderColor: `${diffColor}3f` }]}>
              <Text style={[styles.activePillText, { color: diffColor }]}>FORGING...</Text>
            </View>
          </View>
          <Text style={styles.lessonsCountText}>
            Syllabus forge progress: {item.percent}%
          </Text>
        </View>
        <ActivityIndicator size="small" color={diffColor} />
      </View>

      {/* Progress Bar */}
      <View style={styles.progressBarBg}>
        <View
          style={[
            styles.progressBarFill,
            { width: `${item.percent}%`, backgroundColor: diffColor },
          ]}
        />
      </View>

      {/* Next Lesson Box */}
      <View style={styles.nextLessonBox}>
        <Sparkles size={12} color="#fbbf24" style={{ marginRight: 6 }} />
        <View style={{ flex: 1 }}>
          <Text style={styles.nextLessonLabel}>AI SCRIBE STATUS</Text>
          <Text style={styles.nextLessonTitle} numberOfLines={1}>
            {item.step}
          </Text>
        </View>
      </View>

      {/* Rewards footer */}
      <View style={styles.rewardsFooter}>
        <View style={styles.rewardsLabelContainer}>
          <Text style={styles.rewardsLabel}>COMPLETION BOUNTY:</Text>
        </View>
        <Text style={{ fontSize: 10, fontWeight: "900", color: "#64748b" }}>CALCULATING...</Text>
      </View>
    </Animated.View>
  );
};

export default function QuestsScreen() {
  const {
    dbUser,
    isLoadingDbUser,
    enrolledCourses,
    generateCourse,
    generatingCourses,
    setActiveCourse,
    toggleUserPaidStatus,
    trophies,
    userTrophies,
    refetchCourses,
    refetchTrophies,
    refetchDbUser
  } = useDbUser();
  const router = useRouter();
  const xp = dbUser?.xp ?? 0;
  const gems = dbUser?.gems ?? 0;
  
  // Modal & Generation State
  const [isModalVisible, setIsModalVisible] = React.useState(false);
  const [topic, setTopic] = React.useState("");
  const [difficulty, setDifficulty] = React.useState<"easy" | "medium" | "hard">("easy");
  const [isPaidLockModalVisible, setIsPaidLockModalVisible] = React.useState(false);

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
      console.error("Error refreshing quests content:", err);
    } finally {
      setRefreshing(false);
    }
  }, [refetchCourses, refetchTrophies, refetchDbUser]);

  const handleForgeSubmit = async () => {
    if (!topic.trim()) return;
    
    setIsModalVisible(false);
    generateCourse(topic, difficulty);
    setTopic("");
    router.replace("/(tabs)/camp");
  };

  if (isLoadingDbUser) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#10b981" />
          <Text style={styles.loadingText}>Syncing quest logs...</Text>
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
          <Text style={styles.headerLabel}>CAMPAIGN BOARD</Text>
          <Text style={styles.headerTitle}>Learning Quests</Text>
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
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#10b981" colors={["#10b981"]} />
        }
      >

        {/* Generate Quest Card */}
        <View style={styles.generatorCard}>
          <View style={styles.generatorGlow} />
          
          <View style={styles.badgeContainer}>
            <Sparkles size={11} color="#10b981" style={styles.badgeIcon} />
            <Text style={styles.badgeText}>AI SYLLABUS SCRIBE</Text>
          </View>
          
          <Text style={styles.generatorTitle}>Forge a New Campaign</Text>
          <Text style={styles.generatorSubtitle}>
            Input any topic and let the AI Scribe build your customized quests, complete with chapter breakdowns and immediate subtopic quizzes.
          </Text>

          <TouchableOpacity
            style={styles.forgeCampaignButton}
            activeOpacity={0.8}
            onPress={() => setIsModalVisible(true)}
          >
            <Sparkles size={16} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.forgeCampaignButtonText}>Forge Campaign with AI Scribe</Text>
          </TouchableOpacity>
        </View>

        {/* Active Quests Section */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>ONGOING CAMPAIGNS</Text>

          {enrolledCourses.length > 0 || generatingCourses.length > 0 ? (
            <>
              {generatingCourses.map((item) => (
                <GeneratingPlaceholderCard key={item.id} item={item} />
              ))}
              {enrolledCourses.map((campaign) => (
                <TouchableOpacity
                  key={campaign.id}
                  style={[
                    styles.campaignCard,
                    { borderColor: `${campaign.accentColor}2b` },
                    campaign.isActive && { borderWidth: 1.5, borderColor: campaign.accentColor },
                  ]}
                  activeOpacity={0.8}
                  onPress={async () => {
                    await setActiveCourse(campaign.courseId);
                    router.replace("/(tabs)/camp?openPlayer=true");
                  }}
                >
                  <View style={styles.campaignHeader}>
                    <View style={styles.campaignMeta}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Text style={styles.campaignTitleText}>{campaign.title}</Text>
                        {campaign.isActive && (
                          <View style={[styles.activePill, { backgroundColor: `${campaign.accentColor}1f`, borderColor: `${campaign.accentColor}3f` }]}>
                            <Text style={[styles.activePillText, { color: campaign.accentColor }]}>ACTIVE</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.lessonsCountText}>
                        {campaign.completedLessons} of {campaign.lessonsCount} milestones reached
                      </Text>
                    </View>

                    {/* Progress Circle Mock / Badge */}
                    <View style={[styles.progressBadge, { backgroundColor: `${campaign.accentColor}15` }]}>
                      <Text style={[styles.progressBadgeText, { color: campaign.accentColor }]}>
                        {Math.round(campaign.progress * 100)}%
                      </Text>
                    </View>
                  </View>

                  {/* Progress Bar */}
                  <View style={styles.progressBarBg}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { width: `${campaign.progress * 100}%`, backgroundColor: campaign.accentColor },
                      ]}
                    />
                  </View>

                  {/* Next Lesson Box */}
                  <View style={styles.nextLessonBox}>
                    <Play size={12} color="#f8fafc" fill="#f8fafc" style={{ marginRight: 6 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.nextLessonLabel}>NEXT LESSON</Text>
                      <Text style={styles.nextLessonTitle} numberOfLines={1}>
                        {campaign.nextLesson}
                      </Text>
                    </View>
                    <ChevronRight size={14} color="#94a3b8" />
                  </View>

                  {/* Rewards footer */}
                  <View style={styles.rewardsFooter}>
                    <View style={styles.rewardsLabelContainer}>
                      <Text style={styles.rewardsLabel}>COMPLETION BOUNTY:</Text>
                    </View>
                    <View style={styles.rewardsList}>
                      <View style={styles.rewardPill}>
                        <Zap size={10} color="#a855f7" style={{ marginRight: 2 }} />
                        <Text style={styles.rewardPillText}>{campaign.xpReward} XP</Text>
                      </View>
                      <View style={styles.rewardPill}>
                        <Gem size={10} color="#fbbf24" style={{ marginRight: 2 }} />
                        <Text style={styles.rewardPillText}>{campaign.gemReward} Gems</Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </>
          ) : (
            <View style={styles.emptyCampaignsCard}>
              <View style={styles.emptyCampaignsGlow} />
              <View style={styles.emptyIconContainer}>
                <Compass size={28} color="#10b981" />
              </View>
              <Text style={styles.emptyCampaignsTitle}>No Ongoing Campaigns</Text>
              <Text style={styles.emptyCampaignsSubtitle}>
                You are not currently enrolled in any learning quests. Use the AI Scribe above to forge a custom campaign or explore prebuilt realms.
              </Text>
              <TouchableOpacity
                style={styles.emptyExploreButton}
                activeOpacity={0.8}
                onPress={() => router.replace("/(tabs)/camp")}
              >
                <Compass size={14} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.emptyExploreButtonText}>Go to Arena</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Hidden Gems Section */}
        <View style={[styles.sectionContainer, { marginTop: 8 }]}>
          <View style={styles.gemsHeaderRow}>
            <Text style={styles.gemsSectionTitle}>HIDDEN GEMS</Text>
            <Sparkles size={14} color="#fbbf24" fill="#fbbf24" style={styles.gemsHeaderIcon} />
          </View>

          <View style={styles.gemsContainer}>
            {trophies && trophies.map((trophy) => {
              const isUnlocked = userTrophies && userTrophies.some((ut) => ut.trophyId === trophy.id);
              const rewardParts = [];
              if (trophy.xpReward > 0) rewardParts.push(`${trophy.xpReward} XP`);
              if (trophy.gemReward > 0) rewardParts.push(`${trophy.gemReward} Gems`);
              const rewardText = rewardParts.join(" & ") || "0 XP";

              if (isUnlocked) {
                return (
                  <View key={trophy.id} style={styles.gemCard}>
                    <View style={styles.gemIconContainer}>
                      <View style={styles.gemIconGlow} />
                      <Gem size={20} color="#fbbf24" fill="#fbbf24" />
                    </View>
                    <View style={styles.gemInfo}>
                      <Text style={styles.gemTitle}>{trophy.title}</Text>
                      <Text style={styles.gemDescription}>
                        {trophy.description}
                      </Text>
                    </View>
                    <View style={styles.gemRewardBadge}>
                      <Sparkles size={10} color="#fbbf24" fill="#fbbf24" style={{ marginRight: 3 }} />
                      <Text style={styles.gemRewardText}>{rewardText}</Text>
                    </View>
                  </View>
                );
              } else {
                return (
                  <View key={trophy.id} style={[styles.gemCard, styles.gemCardLocked]}>
                    <View style={styles.lockedRibbon}>
                      <Text style={styles.lockedRibbonText}>LOCKED</Text>
                    </View>
                    <View style={styles.gemIconContainerLocked}>
                      <Lock size={18} color="#64748b" />
                    </View>
                    <View style={styles.gemInfo}>
                      <Text style={styles.gemTitleLocked}>SECRET TASK</Text>
                      <Text style={styles.gemDescriptionLocked}>
                        Complete more courses to reveal this hidden gem.
                      </Text>
                    </View>
                    <View style={styles.gemRewardBadgeLocked}>
                      <Sparkles size={10} color="#94a3b8" fill="#94a3b8" style={{ marginRight: 3 }} />
                      <Text style={styles.gemRewardTextLocked}>{rewardText}</Text>
                    </View>
                  </View>
                );
              }
            })}
          </View>
        </View>
      </ScrollView>

      {/* 1. Forge Campaign Modal */}
      <Modal
        visible={isModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Forge New Campaign</Text>
            <Text style={styles.modalSubtitle}>Configure your learning path with the AI Scribe</Text>

            {/* Topic Input */}
            <Text style={styles.inputLabel}>CAMPAIGN TOPIC</Text>
            <TextInput
              style={styles.modalTextInput}
              placeholder="e.g. Quantum Computing, French Cooking"
              placeholderTextColor="#64748b"
              value={topic}
              onChangeText={setTopic}
            />

            {/* Difficulty Selector */}
            <Text style={styles.inputLabel}>DIFFICULTY LEVEL</Text>
            <View style={styles.difficultyContainer}>
              <TouchableOpacity
                style={[
                  styles.difficultyBtn,
                  difficulty === "easy" && styles.difficultyBtnActiveEasy
                ]}
                onPress={() => setDifficulty("easy")}
              >
                <Text style={[styles.difficultyBtnText, difficulty === "easy" && styles.difficultyBtnTextActive]}>Easy</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.difficultyBtn,
                  difficulty === "medium" && styles.difficultyBtnActiveMedium
                ]}
                onPress={() => setDifficulty("medium")}
              >
                <Text style={[styles.difficultyBtnText, difficulty === "medium" && styles.difficultyBtnTextActive]}>Medium</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.difficultyBtn,
                  difficulty === "hard" && styles.difficultyBtnActiveHard,
                  !dbUser?.isPaid && styles.difficultyBtnLocked
                ]}
                onPress={() => {
                  if (!dbUser?.isPaid) {
                    setIsPaidLockModalVisible(true);
                  } else {
                    setDifficulty("hard");
                  }
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={[styles.difficultyBtnText, difficulty === "hard" && styles.difficultyBtnTextActive, !dbUser?.isPaid && { color: "#64748b" }]}>Hard</Text>
                  {!dbUser?.isPaid && <Lock size={12} color="#64748b" />}
                </View>
              </TouchableOpacity>
            </View>

            {/* Actions */}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setIsModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.submitBtn,
                  !topic.trim() && styles.submitBtnDisabled
                ]}
                disabled={!topic.trim()}
                onPress={handleForgeSubmit}
              >
                <Text style={styles.submitBtnText}>Forge Syllabus</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 2. Premium Paid Upgrade Modal */}
      <Modal
        visible={isPaidLockModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsPaidLockModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.upgradeModalContent}>
            <View style={styles.upgradeIconContainer}>
              <Sparkles size={36} color="#fbbf24" fill="#fbbf2415" />
            </View>
            <Text style={styles.upgradeTitle}>Unlock Premium Hard Mode</Text>
            <Text style={styles.upgradeDescription}>
              Unlock Hard difficulty campaigns! Gain access to 10 massive chapters, 50 detailed subtopics, and complex quizzes designed for elite Cadets.
            </Text>

            <TouchableOpacity
              style={styles.upgradeBtn}
              activeOpacity={0.8}
              onPress={async () => {
                await toggleUserPaidStatus();
                setIsPaidLockModalVisible(false);
                setDifficulty("hard");
              }}
            >
              <Text style={styles.upgradeBtnText}>Upgrade Now (Unlock for Free)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.upgradeCancelBtn}
              onPress={() => setIsPaidLockModalVisible(false)}
            >
              <Text style={styles.upgradeCancelBtnText}>Maybe Later</Text>
            </TouchableOpacity>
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
    backgroundColor: "#10b981", // Emerald glow for AI quests
  },
  glowBottomLeft: {
    bottom: width * 0.1,
    left: -width * 0.3,
    backgroundColor: "#a855f7", // Purple glow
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
    color: "#10b981", // Emerald
    letterSpacing: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#ffffff",
    marginTop: 2,
  },
  activeIndicatorBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#10b98115",
    borderColor: "#10b9813b",
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 6,
  },
  activeIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10b981",
  },
  activeIndicatorText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#10b981",
    letterSpacing: 0.5,
  },
  // Generator Card
  generatorCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
    position: "relative",
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "#10b981",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.1,
        shadowRadius: 16,
      },
    }),
  },
  generatorGlow: {
    position: "absolute",
    top: -40,
    right: -40,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#10b981",
    opacity: 0.08,
  },
  badgeContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#10b98115",
    borderColor: "#10b9812b",
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
    alignSelf: "flex-start",
  },
  badgeIcon: {
    marginRight: 4,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.5,
    color: "#10b981",
  },
  generatorTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#ffffff",
    marginBottom: 6,
  },
  generatorSubtitle: {
    fontSize: 13,
    color: "#94a3b8",
    lineHeight: 18,
    marginBottom: 16,
  },
  inputContainer: {
    flexDirection: "row",
    gap: 10,
  },
  textInput: {
    flex: 1,
    backgroundColor: "#0b0c15",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 16,
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },
  generateButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#10b981",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
    }),
  },
  // Quests Section
  sectionContainer: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: "#94a3b8",
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  campaignCard: {
    backgroundColor: "#111827",
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    gap: 14,
  },
  campaignHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  campaignMeta: {
    flex: 1,
    gap: 4,
  },
  campaignTitleText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#ffffff",
  },
  lessonsCountText: {
    fontSize: 12,
    color: "#94a3b8",
  },
  progressBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  progressBadgeText: {
    fontSize: 11,
    fontWeight: "900",
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: "#1e293b",
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 3,
  },
  nextLessonBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0f172a",
    borderWidth: 1,
    borderColor: "#1e293b",
    borderRadius: 12,
    padding: 10,
  },
  nextLessonLabel: {
    fontSize: 8,
    fontWeight: "900",
    color: "#38bdf8",
    letterSpacing: 1.5,
    marginBottom: 2,
  },
  nextLessonTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#f8fafc",
  },
  rewardsFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#1e293b",
    paddingTop: 12,
    marginTop: 2,
  },
  rewardsLabelContainer: {
    flex: 1,
  },
  rewardsLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: "#64748b",
    letterSpacing: 1,
  },
  rewardsList: {
    flexDirection: "row",
    gap: 6,
  },
  rewardPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1e293b",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  rewardPillText: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#ffffff",
  },
  topStatsRow: {
    flexDirection: "row",
    gap: 8,
  },
  topStatBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111827",
    borderColor: "#fbbf2433", // Alert Amber
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  topStatXpBadge: {
    borderColor: "#a855f733", // Primary Purple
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
  activePill: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  activePillText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  emptyCampaignsCard: {
    backgroundColor: "#111827b3",
    borderColor: "#1e293b",
    borderWidth: 1.5,
    borderRadius: 24,
    overflow: "hidden",
    position: "relative",
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  emptyCampaignsGlow: {
    position: "absolute",
    top: -50,
    right: -50,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#10b981",
    opacity: 0.08,
  },
  emptyIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#10b9811a",
    borderColor: "#10b98133",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyCampaignsTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#ffffff",
    marginBottom: 8,
    textAlign: "center",
  },
  emptyCampaignsSubtitle: {
    fontSize: 13,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 20,
    paddingHorizontal: 12,
  },
  emptyExploreButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1e293b",
    borderColor: "#334155",
    borderWidth: 1,
    borderRadius: 14,
    height: 48,
    width: "100%",
  },
  emptyExploreButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "bold",
  },
  // Forge Campaign Card Button
  forgeCampaignButton: {
    backgroundColor: "#10b981",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    height: 48,
    width: "100%",
    marginTop: 8,
    ...Platform.select({
      ios: {
        shadowColor: "#10b981",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
    }),
  },
  forgeCampaignButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "bold",
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(11, 12, 21, 0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1.5,
    borderRadius: 24,
    width: "100%",
    maxWidth: 400,
    padding: 24,
    gap: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#ffffff",
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "center",
    marginTop: -8,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: "#10b981",
    letterSpacing: 1.5,
    marginBottom: -8,
  },
  modalTextInput: {
    backgroundColor: "#0b0c15",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 16,
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },
  difficultyContainer: {
    flexDirection: "row",
    gap: 8,
  },
  difficultyBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: "#0b0c15",
    borderColor: "#1e293b",
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  difficultyBtnLocked: {
    opacity: 0.65,
    backgroundColor: "#111827",
  },
  difficultyBtnActiveEasy: {
    borderColor: "#10b981",
    backgroundColor: "#10b9811c",
  },
  difficultyBtnActiveMedium: {
    borderColor: "#fbbf24",
    backgroundColor: "#fbbf241c",
  },
  difficultyBtnActiveHard: {
    borderColor: "#f43f5e",
    backgroundColor: "#f43f5e1c",
  },
  difficultyBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#94a3b8",
  },
  difficultyBtnTextActive: {
    color: "#ffffff",
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderColor: "#1e293b",
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  cancelBtnText: {
    color: "#94a3b8",
    fontSize: 13,
    fontWeight: "bold",
  },
  submitBtn: {
    flex: 2,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#10b981",
    justifyContent: "center",
    alignItems: "center",
  },
  submitBtnDisabled: {
    backgroundColor: "#1e293b",
  },
  submitBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "bold",
  },
  // Upgrade Modal Styles
  upgradeModalContent: {
    backgroundColor: "#111827",
    borderColor: "#fbbf2433",
    borderWidth: 1.5,
    borderRadius: 24,
    width: "100%",
    maxWidth: 360,
    padding: 24,
    alignItems: "center",
    gap: 16,
  },
  upgradeIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#fbbf2414",
    borderColor: "#fbbf242b",
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  upgradeTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#ffffff",
    textAlign: "center",
  },
  upgradeDescription: {
    fontSize: 13,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 18,
  },
  upgradeBtn: {
    width: "100%",
    height: 48,
    borderRadius: 14,
    backgroundColor: "#fbbf24",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  upgradeBtnText: {
    color: "#0b0c15",
    fontSize: 14,
    fontWeight: "900",
  },
  upgradeCancelBtn: {
    paddingVertical: 8,
  },
  upgradeCancelBtnText: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: "bold",
  },
  // Loading Overlay Styles
  loadingOverlay: {
    flex: 1,
    backgroundColor: "rgba(11, 12, 21, 0.95)",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingOverlayContent: {
    alignItems: "center",
    gap: 16,
  },
  loadingOverlayTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#ffffff",
    letterSpacing: 0.5,
  },
  loadingOverlayStep: {
    fontSize: 14,
    color: "#10b981",
    fontWeight: "600",
  },
  gemsHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 6,
  },
  gemsSectionTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: "#fbbf24",
    letterSpacing: 1.5,
  },
  gemsHeaderIcon: {
    marginLeft: 2,
  },
  gemsContainer: {
    gap: 12,
  },
  gemCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
    overflow: "hidden",
    gap: 14,
  },
  gemCardLocked: {
    backgroundColor: "#11182780",
    opacity: 0.7,
  },
  gemIconContainer: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#082f49",
    borderColor: "#0284c733",
    borderWidth: 1.5,
    position: "relative",
  },
  gemIconContainerLocked: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#1e293b",
    borderColor: "#334155",
    borderWidth: 1.5,
  },
  gemIconGlow: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#38bdf8",
    opacity: 0.15,
  },
  gemInfo: {
    flex: 1,
    gap: 3,
  },
  gemTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#ffffff",
  },
  gemTitleLocked: {
    fontSize: 15,
    fontWeight: "800",
    color: "#64748b",
  },
  gemDescription: {
    fontSize: 12,
    color: "#94a3b8",
    lineHeight: 16,
  },
  gemDescriptionLocked: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 16,
  },
  gemRewardBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fbbf2414",
    borderColor: "#fbbf2433",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  gemRewardBadgeLocked: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1e293b",
    borderColor: "#334155",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  gemRewardText: {
    fontSize: 11,
    fontWeight: "900",
    color: "#fbbf24",
  },
  gemRewardTextLocked: {
    fontSize: 11,
    fontWeight: "900",
    color: "#64748b",
  },
  lockedRibbon: {
    position: "absolute",
    top: 10,
    right: -20,
    backgroundColor: "#334155",
    paddingVertical: 2,
    paddingHorizontal: 20,
    transform: [{ rotate: "45deg" }],
    width: 75,
    alignItems: "center",
    justifyContent: "center",
  },
  lockedRibbonText: {
    fontSize: 6,
    fontWeight: "900",
    color: "#94a3b8",
    letterSpacing: 0.5,
  },
});
