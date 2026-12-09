import { AuthProvider, useAuth } from "@/context/auth";
import { Stack } from "expo-router";
import { ActivityIndicator, View } from "react-native";

function RootNavigator() {
  const { session, user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#0f172a",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color="#38bdf8" />
      </View>
    );
  }

  const isLoggedIn = Boolean(session);
  const isUpcomingAccount =
    user?.email?.toLowerCase() === "ayundarisu@gmail.com";

  //4. route protection guards
  return (
    // Menerapkan Stack Navigation dan Stack.Protected untuk Route Protection Guards
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#1e293b" },
        headerTintColor: "#ffffff",
        headerTitleStyle: { fontWeight: "bold" },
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
        <Stack.Screen name="upcoming" options={{ title: "Upcoming Film" }} />
      </Stack.Protected>

      {/* Rute utama untuk user lainnya / akun baru */}
      <Stack.Protected guard={isLoggedIn && !isUpcomingAccount}>
        <Stack.Screen name="index" options={{ title: "Daftar Film" }} />
      </Stack.Protected>

      {/* Rute terproteksi bersama untuk semua user yang sudah login */}
      <Stack.Protected guard={isLoggedIn}>
        <Stack.Screen name="detail" options={{ title: "Detail Film" }} />
        <Stack.Screen name="profile" options={{ title: "Pengguna" }} />
        <Stack.Screen
          name="nearby-cinema"
          options={{ title: "Bioskop Terdekat" }}
        />
        <Stack.Screen
          name="e-ticket"
          options={{ title: "E-Ticket & Mode Scan" }}
        />
      </Stack.Protected>

      <Stack.Protected guard={isLoggedIn}>
        <Stack.Screen name="feedback.tsx" options={{ title: "Feedback" }} />
      </Stack.Protected>

      <Stack.Protected guard={isLoggedIn}>
        <Stack.Screen
          name="feedback-list.tsx"
          options={{ title: "Feedback-list" }}
        />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}
