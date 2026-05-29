import React from "react";
import { Tabs } from "expo-router";
import { Tent, Compass, BarChart2, User } from "lucide-react-native";
import { Platform } from "react-native";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#a855f7", // Primary Purple
        tabBarInactiveTintColor: "#64748b", // Text Muted
        tabBarActiveBackgroundColor: "#a855f712", // Ambient purple background pill
        tabBarItemStyle: {
          borderRadius: 16,
          marginVertical: 6,
          marginHorizontal: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "900",
          letterSpacing: 0.5,
          marginBottom: 4,
        },
        tabBarStyle: {
          position: "absolute",
          bottom: Platform.OS === "ios" ? 32 : 20,
          left: 16,
          right: 16,
          backgroundColor: "#111827", // Premium surface dark
          borderColor: "#1e293b", // Slate rim
          borderWidth: 1.5,
          borderRadius: 24,
          height: 72,
          paddingBottom: 0,
          elevation: 12,
          shadowColor: "#a855f7", // Purple glow shadow
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.2,
          shadowRadius: 12,
        },
      }}
    >
      <Tabs.Screen
        name="camp"
        options={{
          title: "CAMP",
          tabBarIcon: ({ color, size, focused }) => (
            <Tent size={focused ? 24 : 22} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="quests"
        options={{
          title: "QUESTS",
          tabBarIcon: ({ color, size, focused }) => (
            <Compass size={focused ? 24 : 22} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: "STATS",
          tabBarIcon: ({ color, size, focused }) => (
            <BarChart2 size={focused ? 24 : 22} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "PROFILE",
          tabBarIcon: ({ color, size, focused }) => (
            <User size={focused ? 24 : 22} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
    </Tabs>
  );
}
