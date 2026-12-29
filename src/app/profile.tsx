import { MaxContentWidth, Palette, Radius } from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const MENU_ITEMS: {
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: "/e-ticket" | "/nearby-cinema" | "/local" | "/push";
  accentGold?: boolean;
}[] = [
  {
    label: "E-Tiket & Mode Scan",
    subtitle: "Lihat kode QR dan atur kecerahan layar otomatis",
    icon: "qr-code-outline",
    route: "/e-ticket",
    accentGold: true,
  },
  {
    label: "Bioskop Terdekat (GPS)",
    subtitle: "Cari studio terdekat dari lokasi Anda",
    icon: "location-outline",
    route: "/nearby-cinema",
  },
  {
    label: "Pengingat Tayang Lokal",
    subtitle: "Jadwalkan alarm promo & pengingat sebelum film mulai",
    icon: "notifications-outline",
    route: "/local",
  },
  {
    label: "Push Notification Cloud",
    subtitle: "Kelola Expo Push Token dan uji notifikasi jarak jauh",
    icon: "cloud-outline",
    route: "/push",
  },
];

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut, isAuthSubmitting } = useAuth();

  const initial = (user?.email?.[0] ?? "T").toUpperCase();
  const displayName = user?.email ? user.email.split("@")[0] : "Pengguna Tixify";

  const handleSignOut = async () => {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Medium);
    await signOut();
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: Math.max(insets.bottom + 28, 36) },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.column}>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>

          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.email}>{user?.email ?? "-"}</Text>

          <View style={styles.memberBadge}>
            <Ionicons name="star" size={13} color={Palette.gold} />
            <Text style={styles.memberText}>Anggota Tixify</Text>
          </View>

          <View style={styles.idRow}>
            <Text style={styles.idLabel}>ID Pengguna</Text>
            <Text style={styles.idValue} numberOfLines={1} selectable>
              {user?.id ?? "-"}
            </Text>
          </View>
        </View>

        <View style={styles.menuCard}>
          {MENU_ITEMS.map((item, idx) => (
            <Pressable
              key={item.route}
              style={({ pressed }) => [
                styles.menuRow,
                idx < MENU_ITEMS.length - 1 && styles.menuRowBorder,
                pressed && styles.pressed,
              ]}
              onPress={() => {
                triggerSelectionHaptic();
                router.push(item.route);
              }}
              accessibilityRole="button"
              accessibilityLabel={item.label}
            >
              <View style={styles.menuIconWrap}>
                <Ionicons
                  name={item.icon}
                  size={20}
                  color={item.accentGold ? Palette.gold : Palette.textPrimary}
                />
              </View>
              <View style={styles.menuTextBlock}>
                <Text style={styles.menuTitle}>{item.label}</Text>
                <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={Palette.textMuted}
              />
            </Pressable>
          ))}
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && styles.logoutPressed,
            isAuthSubmitting && styles.buttonDisabled,
          ]}
          onPress={handleSignOut}
          disabled={isAuthSubmitting}
          accessibilityRole="button"
          accessibilityLabel="Keluar dari akun"
        >
          {isAuthSubmitting ? (
            <ActivityIndicator color={Palette.onPrimary} />
          ) : (
            <View style={styles.logoutInner}>
              <Ionicons
                name="log-out-outline"
                size={19}
                color={Palette.onPrimary}
              />
              <Text style={styles.logoutText}>Keluar Akun</Text>
            </View>
          )}
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  column: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    gap: 16,
  },
  profileCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.xl,
    padding: 22,
    alignItems: "center",
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: Radius.pill,
    backgroundColor: Palette.primary,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  avatarText: {
    fontSize: 28,
    fontWeight: "900",
    color: Palette.onPrimary,
  },
  name: {
    fontSize: 20,
    fontWeight: "800",
    color: Palette.textPrimary,
    marginBottom: 4,
  },
  email: {
    fontSize: 14,
    color: Palette.textSecondary,
    marginBottom: 12,
  },
  memberBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Palette.goldSoft,
    borderWidth: 1,
    borderColor: Palette.goldBorder,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    marginBottom: 18,
  },
  memberText: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.gold,
  },
  idRow: {
    width: "100%",
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    paddingTop: 14,
    gap: 4,
  },
  idLabel: {
    fontSize: 12,
    color: Palette.textMuted,
  },
  idValue: {
    fontSize: 13,
    color: Palette.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  menuCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    overflow: "hidden",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 62,
  },
  menuRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  menuIconWrap: {
    width: 40,
    height: 40,
    borderRadius: Radius.sm,
    backgroundColor: Palette.surfaceElevated,
    justifyContent: "center",
    alignItems: "center",
  },
  menuTextBlock: {
    flex: 1,
    gap: 2,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  menuSubtitle: {
    fontSize: 12,
    color: Palette.textSecondary,
  },
  logoutButton: {
    backgroundColor: Palette.primary,
    borderRadius: Radius.md,
    minHeight: 52,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 4,
  },
  logoutPressed: {
    backgroundColor: Palette.primaryPressed,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  logoutInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logoutText: {
    color: Palette.onPrimary,
    fontSize: 15,
    fontWeight: "800",
  },
  pressed: {
    opacity: 0.82,
  },
});
