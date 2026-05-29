import React, { useEffect } from "react";
import { StyleSheet, View, Text, ActivityIndicator } from "react-native";
import { AuthView } from "@clerk/expo/native";
import { useAuth } from "@clerk/expo";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Sparkles } from "lucide-react-native";

export default function SignUpScreen() {
  const { isSignedIn, isLoaded } = useAuth({ treatPendingAsSignedOut: false });
  const router = useRouter();

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace("/");
    }
  }, [isSignedIn, isLoaded, router]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      {/* Atmospheric Background Glows */}
      <View style={[styles.glow, styles.glowTopRight]} />
      <View style={[styles.glow, styles.glowBottomLeft]} />

      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.appTitle}>
            Course<Text style={styles.titleHighlight}>IQ</Text>
          </Text>
          <View style={styles.badgeContainer}>
            <Sparkles size={12} color="#38bdf8" style={styles.badgeIcon} />
            <Text style={styles.badgeText}>REGISTRATION PORTAL</Text>
          </View>
        </View>

        {!isLoaded ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#a855f7" />
          </View>
        ) : (
          <View style={styles.authContainer}>
            <AuthView mode="signUp" />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#0b0c15", // Cyber pitch-black
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: "center",
  },
  glow: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.15,
  },
  glowTopRight: {
    top: -50,
    right: -50,
    backgroundColor: "#a855f7", // Purple glow
  },
  glowBottomLeft: {
    bottom: -50,
    left: -50,
    backgroundColor: "#38bdf8", // Cyan glow
  },
  header: {
    alignItems: "center",
    marginBottom: 20,
  },
  appTitle: {
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: 1.5,
    color: "#ffffff",
    marginBottom: 8,
  },
  titleHighlight: {
    color: "#38bdf8",
  },
  badgeContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#38bdf81a",
    borderColor: "#38bdf82b",
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  badgeIcon: {
    marginRight: 6,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 2,
    color: "#38bdf8",
  },
  loadingContainer: {
    height: 300,
    justifyContent: "center",
    alignItems: "center",
  },
  authContainer: {
    height: 420,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#111827", // Card Surface Low
    borderWidth: 1,
    borderColor: "#1e293b",
  },
});
