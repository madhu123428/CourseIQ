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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { Sparkles, Trophy, ChevronRight, Zap, LogOut } from "lucide-react-native";
import { useAuth, useUser, useClerk } from "@clerk/expo";
import { useRouter } from "expo-router";
import { useDbUser } from "@/context/UserContext";

const { width } = Dimensions.get("window");

export default function WelcomeScreen() {
  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const { dbUser, isLoadingDbUser } = useDbUser();
  const router = useRouter();


  const handleStartCampaign = () => {
    router.replace("/(tabs)/camp");
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  const navigateToSignIn = () => {
    router.push("/sign-in");
  };

  const navigateToSignUp = () => {
    router.push("/sign-up");
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      {/* Atmospheric Background Glows */}
      <View style={[styles.glow, styles.glowTopRight]} />
      <View style={[styles.glow, styles.glowBottomLeft]} />

      {/* Top Stats Header Row (Only when signed in) */}
      {isSignedIn && (
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerLabel}>WELCOME BACK</Text>
            <Text style={styles.headerTitle}>{dbUser?.displayName || user?.firstName || "Cadet"}</Text>
          </View>
          <View style={styles.topStatsRow}>
            <View style={[styles.topStatBadge, styles.topStatXpBadge]}>
              <Image
                source={require("../../assets/images/lightning.png")}
                style={styles.topStatIcon}
                contentFit="contain"
              />
              <Text style={styles.topStatText}>{dbUser?.xp ?? 0} XP</Text>
            </View>
            <View style={styles.topStatBadge}>
              <Image
                source={require("../../assets/images/coin-stack.png")}
                style={styles.topStatIcon}
                contentFit="contain"
              />
              <Text style={styles.topStatText}>{dbUser?.gems ?? 0}</Text>
            </View>
          </View>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >

        {/* Header Section */}
        <View style={[styles.headerContainer, isSignedIn && { marginTop: 0 }]}>
          {/* Glassmorphic Badge */}
          <View style={styles.badgeContainer}>
            <Sparkles size={12} color="#38bdf8" style={styles.badgeIcon} />
            <Text style={styles.badgeText}>AI-POWERED CAMPAIGNS</Text>
          </View>

          {/* App Title */}
          <Text style={styles.titleText}>
            Course<Text style={styles.titleHighlightText}>IQ</Text>
          </Text>

          {/* Subtitle / Tagline */}
          <Text style={styles.subtitleText}>
            Level up your mind. Master any topic through AI-generated learning quests.
          </Text>
        </View>

        {/* Hero Section */}
        <View style={styles.heroContainer}>
          {/* Subtle Glow behind the Hero Asset */}
          <View style={styles.heroGlow} />
          <Image
            source={require("../../assets/images/courseiq_hero.png")}
            style={styles.heroImage}
            contentFit="contain"
            transition={500}
          />
        </View>

        {/* Feature Cards Section */}
        <View style={styles.featuresContainer}>
          {/* Card 1: Custom Campaigns */}
          <View style={styles.card}>
            <View style={[styles.cardIconContainer, { backgroundColor: "#a855f71e" }]}>
              <Zap size={20} color="#a855f7" />
            </View>
            <View style={styles.cardContent}>
              <Text style={styles.cardTitle}>Instant Campaigns</Text>
              <Text style={styles.cardDescription}>
                Enter any topic and AI generates a customized, gamified syllabus.
              </Text>
            </View>
          </View>

          {/* Card 2: HQ Evolution */}
          <View style={styles.card}>
            <View style={[styles.cardIconContainer, { backgroundColor: "#38bdf81e" }]}>
              <Trophy size={20} color="#38bdf8" />
            </View>
            <View style={styles.cardContent}>
              <Text style={styles.cardTitle}>Evolve Your Citadel</Text>
              <Text style={styles.cardDescription}>
                Earn XP and gems to build, evolve, and expand your learning HQ.
              </Text>
            </View>
          </View>
        </View>

        {/* Action Button Section */}
        <View style={styles.actionsContainer}>
          {!isLoaded || (isSignedIn && isLoadingDbUser) ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#10b981" />
            </View>
          ) : isSignedIn ? (
            <>
              {/* Player Card */}
              <View style={styles.playerCard}>
                <View style={styles.playerAvatarContainer}>
                  {user?.imageUrl ? (
                    <Image source={{ uri: user.imageUrl }} style={styles.playerAvatar} />
                  ) : (
                    <View style={styles.playerAvatarPlaceholder}>
                      <Text style={styles.playerAvatarPlaceholderText}>
                        {(dbUser?.displayName || user?.fullName || user?.username || "CD").substring(0, 2).toUpperCase()}
                      </Text>
                    </View>
                  )}
                </View>
                <View style={styles.playerInfo}>
                  <View style={styles.playerHeaderRow}>
                    <Text style={styles.playerBadge}>ACTIVE CADET</Text>
                    <Text style={styles.playerXP}>Citadel Lvl {dbUser?.citadelLevel ?? 1}</Text>
                  </View>
                  <Text style={styles.playerName} numberOfLines={1}>
                    {dbUser?.displayName || user?.fullName || user?.username || "Active Cadet"}
                  </Text>
                  <View style={styles.statsRow}>
                    <Text style={styles.statText}>✨ {dbUser?.xp ?? 0} XP</Text>
                    <Text style={styles.statText}>🪙 {dbUser?.gems ?? 0} Coins</Text>
                  </View>
                </View>
              </View>

              {/* Primary CTA */}
              <TouchableOpacity
                style={styles.primaryButton}
                activeOpacity={0.85}
                onPress={handleStartCampaign}
              >
                <Text style={styles.primaryButtonText}>ENTER THE ARENA</Text>
                <ChevronRight size={18} color="#ffffff" style={styles.buttonIcon} />
              </TouchableOpacity>

              {/* Sign Out CTA */}
              <TouchableOpacity
                style={styles.secondaryButton}
                activeOpacity={0.85}
                onPress={handleSignOut}
              >
                <Text style={styles.signOutButtonText}>SIGN OUT</Text>
                <LogOut size={16} color="#64748b" style={styles.buttonIconRight} />
              </TouchableOpacity>
            </>
          ) : (
            <>
              {/* Auth Actions */}
              <TouchableOpacity
                style={styles.primaryButton}
                activeOpacity={0.85}
                onPress={navigateToSignIn}
              >
                <Text style={styles.primaryButtonText}>SIGN IN TO QUEST</Text>
                <ChevronRight size={18} color="#ffffff" style={styles.buttonIcon} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.secondaryButton, styles.signUpButtonOutline]}
                activeOpacity={0.85}
                onPress={navigateToSignUp}
              >
                <Text style={styles.signUpButtonText}>CREATE CADET ACCOUNT</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#0b0c15", // Cyber pitch-black background
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 32,
    justifyContent: "space-between",
  },
  // Atmospheric Glows
  glow: {
    position: "absolute",
    width: width * 0.8,
    height: width * 0.8,
    borderRadius: (width * 0.8) / 2,
    opacity: 0.15,
  },
  glowTopRight: {
    top: -width * 0.2,
    right: -width * 0.2,
    backgroundColor: "#a855f7", // Primary Purple glow
  },
  glowBottomLeft: {
    bottom: -width * 0.2,
    left: -width * 0.2,
    backgroundColor: "#38bdf8", // Skill Cyan glow
  },
  // Header
  headerContainer: {
    alignItems: "center",
    marginTop: 10,
    marginBottom: 20,
  },
  badgeContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#38bdf81a", // Glassmorphism accent color at 10-15% opacity
    borderColor: "#38bdf82b",
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#38bdf8",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
      },
    }),
  },
  badgeIcon: {
    marginRight: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 2,
    color: "#38bdf8", // Skill Cyan
  },
  titleText: {
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: 1.5,
    color: "#ffffff", // Text Primary
    textAlign: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#ffffff",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
      },
    }),
  },
  titleHighlightText: {
    color: "#38bdf8", // Glowing Skill Cyan
    textShadowColor: "#38bdf855",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 15,
  },
  subtitleText: {
    fontSize: 15,
    color: "#94a3b8", // Text Secondary
    fontWeight: "400",
    textAlign: "center",
    marginTop: 12,
    lineHeight: 22,
    paddingHorizontal: 16,
  },
  // Hero Image
  heroContainer: {
    alignItems: "center",
    justifyContent: "center",
    height: width * 0.72,
    marginVertical: 10,
  },
  heroGlow: {
    position: "absolute",
    width: width * 0.5,
    height: width * 0.5,
    borderRadius: (width * 0.5) / 2,
    backgroundColor: "#a855f7",
    opacity: 0.12,
  },
  heroImage: {
    width: width * 0.7,
    height: width * 0.7,
    zIndex: 1,
  },
  // Features Cards
  featuresContainer: {
    width: "100%",
    gap: 12,
    marginBottom: 24,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111827", // Card / Surface Low
    borderWidth: 1,
    borderColor: "#1e293b", // Element / Rim
    borderRadius: 20,
    padding: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#a855f7",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
    }),
  },
  cardIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#f8fafc", // Text Body
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 13,
    color: "#94a3b8", // Text Secondary
    lineHeight: 18,
  },
  // Action Buttons
  actionsContainer: {
    width: "100%",
    gap: 12,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#a855f7", // Primary Purple
    height: 56,
    borderRadius: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#a855f7",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  buttonIcon: {
    marginLeft: 6,
  },
  primaryButtonText: {
    color: "#ffffff", // Text Primary
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  secondaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#1e293b", // Element / Rim
    backgroundColor: "transparent",
  },
  secondaryButtonText: {
    color: "#94a3b8", // Text Secondary
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 1,
  },
  // Player Card Styles
  playerCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111827", // Card / Surface Low
    borderWidth: 1,
    borderColor: "#1e293b", // Element / Rim
    borderRadius: 20,
    padding: 16,
    marginBottom: 8,
    gap: 14,
  },
  playerAvatarContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "#334155", // Subtle slate ring
    justifyContent: "center",
    alignItems: "center",
  },
  playerAvatar: {
    width: "100%",
    height: "100%",
  },
  playerAvatarPlaceholder: {
    width: "100%",
    height: "100%",
    backgroundColor: "#1e293b",
    justifyContent: "center",
    alignItems: "center",
  },
  playerAvatarPlaceholderText: {
    color: "#94a3b8", // Slate text
    fontWeight: "bold",
    fontSize: 14,
  },
  playerInfo: {
    flex: 1,
    justifyContent: "center",
    gap: 4,
  },
  playerHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  playerBadge: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.5,
    color: "#10b981", // Success Emerald
  },
  playerXP: {
    fontSize: 10,
    fontWeight: "700",
    color: "#fbbf24", // Alert Amber
  },
  playerName: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#ffffff",
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  statText: {
    fontSize: 11,
    color: "#94a3b8", // Text Secondary
    fontWeight: "600",
  },
  loadingContainer: {
    height: 124,
    justifyContent: "center",
    alignItems: "center",
  },
  signOutButtonText: {
    color: "#64748b", // Text Muted
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 1,
  },
  buttonIconRight: {
    marginLeft: 8,
  },
  signUpButtonOutline: {
    borderColor: "#38bdf844",
  },
  signUpButtonText: {
    color: "#38bdf8", // Skill Cyan for registration callout
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 1,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: "#0b0c15",
  },
  headerLabel: {
    fontSize: 11,
    fontWeight: "900",
    color: "#a855f7", // Purple accent
    letterSpacing: 2,
  },
  headerTitle: {
    fontSize: 24,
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
});
