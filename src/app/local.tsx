/*
====================================================================
TABLE OF CONTENTS
1.1 IMPORT SECTION
1.2 NOTIFICATION HANDLER CONFIG & CONSTANTS SECTION
1.3 EXPORT DEFAULT FUNCTION (LocalNotificationScreen)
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
    cancelSpecificReminder,
    clearAllReminders,
    configureForegroundNotificationHandler,
    ensureLocalNotificationPermission,
    getScheduledReminders,
    scheduleDailyPromoReminder,
    scheduleShowtimeReminder,
    triggerInstantCinemaNotification,
} from "@/lib/notificationService";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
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

// 1.2 NOTIFICATION HANDLER CONFIG & CONSTANTS SECTION
configureForegroundNotificationHandler();

const DELAY_PRESETS = [
  { label: "5 Detik", seconds: 5 },
  { label: "15 Detik", seconds: 15 },
  { label: "30 Detik", seconds: 30 },
];

const DAILY_PRESETS = [
  { label: "12:00", subtitle: "Promo Siang", hour: 12, minute: 0 },
  { label: "18:00", subtitle: "Jadwal Malam", hour: 18, minute: 0 },
  { label: "20:00", subtitle: "Prime Time", hour: 20, minute: 0 },
];

const TARGET_SCREEN_OPTIONS: {
  label: string;
  screen: AllowedNotificationScreen;
}[] = [
  { label: "E-Tiket", screen: "/e-ticket" },
  { label: "Bioskop GPS", screen: "/nearby-cinema" },
  { label: "Layar Push", screen: "/push" },
  { label: "Beranda", screen: "/" },
];

// 1.3 EXPORT DEFAULT FUNCTION
export default function LocalNotificationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const params = useLocalSearchParams<{
    movieTitle?: string;
    cinemaName?: string;
  }>();

  const movieTitle = params.movieTitle || "Spirited Away";
  const cinemaName = params.cinemaName || "Movimax Dinoyo";

  const [selectedDelay, setSelectedDelay] = useState<number>(5);
  const [selectedScreen, setSelectedScreen] =
    useState<AllowedNotificationScreen>("/e-ticket");
  const [customHour, setCustomHour] = useState<string>("12");
  const [customMinute, setCustomMinute] = useState<string>("00");
  const [lastScheduledId, setLastScheduledId] = useState<string | null>(null);
  const [scheduledList, setScheduledList] = useState<
    Notifications.NotificationRequest[]
  >([]);
  const [statusMessage, setStatusMessage] = useState<string>(
    "Siap menjadwalkan pengingat tayang instan, tertunda, maupun harian.",
  );
  const [isBusy, setIsBusy] = useState<boolean>(false);

  const refreshScheduledList = useCallback(async () => {
    if (!user?.id) {
      setScheduledList([]);
      return;
    }

    try {
      const items = await getScheduledReminders(user.id);
      setScheduledList(items);
    } catch {
      setScheduledList([]);
    }
  }, [user?.id]);

  useEffect(() => {
    setLastScheduledId(null);
    refreshScheduledList();
  }, [refreshScheduledList]);

  async function checkPermissionOrAlert(): Promise<boolean> {
    if (Platform.OS === "web") {
      Alert.alert(
        "Platform Web",
        "Notifikasi lokal expo-notifications hanya berjalan pada perangkat Android atau iOS.",
      );
      return false;
    }

    const granted = await ensureLocalNotificationPermission();
    if (!granted) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      const msg =
        "Izin notifikasi belum diberikan. Aktifkan izin notifikasi di perangkat Anda.";
      setStatusMessage(msg);
      Alert.alert("Izin Notifikasi Ditolak", msg);
      return false;
    }
    return true;
  }

  async function handleTriggerInstant() {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Medium);
    if (!(await checkPermissionOrAlert())) {
      return;
    }

    setIsBusy(true);
    try {
      const id = await triggerInstantCinemaNotification({
        title: `Tiket Siap: ${movieTitle}`,
        body: `Pengingat instan untuk ${cinemaName}. Ketuk banner untuk membuka ${selectedScreen}.`,
        userId: user?.id,
        data: {
          screen: selectedScreen,
          movieTitle,
          cinemaName,
          orderId: `INST-${Date.now().toString().slice(-4)}`,
          promoCode: "TIXIFY50",
        },
      });

      setStatusMessage(
        `Notifikasi instan terkirim (ID: ${id.slice(0, 12)}...) • Tujuan: ${selectedScreen}`,
      );
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      const message =
        error instanceof Error
          ? error.message
          : "Gagal memicu notifikasi instan.";
      setStatusMessage(message);
      Alert.alert("Error", message);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleScheduleDelayed() {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Medium);
    if (!(await checkPermissionOrAlert())) {
      return;
    }

    setIsBusy(true);
    try {
      const notificationId = await scheduleShowtimeReminder({
        seconds: selectedDelay,
        movieTitle,
        cinemaName,
        screen: selectedScreen,
        userId: user?.id,
      });

      setLastScheduledId(notificationId);
      setStatusMessage(
        `Pengingat tayang dijadwalkan dalam ${selectedDelay} detik. ID: ${notificationId}`,
      );
      await refreshScheduledList();
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      const message =
        error instanceof Error
          ? error.message
          : "Gagal menjadwalkan notifikasi tertunda.";
      setStatusMessage(message);
      Alert.alert("Error", message);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleScheduleDaily(
    hour: number,
    minute: number,
    subtitle: string,
  ) {
    await triggerSelectionHaptic();
    if (!(await checkPermissionOrAlert())) {
      return;
    }

    setIsBusy(true);
    try {
      const notificationId = await scheduleDailyPromoReminder(
        hour,
        minute,
        user?.id,
      );
      const timeLabel = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

      setLastScheduledId(notificationId);
      setStatusMessage(
        `Alarm harian (${subtitle} - ${timeLabel}) aktif. ID: ${notificationId}`,
      );
      await refreshScheduledList();
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      const message =
        error instanceof Error
          ? error.message
          : "Gagal menjadwalkan alarm harian.";
      setStatusMessage(message);
      Alert.alert("Error", message);
    } finally {
      setIsBusy(false);
    }
  }

  function handleFillNextMinute() {
    triggerSelectionHaptic();
    const nextMinute = new Date(Date.now() + 60 * 1000);
    setCustomHour(String(nextMinute.getHours()).padStart(2, "0"));
    setCustomMinute(String(nextMinute.getMinutes()).padStart(2, "0"));
  }

  async function handleScheduleCustomDaily() {
    const cleanHour = customHour.trim();
    const cleanMinute = customMinute.trim();

    if (!cleanHour || !cleanMinute) {
      Alert.alert(
        "Waktu Belum Lengkap",
        "Masukkan jam (0-23) dan menit (0-59) terlebih dahulu.",
      );
      return;
    }

    const parsedHour = Number(cleanHour);
    const parsedMinute = Number(cleanMinute);

    if (
      !Number.isInteger(parsedHour) ||
      !Number.isInteger(parsedMinute) ||
      parsedHour < 0 ||
      parsedHour > 23 ||
      parsedMinute < 0 ||
      parsedMinute > 59
    ) {
      Alert.alert(
        "Format Waktu Tidak Valid",
        "Jam harus di antara 0-23 dan menit di antara 0-59 (format 24 jam).",
      );
      return;
    }

    setCustomHour(String(parsedHour).padStart(2, "0"));
    setCustomMinute(String(parsedMinute).padStart(2, "0"));
    await handleScheduleDaily(parsedHour, parsedMinute, "Alarm Kustom");
  }

  async function handleCancelSpecific(targetId: string | null) {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Light);

    if (!targetId) {
      Alert.alert(
        "Belum Ada ID Tersimpan",
        "Jadwalkan notifikasi terlebih dahulu untuk mendapatkan ID pengingat.",
      );
      return;
    }

    setIsBusy(true);
    try {
      await cancelSpecificReminder(targetId);

      if (lastScheduledId === targetId) {
        setLastScheduledId(null);
      }

      setStatusMessage(`Notifikasi spesifik dibatalkan (ID: ${targetId}).`);
      await refreshScheduledList();
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "Pengingat Dibatalkan",
        `Notifikasi terjadwal dengan ID ${targetId} telah dibatalkan.`,
      );
    } catch (error) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      const message =
        error instanceof Error
          ? error.message
          : "Gagal membatalkan notifikasi spesifik.";
      setStatusMessage(message);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleClearAll() {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Heavy);
    if (Platform.OS === "web") {
      return;
    }

    setIsBusy(true);
    try {
      await clearAllReminders(user?.id);
      setLastScheduledId(null);
      await refreshScheduledList();
      setStatusMessage(
        "Semua notifikasi terjadwal dan baki notifikasi aktif telah dibersihkan.",
      );
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "Baki Dibersihkan",
        "Semua pengingat terjadwal dan notifikasi aktif telah dihapus.",
      );
    } catch (error) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      const message =
        error instanceof Error
          ? error.message
          : "Gagal membersihkan semua notifikasi.";
      setStatusMessage(message);
    } finally {
      setIsBusy(false);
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
            Kelola pengingat tayang offline dengan pemicu instan, timer
            tertunda, alarm harian, dan pembatalan berdasarkan ID.
          </Text>

          <View style={styles.contextCard}>
            <View style={styles.contextHeader}>
              <View style={styles.movieMetaBlock}>
                <Text style={styles.movieTitle}>{movieTitle}</Text>
                <Text style={styles.cinemaName}>{cinemaName}</Text>
              </View>
              <Pressable
                style={styles.switchPill}
                onPress={() => router.push("/push")}
                accessibilityRole="button"
                accessibilityLabel="Buka layar Push Notification Cloud"
              >
                <Text style={styles.switchLink}>Push Cloud</Text>
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={Palette.gold}
                />
              </Pressable>
            </View>

            <View style={styles.divider} />

            <Text style={styles.statusLabel}>Status Terakhir</Text>
            <Text style={styles.statusValue}>{statusMessage}</Text>

            <View style={styles.idBox}>
              <Text style={styles.idLabel}>ID Notifikasi Terakhir</Text>
              <Text style={styles.idText} selectable>
                {lastScheduledId ?? "Belum ada notifikasi terjadwal"}
              </Text>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Tujuan Layar Saat Diketuk</Text>
            <Text style={styles.sectionDesc}>
              Pilih layar tujuan yang dibuka otomatis saat notifikasi diketuk.
            </Text>
            <View style={styles.chipRow}>
              {TARGET_SCREEN_OPTIONS.map((item) => {
                const isSelected = selectedScreen === item.screen;
                return (
                  <Pressable
                    key={item.screen}
                    style={[styles.chip, isSelected && styles.chipActive]}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setSelectedScreen(item.screen);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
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

            <View style={styles.divider} />

            <Text style={styles.sectionTitle}>
              Pemicu Instan &amp; Tertunda
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.buttonPressed,
                isBusy && styles.buttonDisabled,
              ]}
              onPress={handleTriggerInstant}
              disabled={isBusy}
            >
              <Ionicons
                name="notifications-outline"
                size={18}
                color={Palette.onPrimary}
              />
              <Text style={styles.primaryButtonText}>
                Kirim Notifikasi Instan
              </Text>
            </Pressable>

            <Text style={styles.subLabel}>Pilih Timer Tertunda:</Text>
            <View style={styles.chipRow}>
              {DELAY_PRESETS.map((preset) => {
                const isSelected = selectedDelay === preset.seconds;
                return (
                  <Pressable
                    key={preset.seconds}
                    style={[styles.chip, isSelected && styles.chipActiveGold]}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setSelectedDelay(preset.seconds);
                    }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        isSelected && styles.chipTextActiveGold,
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.goldButton,
                pressed && styles.buttonPressed,
                isBusy && styles.buttonDisabled,
              ]}
              onPress={handleScheduleDelayed}
              disabled={isBusy}
            >
              <Ionicons name="timer-outline" size={18} color={Palette.onGold} />
              <Text style={styles.goldButtonText}>
                Jadwalkan Pengingat ({selectedDelay} Detik)
              </Text>
            </Pressable>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Alarm Harian Promo Bioskop</Text>
            <Text style={styles.sectionDesc}>
              Jadwalkan pengingat berulang setiap hari pada jam pilihan Anda.
            </Text>

            <View style={styles.dailyGrid}>
              {DAILY_PRESETS.map((preset) => (
                <Pressable
                  key={preset.label}
                  style={({ pressed }) => [
                    styles.dailyCard,
                    pressed && styles.buttonPressed,
                    isBusy && styles.buttonDisabled,
                  ]}
                  onPress={() => {
                    setCustomHour(String(preset.hour).padStart(2, "0"));
                    setCustomMinute(String(preset.minute).padStart(2, "0"));
                    handleScheduleDaily(
                      preset.hour,
                      preset.minute,
                      preset.subtitle,
                    );
                  }}
                  disabled={isBusy}
                >
                  <Text style={styles.dailyTime}>{preset.label}</Text>
                  <Text style={styles.dailySub}>{preset.subtitle}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.customTimeHeader}>
              <Text style={styles.subLabel}>Atur Jam Kustom (24 Jam)</Text>
              <Pressable onPress={handleFillNextMinute} hitSlop={8}>
                <Text style={styles.refreshText}>+1 Menit</Text>
              </Pressable>
            </View>

            <View style={styles.timeInputRow}>
              <View style={styles.timeField}>
                <Text style={styles.timeFieldLabel}>Jam (00-23)</Text>
                <TextInput
                  style={styles.timeInput}
                  value={customHour}
                  onChangeText={(text) =>
                    setCustomHour(text.replace(/[^0-9]/g, ""))
                  }
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="12"
                  placeholderTextColor={Palette.textMuted}
                />
              </View>

              <Text style={styles.timeColon}>:</Text>

              <View style={styles.timeField}>
                <Text style={styles.timeFieldLabel}>Menit (00-59)</Text>
                <TextInput
                  style={styles.timeInput}
                  value={customMinute}
                  onChangeText={(text) =>
                    setCustomMinute(text.replace(/[^0-9]/g, ""))
                  }
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="00"
                  placeholderTextColor={Palette.textMuted}
                />
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.buttonPressed,
                isBusy && styles.buttonDisabled,
              ]}
              onPress={handleScheduleCustomDaily}
              disabled={isBusy}
            >
              <Ionicons
                name="alarm-outline"
                size={18}
                color={Palette.onPrimary}
              />
              <Text style={styles.primaryButtonText}>
                Jadwalkan Alarm Harian ({customHour.padStart(2, "0") || "00"}:
                {customMinute.padStart(2, "0") || "00"})
              </Text>
            </Pressable>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Pembatalan Pengingat</Text>
            <Text style={styles.sectionDesc}>
              Batalkan pengingat terakhir berdasarkan ID atau bersihkan seluruh
              antrean aktif.
            </Text>

            <Pressable
              style={({ pressed }) => [
                styles.secondaryButton,
                !lastScheduledId && styles.buttonDisabled,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => handleCancelSpecific(lastScheduledId)}
              disabled={isBusy || !lastScheduledId}
            >
              <Text style={styles.secondaryButtonText}>
                Batalkan Pengingat Terakhir
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.dangerOutlineButton,
                pressed && styles.buttonPressed,
                isBusy && styles.buttonDisabled,
              ]}
              onPress={handleClearAll}
              disabled={isBusy}
            >
              <Text style={styles.dangerOutlineText}>
                Hapus Semua Terjadwal &amp; Bersihkan Baki
              </Text>
            </Pressable>
          </View>

          <View style={styles.sectionCard}>
            <View style={styles.queueHeader}>
              <Text style={styles.sectionTitle}>
                Antrean Aktif ({scheduledList.length})
              </Text>
              <Pressable onPress={refreshScheduledList} hitSlop={8}>
                <Text style={styles.refreshText}>Muat Ulang</Text>
              </Pressable>
            </View>

            {scheduledList.length === 0 ? (
              <Text style={styles.emptyQueueText}>
                Tidak ada notifikasi terjadwal di perangkat saat ini.
              </Text>
            ) : (
              scheduledList.map((item) => (
                <View key={item.identifier} style={styles.queueItem}>
                  <View style={styles.queueItemContent}>
                    <Text style={styles.queueItemTitle}>
                      {item.content.title ?? "Pengingat Tixify"}
                    </Text>
                    <Text style={styles.queueItemBody} numberOfLines={2}>
                      {item.content.body ?? "-"}
                    </Text>
                    <Text style={styles.queueItemId}>
                      ID: {item.identifier}
                    </Text>
                  </View>

                  <Pressable
                    style={styles.miniCancelButton}
                    onPress={() => handleCancelSpecific(item.identifier)}
                  >
                    <Text style={styles.miniCancelText}>Batal</Text>
                  </Pressable>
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
  contextCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 16,
  },
  contextHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  movieMetaBlock: {
    flex: 1,
    gap: 2,
  },
  movieTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: Palette.textPrimary,
  },
  cinemaName: {
    fontSize: 13,
    color: Palette.textSecondary,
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
  divider: {
    height: 1,
    backgroundColor: Palette.border,
    marginVertical: 12,
  },
  statusLabel: {
    fontSize: 12,
    color: Palette.textMuted,
    marginBottom: 4,
  },
  statusValue: {
    fontSize: 13,
    color: Palette.textPrimary,
    lineHeight: 19,
    marginBottom: 12,
  },
  idBox: {
    backgroundColor: Palette.background,
    borderRadius: Radius.sm,
    padding: 12,
    gap: 3,
  },
  idLabel: {
    fontSize: 11,
    color: Palette.textMuted,
  },
  idText: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.gold,
    fontVariant: ["tabular-nums"],
  },
  sectionCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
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
  subLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: Palette.textSecondary,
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
  chipActiveGold: {
    backgroundColor: Palette.gold,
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
  chipTextActiveGold: {
    color: Palette.onGold,
    fontWeight: "800",
  },
  primaryButton: {
    backgroundColor: Palette.primary,
    minHeight: 50,
    borderRadius: Radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: Palette.onPrimary,
    fontSize: 14,
    fontWeight: "800",
  },
  goldButton: {
    backgroundColor: Palette.gold,
    minHeight: 50,
    borderRadius: Radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  goldButtonText: {
    color: Palette.onGold,
    fontSize: 14,
    fontWeight: "800",
  },
  secondaryButton: {
    backgroundColor: Palette.surfaceElevated,
    minHeight: 48,
    borderRadius: Radius.md,
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryButtonText: {
    color: Palette.textPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
  dangerOutlineButton: {
    backgroundColor: Palette.dangerSoft,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
    minHeight: 48,
    borderRadius: Radius.md,
    justifyContent: "center",
    alignItems: "center",
  },
  dangerOutlineText: {
    color: Palette.dangerText,
    fontSize: 14,
    fontWeight: "700",
  },
  dailyGrid: {
    flexDirection: "row",
    gap: 8,
  },
  dailyCard: {
    flex: 1,
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
    minHeight: 62,
    justifyContent: "center",
  },
  dailyTime: {
    fontSize: 16,
    fontWeight: "800",
    color: Palette.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  dailySub: {
    fontSize: 11,
    color: Palette.textSecondary,
    marginTop: 2,
  },
  customTimeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  timeInputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
  },
  timeField: {
    flex: 1,
    gap: 6,
  },
  timeFieldLabel: {
    fontSize: 12,
    color: Palette.textMuted,
  },
  timeInput: {
    backgroundColor: Palette.background,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    minHeight: 48,
    color: Palette.textPrimary,
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  timeColon: {
    fontSize: 22,
    fontWeight: "800",
    color: Palette.textSecondary,
    paddingBottom: 12,
  },
  queueHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  refreshText: {
    fontSize: 13,
    fontWeight: "700",
    color: Palette.gold,
  },
  emptyQueueText: {
    fontSize: 13,
    color: Palette.textSecondary,
    lineHeight: 19,
  },
  queueItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    padding: 12,
  },
  queueItemContent: {
    flex: 1,
    gap: 3,
  },
  queueItemTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  queueItemBody: {
    fontSize: 12,
    color: Palette.textSecondary,
  },
  queueItemId: {
    fontSize: 11,
    color: Palette.textMuted,
    fontVariant: ["tabular-nums"],
  },
  miniCancelButton: {
    backgroundColor: Palette.dangerSoft,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: Radius.sm,
    justifyContent: "center",
    alignItems: "center",
  },
  miniCancelText: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.dangerText,
  },
  buttonPressed: {
    opacity: 0.84,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
});
