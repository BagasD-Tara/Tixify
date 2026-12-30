/*
====================================================================
TABLE OF CONTENTS
1.1 IMPORT SECTION
1.2 CONSTANTS SECTION
1.3 EXPORT DEFAULT FUNCTION (PushNotificationScreen)
1.4 STYLESHEET SECTION
====================================================================
*/

// 1.1 IMPORT SECTION
import { MaxContentWidth, Palette, Radius } from "@/constants/theme";
import { useAuth } from "@/context/auth";
import {
    triggerImpactHaptic,
    triggerNotificationHaptic,
    triggerSelectionHaptic,
} from "@/lib/haptics";
import {
    type AllowedNotificationScreen,
    type NotificationEventLog,
    clearNotificationLogs,
    getExpoProjectId,
    registerForPushNotificationsAsync,
    sendRemotePushNotificationAsync,
    subscribeNotificationLogs,
} from "@/lib/notificationService";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import * as Device from "expo-device";
import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// 1.2 CONSTANTS SECTION
const EXPO_PUSH_TOOL_URL = "https://expo.dev/notifications";

const TARGET_SCREEN_OPTIONS: {
  label: string;
  screen: AllowedNotificationScreen;
}[] = [
  { label: "E-Tiket", screen: "/e-ticket" },
  { label: "Bioskop GPS", screen: "/nearby-cinema" },
  { label: "Notif Lokal", screen: "/local" },
  { label: "Profil", screen: "/profile" },
  { label: "Beranda", screen: "/" },
];

// 1.3 EXPORT DEFAULT FUNCTION
export default function PushNotificationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [expoPushToken, setExpoPushToken] = useState<string>("");
  const [permissionStatus, setPermissionStatus] = useState<string>("belum dicek");
  const [channelConfigured, setChannelConfigured] = useState<boolean>(false);
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [registrationStatus, setRegistrationStatus] = useState<string>(
    "Daftarkan perangkat fisik untuk mendapatkan ExponentPushToken dan menguji notifikasi cloud.",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [testTitle, setTestTitle] = useState<string>(
    "Promo Tiket Tixify Hari Ini",
  );
  const [testBody, setTestBody] = useState<string>(
    "Kursi pilihan Spirited Away di Movimax Dinoyo siap dipesan. Ketuk untuk membuka tiket.",
  );
  const [targetScreen, setTargetScreen] =
    useState<AllowedNotificationScreen>("/e-ticket");
  const [orderId, setOrderId] = useState<string>("ORD-771");
  const [promoCode, setPromoCode] = useState<string>("TIXIFY99");
  const [isSendingPush, setIsSendingPush] = useState<boolean>(false);
  const [pushDispatchStatus, setPushDispatchStatus] = useState<string | null>(
    null,
  );

  const [eventLogs, setEventLogs] = useState<NotificationEventLog[]>([]);

  const projectId = getExpoProjectId();
  const isPhysicalDevice = Platform.OS !== "web" && Device.isDevice;

  const sampleJsonPayload = useMemo(() => {
    return JSON.stringify(
      {
        screen: targetScreen,
        orderId: orderId.trim() || "ORD-771",
        promoCode: promoCode.trim() || "TIXIFY99",
        discount: 99,
        movieTitle: "Spirited Away",
        cinemaName: "Movimax Dinoyo",
      },
      null,
      2,
    );
  }, [targetScreen, orderId, promoCode]);

  useEffect(() => {
    setPushDispatchStatus(null);
  }, [user?.id]);

  useEffect(() => {
    const unsubscribe = subscribeNotificationLogs((logs) => {
      setEventLogs(logs);
    });
    return unsubscribe;
  }, []);

  async function handleRegisterPushToken() {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setErrorMessage(null);
    setIsRegistering(true);
    setRegistrationStatus("Mendaftarkan perangkat ke Expo Push Server...");

    try {
      const result = await registerForPushNotificationsAsync();
      setPermissionStatus(result.permissionStatus);
      setChannelConfigured(result.channelConfigured);

      if (result.token) {
        setExpoPushToken(result.token);
        setRegistrationStatus(
          "Perangkat terdaftar. Token siap disalin atau diuji kirim push.",
        );
        await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
      } else {
        setExpoPushToken("");
        const msg =
          result.errorMessage ??
          "Gagal mendapatkan ExponentPushToken. Periksa perangkat dan izin notifikasi.";
        setErrorMessage(msg);
        setRegistrationStatus("Pendaftaran token belum berhasil.");
        await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      }
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat mendaftarkan token push.";
      setErrorMessage(msg);
      setRegistrationStatus("Pendaftaran token gagal.");
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsRegistering(false);
    }
  }

  async function handleCopyToken() {
    if (!expoPushToken) {
      Alert.alert(
        "Token Belum Tersedia",
        "Ambil ExponentPushToken terlebih dahulu sebelum menyalin.",
      );
      return;
    }

    await triggerSelectionHaptic();
    await Clipboard.setStringAsync(expoPushToken);
    Alert.alert(
      "Token Disalin",
      "ExponentPushToken disalin ke clipboard untuk diuji di expo.dev/notifications.",
    );
  }

  async function handleCopySamplePayload() {
    await triggerSelectionHaptic();
    await Clipboard.setStringAsync(sampleJsonPayload);
    Alert.alert(
      "Payload JSON Disalin",
      "Contoh muatan Data (JSON) berhasil disalin ke clipboard.",
    );
  }

  async function handleOpenExpoPushTool() {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Light);
    try {
      await Linking.openURL(EXPO_PUSH_TOOL_URL);
    } catch {
      Alert.alert("Gagal Membuka Tautan", `Buka manual: ${EXPO_PUSH_TOOL_URL}`);
    }
  }

  async function handleSendRemotePush() {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Medium);

    if (!expoPushToken) {
      Alert.alert(
        "Token Diperlukan",
        "Daftar & ambil ExponentPushToken terlebih dahulu sebelum mengirim push jarak jauh.",
      );
      return;
    }

    setIsSendingPush(true);
    setPushDispatchStatus("Mengirim permintaan ke Expo Push API...");

    try {
      const result = await sendRemotePushNotificationAsync({
        to: expoPushToken,
        title: testTitle.trim() || "Promo Tiket Tixify",
        body:
          testBody.trim() ||
          "Notifikasi push jarak jauh dari Expo Push Service.",
        data: {
          ...(user?.id ? { userId: user.id } : {}),
          screen: targetScreen,
          orderId: orderId.trim() || "ORD-771",
          promoCode: promoCode.trim() || "TIXIFY99",
          discount: 99,
          movieTitle: "Spirited Away",
          cinemaName: "Movimax Dinoyo",
        },
      });

      setPushDispatchStatus(result.statusMessage);
      if (result.ok) {
        await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
      } else {
        await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
        Alert.alert("Pengiriman Push Gagal", result.statusMessage);
      }
    } finally {
      setIsSendingPush(false);
    }
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 28, 40) },
        ]}
      >
        <View style={styles.column}>
          <Text style={styles.subtitle}>
            Daftarkan ExponentPushToken perangkat, kirim uji coba push cloud,
            dan pantau payload notifikasi yang masuk.
          </Text>

          <View style={styles.sectionCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.sectionTitle}>Status Perangkat &amp; Izin</Text>
              <Pressable
                style={styles.switchPill}
                onPress={() => router.push("/local")}
              >
                <Text style={styles.switchLink}>Pengingat Lokal</Text>
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={Palette.gold}
                />
              </Pressable>
            </View>

            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Validasi Perangkat</Text>
              <Text
                style={[
                  styles.metricValue,
                  isPhysicalDevice ? styles.textSuccess : styles.textGold,
                ]}
              >
                {isPhysicalDevice ? "Perangkat Fisik" : "Emulator / Web"}
              </Text>
            </View>

            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Saluran Android</Text>
              <Text style={styles.metricValue}>
                {Platform.OS === "android"
                  ? channelConfigured
                    ? "Terkonfigurasi"
                    : "Menunggu Daftar"
                  : `N/A (${Platform.OS})`}
              </Text>
            </View>

            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Status Izin OS</Text>
              <Text style={styles.metricValue}>{permissionStatus}</Text>
            </View>

            <View style={[styles.metricRow, styles.metricRowLast]}>
              <Text style={styles.metricLabel}>EAS Project ID</Text>
              <Text style={styles.metricMono} numberOfLines={1}>
                {projectId ?? "Tidak ditemukan"}
              </Text>
            </View>

            <Text style={styles.statusNote}>{registrationStatus}</Text>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Ionicons
                  name="alert-circle-outline"
                  size={17}
                  color={Palette.danger}
                />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.buttonPressed,
                isRegistering && styles.buttonDisabled,
              ]}
              onPress={handleRegisterPushToken}
              disabled={isRegistering}
            >
              {isRegistering ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color={Palette.onPrimary} />
                  <Text style={styles.primaryButtonText}>
                    Mendaftarkan Token...
                  </Text>
                </View>
              ) : (
                <Text style={styles.primaryButtonText}>
                  {expoPushToken
                    ? "Perbarui ExponentPushToken"
                    : "Daftar & Ambil ExponentPushToken"}
                </Text>
              )}
            </Pressable>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>ExponentPushToken Perangkat</Text>
            <View style={styles.tokenBox}>
              <Text style={styles.tokenText} selectable>
                {expoPushToken || "ExponentPushToken[belum terdaftar]"}
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.goldButton,
                !expoPushToken && styles.buttonDisabled,
                pressed && styles.buttonPressed,
              ]}
              onPress={handleCopyToken}
              disabled={!expoPushToken}
            >
              <Ionicons name="copy-outline" size={17} color={Palette.onGold} />
              <Text style={styles.goldButtonText}>Salin Token ke Clipboard</Text>
            </Pressable>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Uji Kirim Push Jarak Jauh</Text>
            <Text style={styles.sectionDesc}>
              Kirim permintaan langsung ke Expo Push API beserta payload data
              JSON untuk menguji perutean layar.
            </Text>

            <Text style={styles.inputLabel}>Judul Notifikasi</Text>
            <TextInput
              style={styles.input}
              value={testTitle}
              onChangeText={setTestTitle}
              placeholder="Promo Tiket Tixify"
              placeholderTextColor={Palette.textMuted}
            />

            <Text style={styles.inputLabel}>Isi Pesan</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={testBody}
              onChangeText={setTestBody}
              placeholder="Isi notifikasi push..."
              placeholderTextColor={Palette.textMuted}
              multiline
            />

            <View style={styles.inlineInputs}>
              <View style={styles.inlineField}>
                <Text style={styles.inputLabel}>Order ID</Text>
                <TextInput
                  style={styles.input}
                  value={orderId}
                  onChangeText={setOrderId}
                  placeholder="ORD-771"
                  placeholderTextColor={Palette.textMuted}
                />
              </View>
              <View style={styles.inlineField}>
                <Text style={styles.inputLabel}>Kode Promo</Text>
                <TextInput
                  style={styles.input}
                  value={promoCode}
                  onChangeText={setPromoCode}
                  placeholder="TIXIFY99"
                  placeholderTextColor={Palette.textMuted}
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>Target Layar Saat Diketuk</Text>
            <View style={styles.chipRow}>
              {TARGET_SCREEN_OPTIONS.map((item) => {
                const isSelected = targetScreen === item.screen;
                return (
                  <Pressable
                    key={item.screen}
                    style={[styles.chip, isSelected && styles.chipActive]}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setTargetScreen(item.screen);
                    }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        isSelected && styles.chipTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                (!expoPushToken || isSendingPush) && styles.buttonDisabled,
                pressed && styles.buttonPressed,
              ]}
              onPress={handleSendRemotePush}
              disabled={!expoPushToken || isSendingPush}
            >
              {isSendingPush ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color={Palette.onPrimary} />
                  <Text style={styles.primaryButtonText}>Mengirim Push...</Text>
                </View>
              ) : (
                <View style={styles.loadingRow}>
                  <Ionicons
                    name="paper-plane-outline"
                    size={17}
                    color={Palette.onPrimary}
                  />
                  <Text style={styles.primaryButtonText}>
                    Kirim Notifikasi Push
                  </Text>
                </View>
              )}
            </Pressable>

            {pushDispatchStatus ? (
              <View style={styles.dispatchBox}>
                <Text style={styles.dispatchText}>{pushDispatchStatus}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Konsol Web Expo Push</Text>
            <Text style={styles.sectionDesc}>
              Salin token di atas dan tempel contoh payload JSON berikut di
              expo.dev/notifications.
            </Text>

            <View style={styles.codeBlock}>
              <Text style={styles.codeBlockText} selectable>
                {sampleJsonPayload}
              </Text>
            </View>

            <View style={styles.dualButtonRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.buttonPressed,
                ]}
                onPress={handleCopySamplePayload}
              >
                <Text style={styles.secondaryButtonText}>Salin JSON</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.secondaryGoldButton,
                  pressed && styles.buttonPressed,
                ]}
                onPress={handleOpenExpoPushTool}
              >
                <Text style={styles.secondaryGoldText}>Buka Expo Tool</Text>
                <Ionicons name="open-outline" size={15} color={Palette.gold} />
              </Pressable>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.sectionTitle}>
                Log Notifikasi Masuk ({eventLogs.length})
              </Text>
              {eventLogs.length > 0 ? (
                <Pressable onPress={clearNotificationLogs} hitSlop={8}>
                  <Text style={styles.clearLogsText}>Hapus Log</Text>
                </Pressable>
              ) : null}
            </View>

            {eventLogs.length === 0 ? (
              <Text style={styles.emptyLogText}>
                Belum ada notifikasi yang diterima pada sesi ini. Kirim
                notifikasi lokal atau push untuk memantau payload di sini.
              </Text>
            ) : (
              eventLogs.map((log) => (
                <View key={log.id} style={styles.logItem}>
                  <View style={styles.logTopRow}>
                    <View
                      style={[
                        styles.logBadge,
                        log.type === "foreground"
                          ? styles.badgeForeground
                          : log.type === "cold-start"
                            ? styles.badgeColdStart
                            : styles.badgeTapped,
                      ]}
                    >
                      <Text style={styles.logBadgeText}>
                        {log.type.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.logTime}>{log.timestamp}</Text>
                  </View>

                  <Text style={styles.logTitle}>{log.title}</Text>
                  <Text style={styles.logBody}>{log.body}</Text>
                  <Text style={styles.logRoute}>
                    Target: {log.targetScreen}
                  </Text>
                  <Text style={styles.logPayload}>
                    {JSON.stringify(log.data)}
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// 1.4 STYLESHEET SECTION
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  column: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    gap: 16,
  },
  subtitle: {
    fontSize: 14,
    color: Palette.textSecondary,
    lineHeight: 20,
  },
  sectionCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: Palette.textPrimary,
  },
  sectionDesc: {
    fontSize: 13,
    color: Palette.textSecondary,
    lineHeight: 19,
  },
  switchPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Palette.goldSoft,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: Radius.pill,
  },
  switchLink: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.gold,
  },
  metricRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
    gap: 10,
  },
  metricRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  metricLabel: {
    fontSize: 13,
    color: Palette.textSecondary,
  },
  metricValue: {
    fontSize: 13,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  metricMono: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.gold,
    maxWidth: "56%",
    fontVariant: ["tabular-nums"],
  },
  textSuccess: {
    color: Palette.success,
  },
  textGold: {
    color: Palette.gold,
  },
  statusNote: {
    fontSize: 13,
    color: Palette.textSecondary,
    lineHeight: 19,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: Palette.dangerSoft,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
    borderRadius: Radius.sm,
    padding: 12,
  },
  errorText: {
    flex: 1,
    color: Palette.dangerText,
    fontSize: 12,
    lineHeight: 18,
  },
  primaryButton: {
    backgroundColor: Palette.primary,
    minHeight: 50,
    borderRadius: Radius.md,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: Palette.onPrimary,
    fontSize: 14,
    fontWeight: "800",
  },
  goldButton: {
    backgroundColor: Palette.gold,
    minHeight: 48,
    borderRadius: Radius.md,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  goldButtonText: {
    color: Palette.onGold,
    fontSize: 14,
    fontWeight: "800",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  buttonPressed: {
    opacity: 0.84,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  tokenBox: {
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    padding: 14,
  },
  tokenText: {
    fontSize: 13,
    fontWeight: "700",
    color: Palette.gold,
    fontVariant: ["tabular-nums"],
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: Palette.textSecondary,
    marginBottom: -4,
  },
  input: {
    backgroundColor: Palette.background,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Palette.textPrimary,
    fontSize: 14,
    minHeight: 46,
  },
  multilineInput: {
    minHeight: 74,
    textAlignVertical: "top",
  },
  inlineInputs: {
    flexDirection: "row",
    gap: 10,
  },
  inlineField: {
    flex: 1,
    gap: 8,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    backgroundColor: Palette.background,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: Radius.sm,
    justifyContent: "center",
  },
  chipActive: {
    backgroundColor: Palette.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: Palette.textSecondary,
  },
  chipTextActive: {
    color: Palette.onPrimary,
    fontWeight: "700",
  },
  dispatchBox: {
    backgroundColor: Palette.background,
    borderRadius: Radius.sm,
    padding: 12,
  },
  dispatchText: {
    fontSize: 12,
    color: Palette.textSecondary,
    lineHeight: 18,
  },
  codeBlock: {
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    padding: 14,
  },
  codeBlockText: {
    fontSize: 12,
    color: Palette.textSecondary,
    lineHeight: 18,
    fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }),
  },
  dualButtonRow: {
    flexDirection: "row",
    gap: 10,
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: Palette.surfaceElevated,
    minHeight: 46,
    borderRadius: Radius.md,
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  secondaryGoldButton: {
    flex: 1,
    backgroundColor: Palette.goldSoft,
    borderWidth: 1,
    borderColor: Palette.goldBorder,
    minHeight: 46,
    borderRadius: Radius.md,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  secondaryGoldText: {
    fontSize: 13,
    fontWeight: "700",
    color: Palette.gold,
  },
  clearLogsText: {
    fontSize: 13,
    fontWeight: "700",
    color: Palette.danger,
  },
  emptyLogText: {
    fontSize: 13,
    color: Palette.textSecondary,
    lineHeight: 19,
  },
  logItem: {
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    padding: 12,
    gap: 4,
  },
  logTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  logBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.xs,
  },
  badgeForeground: {
    backgroundColor: Palette.infoSoft,
  },
  badgeColdStart: {
    backgroundColor: Palette.primarySoft,
  },
  badgeTapped: {
    backgroundColor: Palette.goldSoft,
  },
  logBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: Palette.textPrimary,
  },
  logTime: {
    fontSize: 11,
    color: Palette.textMuted,
    fontVariant: ["tabular-nums"],
  },
  logTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  logBody: {
    fontSize: 12,
    color: Palette.textSecondary,
  },
  logRoute: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.gold,
    marginTop: 2,
  },
  logPayload: {
    fontSize: 11,
    color: Palette.textMuted,
    fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }),
  },
});
