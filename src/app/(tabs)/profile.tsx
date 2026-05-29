import React, { useState, useEffect } from "react";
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
  TextInput,
  Pressable,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import {
  Zap,
  Gem,
  LogOut,
  Volume2,
  RefreshCw,
  ChevronRight,
  Bell,
  Smartphone,
  Edit2,
  Shield,
  Award,
  Check,
  Flame,
  Trophy,
  Crown,
  Sparkles,
} from "lucide-react-native";
import { useUser, useClerk } from "@clerk/expo";
import { useRouter } from "expo-router";
import { useDbUser } from "@/context/UserContext";
import { supabase } from "@/lib/supabase";
import RevenueCatUI, { PAYWALL_RESULT } from "react-native-purchases-ui";

const { width } = Dimensions.get("window");

const PRESET_AVATARS = [
  { id: "hacker", label: "Cyber-Hacker", color: "#a855f7", emoji: "🥷", desc: "Silent infiltrator of the digital frontier." },
  { id: "samurai", label: "Neo-Samurai", color: "#f43f5e", emoji: "⚔️", desc: "Honorable blade guarding the Binary Gates." },
  { id: "scribe", label: "AI-Scribe", color: "#38bdf8", emoji: "✍️", desc: "Recorder of algorithms and deep neural nets." },
  { id: "architect", label: "Citadel Architect", color: "#10b981", emoji: "🏰", desc: "Designer of structural firewall protocols." },
  { id: "wizard", label: "Void Wizard", color: "#ec4899", emoji: "🧙", desc: "Weaver of quantum memory matrices." },
  { id: "ranger", label: "Aether Ranger", color: "#eab308", emoji: "🏹", desc: "Explorer of untracked cloud databases." },
];

const PRESET_FACTIONS = [
  { name: "Cyber-Sect", desc: "Elite network infiltrators and decryptors.", color: "#a855f7" },
  { name: "Binary-Guild", desc: "Traditionalist coders optimizing database nodes.", color: "#38bdf8" },
  { name: "Void-Order", desc: "Mysterious scribes researching AI lore.", color: "#ec4899" },
  { name: "Aether-Alliance", desc: "Citadel builders maintaining camp security.", color: "#10b981" },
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

export default function ProfileScreen() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const {
    dbUser,
    isLoadingDbUser,
    refetchDbUser,
    notificationsEnabled,
    setNotificationsEnabled,
    updateUserProfile,
    enrolledCourses,
    trophies,
    userTrophies,
    soundEnabled,
    setSoundEnabled,
    hapticsEnabled,
    setHapticsEnabled,
    toggleUserPaidStatus,
  } = useDbUser();
  const router = useRouter();

  const xp = dbUser?.xp ?? 0;
  const gems = dbUser?.gems ?? 0;
  const currentLevel = dbUser?.citadelLevel ?? 1;

  const [isSyncing, setIsSyncing] = useState(false);

  // Editable Bio State
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [bioText, setBioText] = useState(dbUser?.bio ?? "");

  // Modal Visibility States
  const [isAvatarModalVisible, setIsAvatarModalVisible] = useState(false);
  const [isFactionModalVisible, setIsFactionModalVisible] = useState(false);
  const [isPaywallModalVisible, setIsPaywallModalVisible] = useState(false);
  const [isActivatingSubscription, setIsActivatingSubscription] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<"monthly" | "yearly" | "lifetime">("monthly");

  const handleOpenPaywall = async () => {
    const apiKey = Platform.select({
      ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY || process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
      android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY || process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
    });

    if (apiKey && RevenueCatUI) {
      try {
        console.log("[RevenueCat] Presenting RevenueCat Paywall UI...");
        const result = await RevenueCatUI.presentPaywall();
        if (result === PAYWALL_RESULT.PURCHASED || result === PAYWALL_RESULT.RESTORED) {
          if (dbUser && !dbUser.isPaid) {
            await toggleUserPaidStatus();
            Alert.alert(
              "Subscription Active! 🚀",
              "Thank you for supporting CourseIQ Premium! Your elite deck features are now unlocked."
            );
          }
        }
      } catch (err) {
        console.warn("[RevenueCat] Error opening RevenueCat paywall, falling back to mock paywall:", err);
        setIsPaywallModalVisible(true);
      }
    } else {
      console.log("[RevenueCat] API keys not set or RevenueCatUI native module not found. Opening Mock Paywall.");
      setIsPaywallModalVisible(true);
    }
  };

  const handleMockSubscribe = async () => {
    setIsActivatingSubscription(true);
    try {
      await toggleUserPaidStatus();
      setIsPaywallModalVisible(false);
      Alert.alert(
        "Subscription Active! 🚀",
        `CourseIQ Premium features (including Hard Mode campaigns and special awards) are now active under the ${selectedPackage.toUpperCase()} plan. Return to the profile or camp screen to explore!`,
        [{ text: "Awesome!" }]
      );
    } catch (e) {
      console.error("Error activating mock subscription:", e);
    } finally {
      setIsActivatingSubscription(false);
    }
  };

  // Learning Analytics & Heatmap States
  const [heatmapData, setHeatmapData] = useState<Record<string, number>>({});

  const completedCampaigns = enrolledCourses.filter((c) => c.progress >= 1.0).length;
  const solvedLessonsCount = enrolledCourses.reduce((sum, c) => sum + c.completedLessons, 0);

  useEffect(() => {
    if (dbUser) {
      setBioText(dbUser.bio);
    }
  }, [dbUser]);

  // Fetch activity heatmap
  useEffect(() => {
    async function fetchActivity() {
      if (!dbUser) return;
      try {
        const dateStrings = [];
        for (let i = 83; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          dateStrings.push(d.toLocaleDateString("sv-SE"));
        }

        const { data: actData, error: actError } = await supabase
          .from("user_daily_activity")
          .select("date, xp_earned")
          .eq("user_id", dbUser.id)
          .in("date", dateStrings);

        if (!actError && actData) {
          const mapping: Record<string, number> = {};
          actData.forEach((row) => {
            mapping[row.date] = row.xp_earned;
          });
          setHeatmapData(mapping);
        }
      } catch (err) {
        console.error("Error loading heatmap:", err);
      }
    }
    fetchActivity();
  }, [dbUser]);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await refetchDbUser();
    } catch (e) {
      console.error(e);
    } finally {
      setTimeout(() => {
        setIsSyncing(false);
      }, 800);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      router.replace("/");
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  const handleSaveBio = async () => {
    await updateUserProfile({ bio: bioText });
    setIsEditingBio(false);
  };

  const handleSelectAvatar = async (avatarId: string) => {
    await updateUserProfile({ avatarId });
    setIsAvatarModalVisible(false);
  };

  const handleSelectFaction = async (factionName: string) => {
    await updateUserProfile({ faction: factionName });
    setIsFactionModalVisible(false);
  };

  // Determine Citadel Title
  const getCitadelTitle = (level: number) => {
    if (level < 5) return "Nomad Cadet";
    if (level < 10) return "Code Apprentice";
    if (level < 15) return "Aether Knight";
    if (level < 20) return "Neural Sorcerer";
    return "Citadel Archmage";
  };

  const currentAvatar =
    PRESET_AVATARS.find((a) => a.id === (dbUser?.avatarId || "hacker")) || PRESET_AVATARS[0];

  const currentFaction =
    PRESET_FACTIONS.find((f) => f.name === (dbUser?.faction || "Independent")) || {
      name: "Independent",
      desc: "An unaligned wanderer of the web.",
      color: "#94a3b8",
    };

  // Generate 7x12 Activity Grid (Sunday - Saturday, chronologically)
  const generateHeatmapGrid = () => {
    const today = new Date();
    const currentDayOfWeek = today.getDay();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - currentDayOfWeek - 11 * 7);

    const grid: any[][] = Array(7)
      .fill(null)
      .map(() => Array(12).fill(null));

    for (let week = 0; week < 12; week++) {
      for (let day = 0; day < 7; day++) {
        const currentDate = new Date(startDate);
        currentDate.setDate(startDate.getDate() + week * 7 + day);
        const dateStr = currentDate.toLocaleDateString("sv-SE");
        const dailyXp = heatmapData[dateStr] ?? 0;
        grid[day][week] = {
          dateStr,
          xp: dailyXp,
        };
      }
    }
    return grid;
  };

  // Get Earned Featured Trophies (max 4)
  const earnedFeaturedTrophies = trophies
    .filter((t) => userTrophies.some((ut) => ut.trophyId === t.id))
    .slice(0, 4);

  if (isLoadingDbUser) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#10b981" />
          <Text style={styles.loadingText}>Syncing profile data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const heatmapGrid = generateHeatmapGrid();

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      {/* Background Glows */}
      <View style={[styles.glow, styles.glowTopRight]} pointerEvents="none" />
      <View style={[styles.glow, styles.glowBottomLeft]} pointerEvents="none" />

      {/* Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.headerLabel}>CADET PROFILE</Text>
          <Text style={styles.headerTitle}>Profile Hub</Text>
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
      >
        {/* Profile Cadet ID Card */}
        <View style={styles.profileCard}>
          <TouchableOpacity
            style={[styles.avatarOutline, { borderColor: `${currentAvatar.color}80` }]}
            activeOpacity={0.8}
            onPress={() => setIsAvatarModalVisible(true)}
          >
            <View style={[styles.avatarCircle, { backgroundColor: `${currentAvatar.color}15` }]}>
              <Text style={styles.avatarEmoji}>{currentAvatar.emoji}</Text>
              <View style={[styles.avatarGlow, { backgroundColor: currentAvatar.color }]} />
            </View>
            <View style={[styles.avatarEditBadge, { backgroundColor: currentAvatar.color }]}>
              <Edit2 size={10} color="#ffffff" />
            </View>
          </TouchableOpacity>

          <Text style={styles.profileName} numberOfLines={1}>
            {dbUser?.displayName || "Active Cadet"}
          </Text>

          <Text style={styles.profileEmail} numberOfLines={1}>
            {user?.emailAddresses[0]?.emailAddress}
          </Text>

          <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
            <View style={[styles.rankBadge, { borderColor: `${currentAvatar.color}40`, backgroundColor: `${currentAvatar.color}10` }]}>
              <Text style={[styles.rankBadgeText, { color: currentAvatar.color }]}>
                {getCitadelTitle(currentLevel).toUpperCase()}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.rankBadge, { borderColor: `${currentFaction.color}40`, backgroundColor: `${currentFaction.color}10` }]}
              onPress={() => setIsFactionModalVisible(true)}
              activeOpacity={0.8}
            >
              <Text style={[styles.rankBadgeText, { color: currentFaction.color }]}>
                {currentFaction.name.toUpperCase()}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Bio Box */}
          <View style={styles.bioContainer}>
            <View style={styles.bioHeader}>
              <Text style={styles.bioTitleLabel}>HERO LORE</Text>
              {!isEditingBio ? (
                <TouchableOpacity onPress={() => setIsEditingBio(true)}>
                  <Edit2 size={12} color="#64748b" />
                </TouchableOpacity>
              ) : (
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <TouchableOpacity onPress={() => setIsEditingBio(false)}>
                    <Text style={[styles.bioEditAction, { color: "#ef4444" }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleSaveBio}>
                    <Text style={[styles.bioEditAction, { color: "#10b981" }]}>Save</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {!isEditingBio ? (
              <Text style={styles.bioTextContent}>
                {dbUser?.bio || "Describe your cyber journey here..."}
              </Text>
            ) : (
              <TextInput
                style={styles.bioInput}
                value={bioText}
                onChangeText={setBioText}
                multiline
                maxLength={120}
                placeholder="A mysterious cadet training in the cyber frontier..."
                placeholderTextColor="#475569"
              />
            )}
          </View>
        </View>

        {/* Detailed Player Stats Inventory */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>INVENTORY WALLET</Text>
          <View style={styles.metricsGrid}>
            <View style={[styles.metricCard, { width: (width - 50) / 2 }]}>
              <View style={[styles.metricIconContainer, { backgroundColor: "#a855f715" }]}>
                <Shield size={18} color="#a855f7" />
              </View>
              <View style={styles.metricMeta}>
                <Text style={styles.metricLabelText}>CITADEL LEVEL</Text>
                <Text style={styles.metricValueText}>Level {currentLevel}</Text>
              </View>
            </View>

            <View style={[styles.metricCard, { width: (width - 50) / 2 }]}>
              <View style={[styles.metricIconContainer, { backgroundColor: "#38bdf815" }]}>
                <Zap size={18} color="#38bdf8" />
              </View>
              <View style={styles.metricMeta}>
                <Text style={styles.metricLabelText}>TOTAL XP</Text>
                <Text style={styles.metricValueText}>{xp} XP</Text>
              </View>
            </View>

            <View style={[styles.metricCard, { width: (width - 50) / 2 }]}>
              <View style={[styles.metricIconContainer, { backgroundColor: "#fbbf2415" }]}>
                <Gem size={18} color="#fbbf24" />
              </View>
              <View style={styles.metricMeta}>
                <Text style={styles.metricLabelText}>GEMS HELD</Text>
                <Text style={styles.metricValueText}>{gems} Gems</Text>
              </View>
            </View>

            <View style={[styles.metricCard, { width: (width - 50) / 2 }]}>
              <View style={[styles.metricIconContainer, { backgroundColor: "#f9731615" }]}>
                <Flame size={18} color="#f97316" />
              </View>
              <View style={styles.metricMeta}>
                <Text style={styles.metricLabelText}>LOGIN STREAK</Text>
                <Text style={styles.metricValueText}>{dbUser?.streak ?? 0} Days</Text>
              </View>
            </View>

            <View style={[styles.metricCard, { width: (width - 50) / 2 }]}>
              <View style={[styles.metricIconContainer, { backgroundColor: "#f43f5e15" }]}>
                <Trophy size={18} color="#f43f5e" />
              </View>
              <View style={styles.metricMeta}>
                <Text style={styles.metricLabelText}>ACHIEVEMENTS</Text>
                <Text style={styles.metricValueText}>{userTrophies.length} / {trophies.length || 9}</Text>
              </View>
            </View>

            <View style={[styles.metricCard, { width: (width - 50) / 2 }]}>
              <View style={[styles.metricIconContainer, { backgroundColor: "#10b98115" }]}>
                <Award size={18} color="#10b981" />
              </View>
              <View style={styles.metricMeta}>
                <Text style={styles.metricLabelText}>CADET DECK</Text>
                <Text style={styles.metricValueText}>{dbUser?.isPaid ? "Elite Deck" : "Standard"}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Learning Analytics */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>LEARNING ANALYTICS</Text>
          <View style={styles.analyticsCard}>
            <View style={styles.analyticsRow}>
              <View style={styles.analyticsItem}>
                <Text style={styles.analyticsVal}>{enrolledCourses.length}</Text>
                <Text style={styles.analyticsLabel}>Created Realms</Text>
              </View>
              <View style={styles.analyticsDivider} />
              <View style={styles.analyticsItem}>
                <Text style={styles.analyticsVal}>{completedCampaigns}</Text>
                <Text style={styles.analyticsLabel}>Completed</Text>
              </View>
              <View style={styles.analyticsDivider} />
              <View style={styles.analyticsItem}>
                <Text style={styles.analyticsVal}>{solvedLessonsCount}</Text>
                <Text style={styles.analyticsLabel}>Quizzes Solved</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Activity Heatmap */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>ACTIVITY SYSTEM METRIC</Text>
          <View style={styles.heatmapCard}>
            <View style={styles.heatmapHeaderRow}>
              <Text style={styles.heatmapSub}>12-Week Contribution Grid</Text>
              <Text style={styles.heatmapSub}>Last 84 Days</Text>
            </View>

            <View style={styles.heatmapWrapper}>
              <View style={styles.heatmapDaysCol}>
                <Text style={styles.heatmapDayLabel}>S</Text>
                <Text style={styles.heatmapDayLabel}>M</Text>
                <Text style={styles.heatmapDayLabel}>T</Text>
                <Text style={styles.heatmapDayLabel}>W</Text>
                <Text style={styles.heatmapDayLabel}>T</Text>
                <Text style={styles.heatmapDayLabel}>F</Text>
                <Text style={styles.heatmapDayLabel}>S</Text>
              </View>

              <View style={styles.heatmapGridContainer}>
                {heatmapGrid.map((row, rowIndex) => (
                  <View key={rowIndex} style={styles.heatmapRow}>
                    {row.map((cell, colIndex) => {
                      let cellColor = "#151722";
                      let borderColor = "#202336";
                      if (cell.xp > 0) {
                        if (cell.xp < 100) {
                          cellColor = "#a855f725";
                          borderColor = "#a855f750";
                        } else if (cell.xp < 300) {
                          cellColor = "#a855f760";
                          borderColor = "#a855f7a0";
                        } else {
                          cellColor = "#a855f7";
                          borderColor = "#c084fc";
                        }
                      }

                      return (
                        <View
                          key={colIndex}
                          style={[
                            styles.heatmapCell,
                            { backgroundColor: cellColor, borderColor: borderColor },
                          ]}
                        />
                      );
                    })}
                  </View>
                ))}
              </View>
            </View>
          </View>
        </View>

        {/* Trophy Showcase (Bragging Rights) */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>FEATURED ACHIEVEMENTS</Text>
          <View style={styles.showcaseCard}>
            {earnedFeaturedTrophies.length === 0 ? (
              <View style={styles.emptyShowcase}>
                <Award size={36} color="#475569" />
                <Text style={styles.emptyShowcaseText}>
                  Featured showcase empty. Slay course targets to earn trophies!
                </Text>
              </View>
            ) : (
              <View style={styles.showcaseGrid}>
                {earnedFeaturedTrophies.map((trophy) => {
                  const icon = TROPHY_ICONS[trophy.iconName] || TROPHY_ICONS.medal;
                  const glowColor = TROPHY_GLOWS[trophy.id] || "#fbbf24";

                  return (
                    <View key={trophy.id} style={styles.showcaseItem}>
                      <View style={styles.showcaseIconBox}>
                        <View
                          style={[
                            styles.showcaseGlow,
                            { backgroundColor: glowColor, position: "absolute", width: 32, height: 32, borderRadius: 16, opacity: 0.18 },
                          ]}
                        />
                        <Image source={icon} style={styles.showcaseIcon} contentFit="contain" />
                      </View>
                      <Text style={styles.showcaseTrophyName} numberOfLines={1}>
                        {trophy.title}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>

        {/* Premium Upgrade Card */}
        <View style={styles.premiumGroupContainer}>
          <Text style={styles.groupTitle}>PREMIUM UPGRADES</Text>
          <LinearGradient
            colors={dbUser?.isPaid ? ["#1e1b4b", "#0b0c15"] : ["#3b0764", "#0b0c15"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.premiumCard,
              { borderColor: dbUser?.isPaid ? "#fbbf2440" : "#a855f750" }
            ]}
          >
            <View style={styles.premiumHeaderRow}>
              <View style={[styles.premiumIconBox, { backgroundColor: dbUser?.isPaid ? "#fbbf2415" : "#a855f715" }]}>
                <Crown size={20} color={dbUser?.isPaid ? "#fbbf24" : "#c084fc"} fill={dbUser?.isPaid ? "#fbbf24" : "transparent"} />
              </View>
              <View style={styles.premiumMeta}>
                <Text style={styles.premiumTitle}>
                  {dbUser?.isPaid ? "Elite Deck Subscribed" : "Access CourseIQ Premium"}
                </Text>
                <Text style={styles.premiumSubtitle}>
                  {dbUser?.isPaid 
                    ? "Thank you for being an Elite cadet! Enjoy unlimited premium content."
                    : "Unlock 10-chapter hard campaigns, special achievements, and 2x gems!"}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.premiumActionButton,
                dbUser?.isPaid ? styles.premiumActionButtonSubscribed : styles.premiumActionButtonReady
              ]}
              onPress={handleOpenPaywall}
              activeOpacity={0.8}
            >
              {dbUser?.isPaid ? (
                <>
                  <Check size={14} color="#10b981" style={{ marginRight: 6 }} />
                  <Text style={styles.premiumActionTextSubscribed}>Manage Active Plan</Text>
                </>
              ) : (
                <>
                  <Sparkles size={14} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.premiumActionText}>Unlock Premium Access</Text>
                </>
              )}
            </TouchableOpacity>
          </LinearGradient>
        </View>

        {/* Preferences Group */}
        <View style={styles.groupContainer}>
          <Text style={styles.groupTitle}>SYSTEM PREFERENCES</Text>

          {/* Sound Toggle */}
          <TouchableOpacity
            style={styles.settingRow}
            activeOpacity={0.8}
            onPress={() => setSoundEnabled(!soundEnabled)}
          >
            <View style={styles.settingLabelContainer}>
              <Volume2 size={16} color="#94a3b8" style={styles.settingIcon} />
              <Text style={styles.settingLabelText}>Sound FX</Text>
            </View>
            <View
              style={[
                styles.customToggle,
                soundEnabled ? styles.toggleOn : styles.toggleOff,
              ]}
            >
              <View
                style={[
                  styles.toggleDot,
                  soundEnabled ? styles.toggleDotOn : styles.toggleDotOff,
                ]}
              />
            </View>
          </TouchableOpacity>

          {/* Haptics Toggle */}
          <TouchableOpacity
            style={styles.settingRow}
            activeOpacity={0.8}
            onPress={() => setHapticsEnabled(!hapticsEnabled)}
          >
            <View style={styles.settingLabelContainer}>
              <Smartphone size={16} color="#94a3b8" style={styles.settingIcon} />
              <Text style={styles.settingLabelText}>Haptic Feedback</Text>
            </View>
            <View
              style={[
                styles.customToggle,
                hapticsEnabled ? styles.toggleOn : styles.toggleOff,
              ]}
            >
              <View
                style={[
                  styles.toggleDot,
                  hapticsEnabled ? styles.toggleDotOn : styles.toggleDotOff,
                ]}
              />
            </View>
          </TouchableOpacity>

          {/* Notifications Toggle */}
          <TouchableOpacity
            style={styles.settingRow}
            activeOpacity={0.8}
            onPress={() => setNotificationsEnabled(!notificationsEnabled)}
          >
            <View style={styles.settingLabelContainer}>
              <Bell size={16} color="#94a3b8" style={styles.settingIcon} />
              <Text style={styles.settingLabelText}>Aether Notifications</Text>
            </View>
            <View
              style={[
                styles.customToggle,
                notificationsEnabled ? styles.toggleOn : styles.toggleOff,
              ]}
            >
              <View
                style={[
                  styles.toggleDot,
                  notificationsEnabled ? styles.toggleDotOn : styles.toggleDotOff,
                ]}
              />
            </View>
          </TouchableOpacity>
        </View>

        {/* Sync & Account Group */}
        <View style={styles.groupContainer}>
          <Text style={styles.groupTitle}>ACCOUNT OPERATIONS</Text>

          {/* Sync Button */}
          <TouchableOpacity
            style={styles.settingButtonRow}
            activeOpacity={0.8}
            onPress={handleSync}
            disabled={isSyncing}
          >
            <View style={styles.settingLabelContainer}>
              <RefreshCw size={16} color="#38bdf8" style={styles.settingIcon} />
              <Text style={styles.settingButtonText}>Sync Citadel Progress</Text>
            </View>
            {isSyncing ? (
              <ActivityIndicator size="small" color="#38bdf8" />
            ) : (
              <ChevronRight size={16} color="#64748b" />
            )}
          </TouchableOpacity>
        </View>

        {/* Sign Out Section */}
        <TouchableOpacity
          style={styles.signOutButton}
          activeOpacity={0.85}
          onPress={handleSignOut}
        >
          <Text style={styles.signOutButtonText}>DISCONNECT CADET</Text>
          <LogOut size={16} color="#f43f5e" style={{ marginLeft: 8 }} />
        </TouchableOpacity>
      </ScrollView>

      {/* Avatar Presets Selection Modal */}
      <Modal
        visible={isAvatarModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsAvatarModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsAvatarModalVisible(false)} />
          <View style={styles.modalContentWrapper}>
            <LinearGradient colors={["#111827", "#0b0c15"]} style={styles.modalGradientContainer}>
              <Text style={styles.modalHeaderTitle}>SELECT CYBER PRESET AVATAR</Text>
              <Text style={styles.modalHeaderSub}>Choose your dynamic character icon</Text>

              <View style={styles.avatarModalGrid}>
                {PRESET_AVATARS.map((avatar) => {
                  const isSelected = dbUser?.avatarId === avatar.id;
                  return (
                    <TouchableOpacity
                      key={avatar.id}
                      style={[
                        styles.avatarModalItem,
                        isSelected && { borderColor: avatar.color, backgroundColor: `${avatar.color}15` },
                      ]}
                      onPress={() => handleSelectAvatar(avatar.id)}
                    >
                      <Text style={styles.avatarModalEmoji}>{avatar.emoji}</Text>
                      <Text style={styles.avatarModalLabel} numberOfLines={1}>{avatar.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setIsAvatarModalVisible(false)}
              >
                <Text style={styles.modalCloseButtonText}>Close Settings</Text>
              </TouchableOpacity>
            </LinearGradient>
          </View>
        </View>
      </Modal>

      {/* Faction Presets Selection Modal */}
      <Modal
        visible={isFactionModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsFactionModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsFactionModalVisible(false)} />
          <View style={styles.modalContentWrapper}>
            <LinearGradient colors={["#111827", "#0b0c15"]} style={styles.modalGradientContainer}>
              <Text style={styles.modalHeaderTitle}>DECLARE YOUR ALIGNMENT</Text>
              <Text style={styles.modalHeaderSub}>Join a legendary coding guild</Text>

              <View style={styles.factionModalList}>
                {PRESET_FACTIONS.map((faction) => {
                  const isSelected = dbUser?.faction === faction.name;
                  return (
                    <TouchableOpacity
                      key={faction.name}
                      style={[
                        styles.factionModalItem,
                        isSelected && { borderColor: faction.color, backgroundColor: `${faction.color}10` },
                      ]}
                      onPress={() => handleSelectFaction(faction.name)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.factionModalName, { color: faction.color }]}>
                          {faction.name}
                        </Text>
                        <Text style={styles.factionModalDesc}>{faction.desc}</Text>
                      </View>
                      {isSelected && <Check size={18} color={faction.color} />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setIsFactionModalVisible(false)}
              >
                <Text style={styles.modalCloseButtonText}>Close Declarations</Text>
              </TouchableOpacity>
            </LinearGradient>
          </View>
        </View>
      </Modal>

      {/* RevenueCat Mock Fallback Paywall Modal */}
      <Modal
        visible={isPaywallModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsPaywallModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsPaywallModalVisible(false)} />
          <View style={styles.modalContentWrapper}>
            <LinearGradient
              colors={["#2e1065", "#0b0c15"]}
              style={[styles.modalGradientContainer, { borderColor: "#a855f760" }]}
            >
              <View style={styles.modalFlameContainer}>
                <View style={[styles.modalFlameBackground, { backgroundColor: "#fbbf2415", borderColor: "#fbbf2430" }]} />
                <Crown size={56} color="#fbbf24" fill="#fbbf24" />
              </View>

              <Text style={styles.modalHeaderTitle}>COURSEIQ PREMIUM</Text>
              <Text style={styles.modalHeaderSub}>Upgrade to elite learning status</Text>

              {/* Feature list */}
              <View style={styles.paywallFeatureList}>
                <View style={styles.paywallFeatureRow}>
                  <Sparkles size={16} color="#a855f7" />
                  <Text style={styles.paywallFeatureText}>Unlock Hard Mode AI Campaigns</Text>
                </View>
                <View style={styles.paywallFeatureRow}>
                  <Sparkles size={16} color="#38bdf8" />
                  <Text style={styles.paywallFeatureText}>Receive 2x Gem & XP rewards</Text>
                </View>
                <View style={styles.paywallFeatureRow}>
                  <Sparkles size={16} color="#10b981" />
                  <Text style={styles.paywallFeatureText}>Access exclusive Citadel achievements</Text>
                </View>
                <View style={styles.paywallFeatureRow}>
                  <Sparkles size={16} color="#fbbf24" />
                  <Text style={styles.paywallFeatureText}>Dedicated premium UI theme settings</Text>
                </View>
              </View>

              {/* Package Options */}
              <View style={styles.packagesContainer}>
                {/* Monthly Option */}
                <TouchableOpacity
                  style={[
                    styles.packageCard,
                    selectedPackage === "monthly" && styles.packageCardSelected
                  ]}
                  onPress={() => setSelectedPackage("monthly")}
                  activeOpacity={0.8}
                >
                  <View style={styles.packageHeader}>
                    <Text style={[styles.packageTitle, selectedPackage === "monthly" && { color: "#c084fc" }]}>Monthly Plan</Text>
                    <Text style={styles.packagePriceText}>$4.99/mo</Text>
                  </View>
                  <Text style={styles.packageDescText}>Flexible month-to-month access</Text>
                </TouchableOpacity>

                {/* Yearly Option */}
                <TouchableOpacity
                  style={[
                    styles.packageCard,
                    selectedPackage === "yearly" && styles.packageCardSelected
                  ]}
                  onPress={() => setSelectedPackage("yearly")}
                  activeOpacity={0.8}
                >
                  <View style={styles.packageBadge}>
                    <Text style={styles.packageBadgeText}>SAVE 33%</Text>
                  </View>
                  <View style={styles.packageHeader}>
                    <Text style={[styles.packageTitle, selectedPackage === "yearly" && { color: "#c084fc" }]}>Yearly Plan</Text>
                    <Text style={styles.packagePriceText}>$39.99/yr</Text>
                  </View>
                  <Text style={styles.packageDescText}>$3.33/month billed annually</Text>
                </TouchableOpacity>

                {/* Lifetime Option */}
                <TouchableOpacity
                  style={[
                    styles.packageCard,
                    selectedPackage === "lifetime" && styles.packageCardSelected
                  ]}
                  onPress={() => setSelectedPackage("lifetime")}
                  activeOpacity={0.8}
                >
                  <View style={[styles.packageBadge, { backgroundColor: "#fbbf24" }]}>
                    <Text style={[styles.packageBadgeText, { color: "#000000" }]}>BEST VALUE</Text>
                  </View>
                  <View style={styles.packageHeader}>
                    <Text style={[styles.packageTitle, selectedPackage === "lifetime" && { color: "#fbbf24" }]}>Lifetime Access</Text>
                    <Text style={styles.packagePriceText}>$79.99</Text>
                  </View>
                  <Text style={styles.packageDescText}>One-time payment for permanent access</Text>
                </TouchableOpacity>
              </View>

              <View style={{ alignItems: "center", marginBottom: 16 }}>
                <Text style={{ fontSize: 10, color: "#64748b" }}>Cancel anytime • Local Sandbox mode active</Text>
              </View>

              <TouchableOpacity
                style={[styles.modalCloseButton, { backgroundColor: "#7c3aed", borderWidth: 0 }]}
                onPress={handleMockSubscribe}
                disabled={isActivatingSubscription}
              >
                {isActivatingSubscription ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={[styles.modalCloseButtonText, { color: "#ffffff" }]}>
                    Activate Premium (Mock Store)
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalCloseButton, { marginTop: 12 }]}
                onPress={() => setIsPaywallModalVisible(false)}
              >
                <Text style={styles.modalCloseButtonText}>Close</Text>
              </TouchableOpacity>
            </LinearGradient>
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
    backgroundColor: "#a855f7",
  },
  glowBottomLeft: {
    bottom: width * 0.1,
    left: -width * 0.3,
    backgroundColor: "#38bdf8",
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
    color: "#a855f7",
    letterSpacing: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#ffffff",
    marginTop: 2,
  },
  // Profile Card
  profileCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    marginBottom: 24,
  },
  avatarOutline: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    marginBottom: 16,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    overflow: "hidden",
  },
  avatarEmoji: {
    fontSize: 34,
    zIndex: 2,
  },
  avatarGlow: {
    position: "absolute",
    width: 56,
    height: 56,
    borderRadius: 28,
    opacity: 0.15,
  },
  avatarEditBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#111827",
    zIndex: 3,
  },
  profileName: {
    fontSize: 18,
    fontWeight: "900",
    color: "#ffffff",
    marginBottom: 4,
  },
  profileEmail: {
    fontSize: 13,
    color: "#64748b",
    marginBottom: 14,
  },
  rankBadge: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  rankBadgeText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  // Bio Container
  bioContainer: {
    width: "100%",
    backgroundColor: "#0d0f17",
    borderColor: "#1a1e2d",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginTop: 4,
  },
  bioHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  bioTitleLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: "#475569",
    letterSpacing: 1.5,
  },
  bioEditAction: {
    fontSize: 11,
    fontWeight: "bold",
  },
  bioTextContent: {
    fontSize: 12,
    color: "#94a3b8",
    lineHeight: 16,
  },
  bioInput: {
    fontSize: 12,
    color: "#ffffff",
    lineHeight: 16,
    padding: 0,
    minHeight: 32,
    textAlignVertical: "top",
  },
  // Section container
  sectionContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "900",
    color: "#64748b",
    letterSpacing: 2,
    marginBottom: 12,
  },
  // Metrics Grid
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metricCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
    gap: 8,
  },
  metricIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  metricMeta: {
    flex: 1,
  },
  metricLabelText: {
    fontSize: 7,
    fontWeight: "900",
    color: "#64748b",
    letterSpacing: 0.5,
    marginBottom: 1,
  },
  metricValueText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#ffffff",
  },
  // Learning Analytics
  analyticsCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
  },
  analyticsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  analyticsItem: {
    flex: 1,
    alignItems: "center",
  },
  analyticsVal: {
    fontSize: 22,
    fontWeight: "900",
    color: "#ffffff",
    marginBottom: 4,
  },
  analyticsLabel: {
    fontSize: 10,
    color: "#64748b",
    fontWeight: "bold",
  },
  analyticsDivider: {
    width: 1,
    height: 24,
    backgroundColor: "#1e293b",
  },
  // Activity Heatmap
  heatmapCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 24,
    padding: 16,
  },
  heatmapHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  heatmapSub: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#64748b",
  },
  heatmapWrapper: {
    flexDirection: "row",
    gap: 8,
  },
  heatmapDaysCol: {
    justifyContent: "space-between",
    height: 114, // matching cells + gaps
    paddingVertical: 1,
  },
  heatmapDayLabel: {
    fontSize: 9,
    fontWeight: "bold",
    color: "#334155",
    height: 10,
    lineHeight: 10,
    textAlign: "center",
  },
  heatmapGridContainer: {
    flex: 1,
    gap: 6,
  },
  heatmapRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  heatmapCell: {
    width: 11,
    height: 11,
    borderRadius: 2.5,
    borderWidth: 1,
  },
  // Trophy Showcase Card
  showcaseCard: {
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 24,
    padding: 16,
  },
  emptyShowcase: {
    alignItems: "center",
    paddingVertical: 20,
    gap: 10,
  },
  emptyShowcaseText: {
    color: "#475569",
    fontSize: 11,
    textAlign: "center",
    lineHeight: 16,
    paddingHorizontal: 20,
    fontWeight: "bold",
  },
  showcaseGrid: {
    flexDirection: "row",
    justifyContent: "space-around",
    flexWrap: "wrap",
    gap: 12,
  },
  showcaseItem: {
    alignItems: "center",
    width: (width - 100) / 4,
  },
  showcaseIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#0d0f17",
    borderWidth: 1,
    borderColor: "#1e293b",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
    position: "relative",
  },
  showcaseGlow: {
    position: "absolute",
  },
  showcaseIcon: {
    width: 26,
    height: 26,
    zIndex: 2,
  },
  showcaseTrophyName: {
    color: "#e2e8f0",
    fontSize: 9,
    fontWeight: "bold",
    textAlign: "center",
    width: "100%",
  },
  // Settings Groups
  groupContainer: {
    marginBottom: 24,
  },
  groupTitle: {
    fontSize: 11,
    fontWeight: "900",
    color: "#64748b",
    letterSpacing: 2,
    marginBottom: 12,
  },
  settingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 16,
    height: 56,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  settingButtonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#111827",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 16,
    height: 56,
    paddingHorizontal: 16,
  },
  settingLabelContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  settingIcon: {
    marginRight: 12,
  },
  settingLabelText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#ffffff",
  },
  settingButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#38bdf8",
  },
  // Cyber Toggle Switch Custom UI
  customToggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    padding: 2,
    justifyContent: "center",
  },
  toggleOn: {
    backgroundColor: "#10b98133",
    borderColor: "#10b98188",
    borderWidth: 1,
  },
  toggleOff: {
    backgroundColor: "#1e293b",
    borderColor: "#334155",
    borderWidth: 1,
  },
  toggleDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  toggleDotOn: {
    backgroundColor: "#10b981",
    alignSelf: "flex-end",
  },
  toggleDotOff: {
    backgroundColor: "#64748b",
    alignSelf: "flex-start",
  },
  // Sign Out Button
  signOutButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    borderColor: "#f43f5e55",
    borderWidth: 1.5,
    borderRadius: 16,
    height: 56,
    backgroundColor: "transparent",
    marginTop: 8,
    ...Platform.select({
      ios: {
        shadowColor: "#f43f5e",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
    }),
  },
  signOutButtonText: {
    color: "#f43f5e",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 2,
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
  // Modals backdrop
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
    padding: 24,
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
  modalHeaderTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#ffffff",
    textAlign: "center",
    letterSpacing: 1.5,
  },
  modalHeaderSub: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    marginTop: 4,
    marginBottom: 20,
    fontWeight: "600",
  },
  modalCloseButton: {
    height: 48,
    backgroundColor: "#1e293b",
    borderColor: "#334155",
    borderWidth: 1,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
    marginTop: 8,
  },
  modalCloseButtonText: {
    color: "#94a3b8",
    fontWeight: "bold",
    fontSize: 14,
  },
  // Avatar Modal Presets
  avatarModalGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 20,
  },
  avatarModalItem: {
    width: (width - 116) / 3, // fit 3 in grid
    aspectRatio: 0.9,
    backgroundColor: "#11182750",
    borderColor: "#1e293b",
    borderWidth: 1.5,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    padding: 8,
  },
  avatarModalEmoji: {
    fontSize: 28,
    marginBottom: 4,
  },
  avatarModalLabel: {
    fontSize: 8,
    fontWeight: "bold",
    color: "#94a3b8",
    textAlign: "center",
  },
  // Faction Modal List
  factionModalList: {
    width: "100%",
    gap: 10,
    marginBottom: 20,
  },
  factionModalItem: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#11182750",
    borderColor: "#1e293b",
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  factionModalName: {
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 2,
  },
  factionModalDesc: {
    fontSize: 11,
    color: "#64748b",
  },
  premiumGroupContainer: {
    marginBottom: 20,
  },
  premiumCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    overflow: "hidden",
  },
  premiumHeaderRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
    alignItems: "center",
  },
  premiumIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  premiumMeta: {
    flex: 1,
  },
  premiumTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#ffffff",
    marginBottom: 4,
  },
  premiumSubtitle: {
    fontSize: 11,
    color: "#94a3b8",
    lineHeight: 15,
  },
  premiumActionButton: {
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
  },
  premiumActionButtonReady: {
    backgroundColor: "#7c3aed",
  },
  premiumActionButtonSubscribed: {
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "#eab30840",
  },
  premiumActionText: {
    color: "#ffffff",
    fontWeight: "bold",
    fontSize: 13,
  },
  premiumActionTextSubscribed: {
    color: "#eab308",
    fontWeight: "bold",
    fontSize: 13,
  },
  paywallFeatureList: {
    width: "100%",
    gap: 12,
    marginBottom: 24,
    backgroundColor: "#11182750",
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#1e293b",
  },
  paywallFeatureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  paywallFeatureText: {
    fontSize: 13,
    color: "#e2e8f0",
    fontWeight: "500",
    flex: 1,
  },
  packagesContainer: {
    width: "100%",
    gap: 10,
    marginBottom: 20,
  },
  packageCard: {
    backgroundColor: "#11182750",
    borderColor: "#1e293b",
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    position: "relative",
  },
  packageCardSelected: {
    borderColor: "#c084fc",
    backgroundColor: "#7c3aed10",
  },
  packageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  packageTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#ffffff",
  },
  packagePriceText: {
    fontSize: 14,
    fontWeight: "900",
    color: "#ffffff",
  },
  packageDescText: {
    fontSize: 11,
    color: "#64748b",
  },
  packageBadge: {
    position: "absolute",
    top: -8,
    right: 16,
    backgroundColor: "#7c3aed",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  packageBadgeText: {
    fontSize: 8,
    fontWeight: "900",
    color: "#ffffff",
  },
});
