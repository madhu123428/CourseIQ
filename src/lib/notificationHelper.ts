import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// Configure how notifications are handled when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Requests push notification permissions from the OS if not already granted.
 * @returns {Promise<boolean>} True if permission is granted, false otherwise.
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === "web") return false;

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#10b981",
      });
    }

    return finalStatus === "granted";
  } catch (error) {
    console.error("[NotificationHelper] Error requesting permissions:", error);
    return false;
  }
}

/**
 * Schedules a local push notification to fire immediately.
 * @param title The title of the notification.
 * @param body The body message text.
 * @param data Optional payload details.
 */
export async function sendLocalNotification(
  title: string,
  body: string,
  data?: Record<string, any>
): Promise<string | undefined> {
  if (Platform.OS === "web") return undefined;

  try {
    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: data || {},
        sound: true,
      },
      trigger: null, // deliver immediately
    });
    return identifier;
  } catch (error) {
    console.error("[NotificationHelper] Error scheduling local notification:", error);
    return undefined;
  }
}
