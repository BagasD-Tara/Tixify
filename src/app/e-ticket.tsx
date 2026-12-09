/*
====================================================================
TABLE OF CONTENTS
1.1 IMPORTS SECTION
1.2 CONSTANTS & PRESET DATA SECTION
1.3 EXPORT DEFAULT FUNCTION (ETicketScreen)
    2.1 ROUTE PARAMS, STATE & REF SECTION
    2.2 LIFECYCLE EFFECT SECTION (INIT BRIGHTNESS & CLEANUP RESTORE)
    2.3 FUNCTION SECTION (applyBrightness, toggleScanMode, restoreBrightness)
    2.4 MAIN RENDER SECTION
        3.1 MAIN CONTAINER & HEADER
        4.1 E-TICKET DIGITAL CARD & BARCODE VISUAL
        4.2 BRIGHTNESS HARDWARE TELEMETRY CARD
        4.3 SCAN MODE TOGGLE & PRESET CONTROLS
        4.4 RESTORE BRIGHTNESS BUTTON
1.4 STYLESHEET SECTION
====================================================================
*/

// 1.1 IMPORTS SECTION
import { useAuth } from "@/context/auth";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "@/lib/haptics";
import * as Brightness from "expo-brightness";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

// 1.2 CONSTANTS & PRESET DATA SECTION
interface BrightnessPreset {
  id: string;
  label: string;
  subtitle: string;
  value: number;
}

const BRIGHTNESS_PRESETS: BrightnessPreset[] = [
  { id: "theater", label: "30%", subtitle: "Gelap Teater", value: 0.3 },
  { id: "normal", label: "60%", subtitle: "Normal", value: 0.6 },
  { id: "scan", label: "100%", subtitle: "Mode Scan", value: 1.0 },
];

// Pola lebar batang barcode visual untuk simulasi e-ticket bioskop
const BARCODE_BAR_WIDTHS = [
  3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1, 4,
  1, 2, 3, 1, 2, 4, 1, 3, 2, 1, 3, 1, 4, 2,
];

function formatPercent(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return "-";
  }
  return `${Math.round(value * 100)}%`;
}

// 1.3 EXPORT DEFAULT FUNCTION
export default function ETicketScreen() {
  // 2.1 ROUTE PARAMS, STATE & REF SECTION
  const { user } = useAuth();
  const params = useLocalSearchParams<{
    movieTitle?: string;
    movieGenre?: string;
    moviePrice?: string;
    cinemaName?: string;
    cinemaAddress?: string;
    distanceKm?: string;
  }>();

  const [isAvailable, setIsAvailable] = useState<boolean>(false);
  const [initialBrightness, setInitialBrightness] = useState<number | null>(
    null,
  );
  const [currentBrightness, setCurrentBrightness] = useState<number | null>(
    null,
  );
  const [isScanMode, setIsScanMode] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    "Memeriksa ketersediaan sensor kecerahan layar...",
  );

  // Ref menyimpan kecerahan awal agar fungsi cleanup unmount tetap mendapat nilai terbaru
  const initialBrightnessRef = useRef<number | null>(null);
  const hasModifiedBrightnessRef = useRef<boolean>(false);

  const movieTitle = params.movieTitle || "Spirited Away";
  const movieGenre = params.movieGenre || "Animation";
  const moviePrice = params.moviePrice || "50000";
  const cinemaName = params.cinemaName || "Movimax Dinoyo";
  const cinemaAddress =
    params.cinemaAddress || "Mall Dinoyo City Lt. 3, Jl. MT Haryono, Malang";
  const distanceKm = params.distanceKm;

  // 2.2 LIFECYCLE EFFECT SECTION (INIT BRIGHTNESS & CLEANUP RESTORE)
  useEffect(() => {
    let isMounted = true;
    let subscription: { remove: () => void } | null = null;

    async function initBrightness() {
      try {
        const available = await Brightness.isAvailableAsync();
        if (!isMounted) {
          return;
        }

        setIsAvailable(available);

        if (!available) {
          setStatusMessage(
            "API expo-brightness hanya aktif pada perangkat Android dan iOS.",
          );
          return;
        }

        const brightnessNow = await Brightness.getBrightnessAsync();
        if (!isMounted) {
          return;
        }

        initialBrightnessRef.current = brightnessNow;
        setInitialBrightness(brightnessNow);
        setCurrentBrightness(brightnessNow);
        setStatusMessage(
          "Siap digunakan. Aktifkan Mode Scan saat menunjukkan tiket ke petugas.",
        );

        // Pada iOS, dengarkan perubahan kecerahan dari Control Center secara real-time
        if (Platform.OS === "ios") {
          subscription = Brightness.addBrightnessListener((event) => {
            setCurrentBrightness(event.brightness);
            setIsScanMode(event.brightness >= 0.98);
          });
        }
      } catch (error) {
        if (isMounted) {
          const message =
            error instanceof Error
              ? error.message
              : "Gagal membaca kecerahan layar perangkat.";
          setStatusMessage(message);
        }
      }
    }

    initBrightness();

    // Cleanup otomatis: kembalikan kecerahan layar ketika pengguna keluar dari layar E-Ticket
    return () => {
      isMounted = false;
      subscription?.remove();

      if (hasModifiedBrightnessRef.current) {
        if (Platform.OS === "android") {
          Brightness.restoreSystemBrightnessAsync().catch(() => {});
        } else if (
          Platform.OS === "ios" &&
          initialBrightnessRef.current !== null
        ) {
          Brightness.setBrightnessAsync(initialBrightnessRef.current).catch(
            () => {},
          );
        }
      }
    };
  }, []);

  // 2.3 FUNCTION SECTION
  async function applyBrightnessPreset(targetValue: number, label: string) {
    await triggerSelectionHaptic();

    if (!isAvailable) {
      Alert.alert(
        "Tidak Tersedia",
        "Kontrol kecerahan layar hanya berjalan di perangkat Android atau iOS.",
      );
      return;
    }

    try {
      const clampedValue = Math.min(1, Math.max(0.05, targetValue));
      await Brightness.setBrightnessAsync(clampedValue);
      hasModifiedBrightnessRef.current = true;
      setCurrentBrightness(clampedValue);
      setIsScanMode(clampedValue >= 0.98);
      setStatusMessage(
        `Kecerahan layar diatur ke ${Math.round(clampedValue * 100)}% (${label}).`,
      );
    } catch (error) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      const message =
        error instanceof Error
          ? error.message
          : "Gagal mengubah kecerahan layar.";
      setStatusMessage(message);
      Alert.alert("Gagal Mengubah Kecerahan", message);
    }
  }

  async function toggleScanMode() {
    if (!isAvailable) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(
        "Perangkat Tidak Mendukung",
        "Silakan uji fitur Mode Scan (expo-brightness) menggunakan Expo Go di Android atau iOS.",
      );
      return;
    }

    if (isScanMode) {
      await restoreBrightness();
      return;
    }

    try {
      await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Heavy);
      await Brightness.setBrightnessAsync(1.0);
      hasModifiedBrightnessRef.current = true;
      setCurrentBrightness(1.0);
      setIsScanMode(true);
      setStatusMessage(
        "Mode Scan aktif! Layar disetel ke 100% agar barcode mudah terbaca scanner bioskop.",
      );
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      const message =
        error instanceof Error
          ? error.message
          : "Gagal mengaktifkan Mode Scan.";
      setStatusMessage(message);
    }
  }

  async function restoreBrightness() {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Light);

    if (!isAvailable) {
      return;
    }

    try {
      if (Platform.OS === "android") {
        await Brightness.restoreSystemBrightnessAsync();
        const restoredValue = await Brightness.getBrightnessAsync();
        setCurrentBrightness(restoredValue);
      } else if (initialBrightnessRef.current !== null) {
        await Brightness.setBrightnessAsync(initialBrightnessRef.current);
        setCurrentBrightness(initialBrightnessRef.current);
      }

      hasModifiedBrightnessRef.current = false;
      setIsScanMode(false);
      setStatusMessage("Kecerahan layar telah dikembalikan ke pengaturan awal.");
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      const message =
        error instanceof Error
          ? error.message
          : "Gagal mengembalikan kecerahan awal.";
      setStatusMessage(message);
    }
  }

  const brightnessPercentWidth =
    currentBrightness !== null
      ? Math.min(100, Math.max(0, Math.round(currentBrightness * 100)))
      : 0;

  // 2.4 MAIN RENDER SECTION
  return (
    // 3.1 MAIN CONTAINER & HEADER
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.title}>E-Ticket &amp; Mode Scan</Text>
        <Text style={styles.subtitle}>
          Atur kecerahan layar perangkat melalui expo-brightness dan rasakan
          umpan balik taktil expo-haptics saat validasi tiket.
        </Text>

        {/* 4.1 E-TICKET DIGITAL CARD & BARCODE VISUAL */}
        <View style={styles.ticketCard}>
          <View style={styles.ticketTopRow}>
            <Text style={styles.ticketBrand}>TIXIFY PASS</Text>
            <View
              style={[
                styles.modeBadge,
                isScanMode ? styles.modeBadgeActive : styles.modeBadgeIdle,
              ]}
            >
              <Text
                style={[
                  styles.modeBadgeText,
                  isScanMode
                    ? styles.modeBadgeTextActive
                    : styles.modeBadgeTextIdle,
                ]}
              >
                {isScanMode ? "SCAN MODE 100%" : "MODE NORMAL"}
              </Text>
            </View>
          </View>

          <Text style={styles.movieTitle}>{movieTitle}</Text>
          <Text style={styles.movieGenre}>{movieGenre}</Text>

          <View style={styles.ticketDivider} />

          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Bioskop</Text>
              <Text style={styles.infoValue}>{cinemaName}</Text>
              {distanceKm ? (
                <Text style={styles.infoSubValue}>Jarak: {distanceKm} km</Text>
              ) : null}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Harga Tiket</Text>
              <Text style={styles.infoValue}>Rp {moviePrice}</Text>
              <Text style={styles.infoSubValue}>Studio 2 • Kursi C7</Text>
            </View>
          </View>

          <Text style={styles.addressText}>{cinemaAddress}</Text>
          <Text style={styles.ownerText}>
            Pemilik Tiket: {user?.email ?? "Pengguna Tixify"}
          </Text>

          {/* Area Barcode Kontras Tinggi */}
          <View style={styles.barcodeContainer}>
            <View style={styles.barcodeBars}>
              {BARCODE_BAR_WIDTHS.map((width, index) => (
                <View
                  key={`${width}-${index}`}
                  style={[
                    styles.barcodeBar,
                    {
                      width,
                      backgroundColor: index % 2 === 0 ? "#0f172a" : "#ffffff",
                    },
                  ]}
                />
              ))}
            </View>
            <Text style={styles.bookingCode}>TIX-2026-0842-MLG</Text>
          </View>
        </View>

        {/* 4.2 BRIGHTNESS HARDWARE TELEMETRY CARD */}
        <View style={styles.telemetryCard}>
          <Text style={styles.sectionTitle}>Kontrol Kecerahan Perangkat</Text>

          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Status API</Text>
            <Text style={styles.metricValue}>
              {isAvailable ? "Tersedia (Native)" : "Tidak Tersedia"}
            </Text>
          </View>

          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Kecerahan Awal</Text>
            <Text style={styles.metricValue}>
              {formatPercent(initialBrightness)}
            </Text>
          </View>

          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Kecerahan Saat Ini</Text>
            <Text style={[styles.metricValue, styles.highlightValue]}>
              {formatPercent(currentBrightness)}
            </Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${brightnessPercentWidth}%` },
              ]}
            />
          </View>

          <Text style={styles.statusMessage}>{statusMessage}</Text>
        </View>

        {/* 4.3 SCAN MODE TOGGLE & PRESET CONTROLS */}
        <Pressable
          style={({ pressed }) => [
            styles.scanButton,
            isScanMode && styles.scanButtonActive,
            pressed && styles.buttonPressed,
          ]}
          onPress={toggleScanMode}
        >
          <Text style={styles.scanButtonText}>
            {isScanMode
              ? "Matikan Mode Scan & Kembalikan Kecerahan"
              : "Aktifkan Mode Scan (Kecerahan 100%)"}
          </Text>
        </Pressable>

        <Text style={styles.presetHeading}>Preset Kecerahan Cepat</Text>
        <View style={styles.presetRow}>
          {BRIGHTNESS_PRESETS.map((preset) => {
            const isSelected =
              currentBrightness !== null &&
              Math.abs(currentBrightness - preset.value) < 0.06;

            return (
              <Pressable
                key={preset.id}
                style={({ pressed }) => [
                  styles.presetChip,
                  isSelected && styles.presetChipActive,
                  pressed && styles.buttonPressed,
                ]}
                onPress={() =>
                  applyBrightnessPreset(preset.value, preset.subtitle)
                }
              >
                <Text
                  style={[
                    styles.presetPercent,
                    isSelected && styles.presetTextActive,
                  ]}
                >
                  {preset.label}
                </Text>
                <Text
                  style={[
                    styles.presetSub,
                    isSelected && styles.presetTextActive,
                  ]}
                >
                  {preset.subtitle}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* 4.4 RESTORE BRIGHTNESS BUTTON */}
        <Pressable
          style={({ pressed }) => [
            styles.restoreButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={restoreBrightness}
        >
          <Text style={styles.restoreButtonText}>
            Kembalikan Kecerahan Sistem Awal
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

// 1.4 STYLESHEET SECTION
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 36,
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    color: "#f8fafc",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: "#94a3b8",
    lineHeight: 20,
    marginBottom: 18,
  },
  ticketCard: {
    backgroundColor: "#1e293b",
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: "#dd0f99",
    marginBottom: 16,
  },
  ticketTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  ticketBrand: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.5,
    color: "#38bdf8",
  },
  modeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  modeBadgeActive: {
    backgroundColor: "#e9a40e",
  },
  modeBadgeIdle: {
    backgroundColor: "#334155",
  },
  modeBadgeText: {
    fontSize: 11,
    fontWeight: "bold",
  },
  modeBadgeTextActive: {
    color: "#0f172a",
  },
  modeBadgeTextIdle: {
    color: "#f8fafc",
  },
  movieTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#22e409",
    marginBottom: 4,
  },
  movieGenre: {
    fontSize: 13,
    color: "#94a3b8",
    marginBottom: 14,
  },
  ticketDivider: {
    height: 1,
    backgroundColor: "#334155",
    marginBottom: 14,
  },
  infoGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 10,
  },
  infoItem: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: "#94a3b8",
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#f8fafc",
  },
  infoSubValue: {
    fontSize: 12,
    color: "#38bdf8",
    marginTop: 2,
  },
  addressText: {
    fontSize: 12,
    color: "#cbd5e1",
    marginBottom: 4,
  },
  ownerText: {
    fontSize: 12,
    color: "#94a3b8",
    marginBottom: 14,
  },
  barcodeContainer: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  barcodeBars: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 62,
    marginBottom: 8,
  },
  barcodeBar: {
    height: "100%",
    marginHorizontal: 1,
  },
  bookingCode: {
    fontSize: 14,
    fontWeight: "bold",
    letterSpacing: 2,
    color: "#0f172a",
  },
  telemetryCard: {
    backgroundColor: "#1e293b",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#f8fafc",
    marginBottom: 10,
  },
  metricRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  metricLabel: {
    fontSize: 13,
    color: "#94a3b8",
  },
  metricValue: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#f8fafc",
  },
  highlightValue: {
    color: "#e9a40e",
  },
  progressTrack: {
    height: 10,
    backgroundColor: "#0f172a",
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 10,
    marginBottom: 10,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#e9a40e",
    borderRadius: 999,
  },
  statusMessage: {
    fontSize: 12,
    color: "#cbd5e1",
    lineHeight: 18,
  },
  scanButton: {
    backgroundColor: "#e9a40e",
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 18,
  },
  scanButtonActive: {
    backgroundColor: "#38bdf8",
  },
  scanButtonText: {
    color: "#0f172a",
    fontSize: 15,
    fontWeight: "bold",
  },
  buttonPressed: {
    opacity: 0.85,
  },
  presetHeading: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#f8fafc",
    marginBottom: 10,
  },
  presetRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  presetChip: {
    flex: 1,
    backgroundColor: "#1e293b",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#334155",
  },
  presetChipActive: {
    backgroundColor: "#38bdf8",
    borderColor: "#38bdf8",
  },
  presetPercent: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#f8fafc",
  },
  presetSub: {
    fontSize: 11,
    color: "#94a3b8",
    marginTop: 2,
  },
  presetTextActive: {
    color: "#0f172a",
  },
  restoreButton: {
    backgroundColor: "#1e293b",
    borderWidth: 1,
    borderColor: "#475569",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  restoreButtonText: {
    color: "#f8fafc",
    fontSize: 14,
    fontWeight: "bold",
  },
});
