/*
====================================================================
TABLE OF CONTENTS
1.1 IMPORT SECTION
1.2 FOREGROUND NOTIFICATION HANDLER CONFIG
1.3 ROOT NAVIGATOR (AUTH GUARDS & NOTIFICATION LIFECYCLE)
    2.1 AUTH STATE & NOTIFICATION LISTENER REFS
    2.2 NOTIFICATION LIFECYCLE EFFECT (COLD-START, FOREGROUND, TAP, CLEANUP)
    2.3 STACK NAVIGATION & PROTECTED ROUTES
1.4 EXPORT DEFAULT FUNCTION (RootLayout)
====================================================================
*/

// 1.1 IMPORT SECTION
import { Palette } from "@/constants/theme";
import { AuthProvider, useAuth } from "@/context/auth";
import {
  configureForegroundNotificationHandler,
  extractNotificationPayload,
  recordNotificationEvent,
  resolveNotificationScreen,
  routeToMissionScreen,
} from "@/lib/notificationService";
import * as Notifications from "expo-notifications";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { ActivityIndicator, Platform, View } from "react-native";

// 1.2 FOREGROUND NOTIFICATION HANDLER CONFIG
configureForegroundNotificationHandler();

// 1.3 ROOT NAVIGATOR (AUTH GUARDS & NOTIFICATION LIFECYCLE)
function RootNavigator() {
  // 2.1 AUTH STATE & NOTIFICATION LISTENER REFS
  const { session, user, isLoading } = useAuth();
  const router = useRouter();

  const notificationListener = useRef<Notifications.EventSubscription | null>(
    null,
  );
  const responseListener = useRef<Notifications.EventSubscription | null>(null);
  const handledResponseIdRef = useRef<string | null>(null);

  const isLoggedIn = Boolean(session);
  const isUpcomingAccount =
    user?.email?.toLowerCase() === "ayundarisu@gmail.com";

  // 2.2 NOTIFICATION LIFECYCLE EFFECT (COLD-START, FOREGROUND, TAP, CLEANUP)
  useEffect(() => {
    if (Platform.OS === "web" || isLoading || !isLoggedIn) {
      return;
    }

    const lastResponse = Notifications.getLastNotificationResponse();
    if (lastResponse) {
      const responseId = lastResponse.notification.request.identifier;
      if (handledResponseIdRef.current !== responseId) {
        handledResponseIdRef.current = responseId;
        const data = extractNotificationPayload(lastResponse);
        console.log("App launched from killed state by notification:", data);
        routeToMissionScreen(lastResponse, router, "cold-start", user?.id);
        Notifications.clearLastNotificationResponse();
      }
    }

    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        const content = notification.request.content;
        const data =
          content.data && typeof content.data === "object"
            ? (content.data as Record<string, unknown>)
            : {};
        if (
          typeof data.userId === "string" &&
          user?.id &&
          data.userId !== user.id
        ) {
          return;
        }
        console.log("Foreground notification received:", content);
        recordNotificationEvent({
          type: "foreground",
          title: content.title ?? "(Tanpa Judul)",
          body: content.body ?? "(Tanpa Isi)",
          targetScreen: resolveNotificationScreen(data),
          data,
        });
      });

    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const responseId = response.notification.request.identifier;
        if (handledResponseIdRef.current === responseId) {
          return;
        }
        handledResponseIdRef.current = responseId;

        const data = extractNotificationPayload(response);
        console.log("Notification tapped with payload:", data);
        routeToMissionScreen(response, router, "tapped", user?.id);
      });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, [isLoading, isLoggedIn, router, user?.id]);

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: Palette.background,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <StatusBar style="light" />
        <ActivityIndicator size="large" color={Palette.primary} />
      </View>
    );
  }

  // 2.3 STACK NAVIGATION & PROTECTED ROUTES
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: Palette.background },
          headerTintColor: Palette.textPrimary,
          headerTitleStyle: { fontWeight: "700", fontSize: 17 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: Palette.background },
          animation: "slide_from_right",
        }}
      >
        {/* Rute khusus user yang belum login */}
        <Stack.Protected guard={!isLoggedIn}>
          <Stack.Screen
            name="login"
            options={{ title: "Masuk", headerShown: false }}
          />
        </Stack.Protected>

        {/* Rute khusus akun upcoming (ayundarisu@gmail.com) */}
        <Stack.Protected guard={isLoggedIn && isUpcomingAccount}>
          <Stack.Screen
            name="upcoming"
            options={{ title: "Segera Tayang", headerShown: false }}
          />
        </Stack.Protected>

        {/* Rute utama untuk user lainnya / akun baru */}
        <Stack.Protected guard={isLoggedIn && !isUpcomingAccount}>
          <Stack.Screen
            name="index"
            options={{ title: "Tixify", headerShown: false }}
          />
        </Stack.Protected>

        {/* Rute terproteksi bersama untuk semua user yang sudah login */}
        <Stack.Protected guard={isLoggedIn}>
          <Stack.Screen
            name="detail"
            options={{ title: "Sedang Tayang", headerShown: false }}
          />
          <Stack.Screen
            name="seat-selection"
            options={{ title: "Pilih Kursi", headerShown: false }}
          />
          <Stack.Screen
            name="e-ticket"
            options={{ title: "E-Tiket Saya", headerShown: false }}
          />
          <Stack.Screen name="profile" options={{ title: "Profil Akun" }} />
          <Stack.Screen
            name="nearby-cinema"
            options={{ title: "Bioskop Terdekat" }}
          />
          <Stack.Screen
            name="local"
            options={{ title: "Pengingat Tayang" }}
          />
          <Stack.Screen
            name="push"
            options={{ title: "Notifikasi Cloud" }}
          />
        </Stack.Protected>
      </Stack>
    </>
  );
}

// 1.4 EXPORT DEFAULT FUNCTION
export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}
