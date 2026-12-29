/*
====================================================================
TABLE OF CONTENTS
1.1 IMPORTS SECTION
1.2 CONSTANTS & PRESET DATA SECTION
1.3 EXPORT DEFAULT FUNCTION (ETicketScreen)
    2.1 ROUTE PARAMS, STATE & REF SECTION
    2.2 LIFECYCLE EFFECT SECTION (INIT BRIGHTNESS & CLEANUP RESTORE)
    2.3 FUNCTION SECTION (applyBrightness, toggleScanMode, restoreBrightness, shareTicket)
    2.4 MAIN RENDER SECTION
1.4 STYLESHEET SECTION
====================================================================
*/

// 1.1 IMPORTS SECTION
import {
  MaxContentWidth,
  Palette,
  Radius,
  formatRupiah,
} from "@/constants/theme";
import { useAuth } from "@/context/auth";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "@/lib/haptics";
import {
  type SavedTicket,
  loadSavedTickets,
  saveBookedTicket,
} from "@/lib/ticketStorage";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Brightness from "expo-brightness";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

const BARCODE_BAR_WIDTHS = [
  3, 1, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 1, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1, 4,
  1, 2, 3, 1, 2, 4, 1, 3, 2, 1, 3, 1, 4, 2, 1, 2, 3, 1,
];

function formatPercent(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return "-";
  }
  return `${Math.round(value * 100)}%`;
}

function buildSeatHeadline(seatsText: string): string {
  const list = seatsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.length === 0) {
    return "BARIS F • KURSI F4, F5, F6";
  }
  const rows = Array.from(new Set(list.map((s) => s[0])));
  if (rows.length === 1) {
    return `BARIS ${rows[0]} • KURSI ${list.join(", ")}`;
  }
  return `KURSI ${list.join(", ")}`;
}

// 1.3 EXPORT DEFAULT FUNCTION
export default function ETicketScreen() {
  // 2.1 ROUTE PARAMS, STATE & REF SECTION
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const params = useLocalSearchParams<{
    movieTitle?: string;
    movieGenre?: string;
    moviePrice?: string;
    posterUrl?: string;
    format?: string;
    cinemaName?: string;
    cinemaAddress?: string;
    studioName?: string;
    distanceKm?: string;
    showDate?: string;
    showTime?: string;
    seats?: string;
    ticketCount?: string;
    bookingCode?: string;
    orderId?: string;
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
    "Memeriksa sensor kecerahan layar perangkat...",
  );
  const [savedTickets, setSavedTickets] = useState<SavedTicket[]>([]);
  const [activeTicket, setActiveTicket] = useState<SavedTicket | null>(null);

  const initialBrightnessRef = useRef<number | null>(null);
  const hasModifiedBrightnessRef = useRef<boolean>(false);

  const hasRouteTicketParams = Boolean(
    params.movieTitle || params.bookingCode || params.orderId,
  );

  useEffect(() => {
    let isMounted = true;

    async function syncTicketStorage() {
      if (hasRouteTicketParams) {
        const paramSeats = params.seats || "F4, F5, F6";
        const count =
          params.ticketCount ||
          String(
            paramSeats
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean).length || 1,
          );
        const incoming: Omit<SavedTicket, "purchasedAt"> = {
          movieTitle: params.movieTitle || "Spirited Away",
          movieGenre: params.movieGenre || "Animasi • Fantasi",
          moviePrice: params.moviePrice || "150000",
          posterUrl: params.posterUrl || "",
          format: params.format || "IMAX 2D",
          cinemaName: params.cinemaName || "Movimax Dinoyo",
          studioName: params.studioName || "Studio 1",
          cinemaAddress:
            params.cinemaAddress ||
            "Mall Dinoyo City Lt. 3, Jl. MT Haryono, Malang",
          distanceKm: params.distanceKm,
          showDate: params.showDate || "JUM, 29 DES",
          showTime: params.showTime || "18:30",
          seats: paramSeats,
          ticketCount: count,
          bookingCode: params.bookingCode || "SA-9482-10",
          orderId: params.orderId || "CINE-948201",
        };
        const updated = await saveBookedTicket(incoming);
        if (isMounted) {
          setSavedTickets(updated);
          setActiveTicket(updated[0] ?? null);
        }
      } else {
        const existing = await loadSavedTickets();
        if (isMounted) {
          setSavedTickets(existing);
          setActiveTicket(existing[0] ?? null);
        }
      }
    }

    syncTicketStorage();

    return () => {
      isMounted = false;
    };
  }, [
    hasRouteTicketParams,
    params.movieTitle,
    params.movieGenre,
    params.moviePrice,
    params.posterUrl,
    params.format,
    params.cinemaName,
    params.studioName,
    params.cinemaAddress,
    params.distanceKm,
    params.showDate,
    params.showTime,
    params.seats,
    params.ticketCount,
    params.bookingCode,
    params.orderId,
  ]);

  const movieTitle =
    activeTicket?.movieTitle || params.movieTitle || "Spirited Away";
  const format = activeTicket?.format || params.format || "IMAX 2D";
  const moviePrice = activeTicket?.moviePrice || params.moviePrice || "150000";
  const posterUrl = activeTicket?.posterUrl ?? params.posterUrl ?? "";
  const cinemaName =
    activeTicket?.cinemaName || params.cinemaName || "Movimax Dinoyo";
  const studioName = activeTicket?.studioName || params.studioName || "Studio 1";
  const cinemaAddress =
    activeTicket?.cinemaAddress ||
    params.cinemaAddress ||
    "Mall Dinoyo City Lt. 3, Jl. MT Haryono, Malang";
  const distanceKm = activeTicket?.distanceKm || params.distanceKm;
  const showDate = activeTicket?.showDate || params.showDate || "JUM, 29 DES";
  const showTime = activeTicket?.showTime || params.showTime || "18:30";
  const seats = activeTicket?.seats || params.seats || "F4, F5, F6";
  const ticketCount =
    activeTicket?.ticketCount ||
    params.ticketCount ||
    String(
      seats
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean).length || 1,
    );
  const bookingCode =
    activeTicket?.bookingCode || params.bookingCode || "SA-9482-10";
  const orderId = activeTicket?.orderId || params.orderId || "CINE-948201";

  const seatHeadline = useMemo(() => buildSeatHeadline(seats), [seats]);
  const qrPayload = useMemo(
    () =>
      `TIXIFY|${orderId}|${bookingCode}|${movieTitle}|${cinemaName}|${showDate} ${showTime}|${seats}`,
    [orderId, bookingCode, movieTitle, cinemaName, showDate, showTime, seats],
  );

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
            "Kontrol kecerahan layar otomatis hanya aktif pada perangkat Android dan iOS.",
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
          "Aktifkan Mode Scan saat menunjukkan QR Code ke petugas pintu studio.",
        );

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
  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  async function handleShareTicket() {
    await triggerSelectionHaptic();
    try {
      await Share.share({
        message: `E-Tiket Tixify\nFilm: ${movieTitle}\nBioskop: ${cinemaName} (${studioName})\nJadwal: ${showDate}, ${showTime}\nKursi: ${seats}\nKode Booking: ${bookingCode}\nOrder: #${orderId}`,
      });
    } catch {
      // ignore dismissed share dialog
    }
  }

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
        "Silakan uji fitur Mode Scan menggunakan Expo Go di perangkat Android atau iOS.",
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
        "Mode Scan aktif! Layar disetel 100% agar QR & barcode mudah terbaca scanner.",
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
      setStatusMessage("Kecerahan layar dikembalikan ke pengaturan awal.");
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
    <View style={styles.root}>
      <View
        style={[styles.header, { paddingTop: Math.max(insets.top + 8, 16) }]}
      >
        <Pressable
          style={({ pressed }) => [
            styles.headerIconBtn,
            pressed && styles.pressed,
          ]}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.textPrimary} />
        </Pressable>

        <Text style={styles.headerTitle}>E-TIKET SAYA</Text>

        <Pressable
          style={({ pressed }) => [
            styles.headerIconBtn,
            pressed && styles.pressed,
          ]}
          onPress={handleShareTicket}
          accessibilityRole="button"
          accessibilityLabel="Bagikan detail e-tiket"
        >
          <Ionicons
            name="download-outline"
            size={21}
            color={Palette.textPrimary}
          />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 28, 40) },
        ]}
      >
        <View style={styles.column}>
          {savedTickets.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.savedSwitcherRow}
            >
              {savedTickets.map((item) => {
                const isActive = item.orderId === orderId;
                return (
                  <Pressable
                    key={item.orderId}
                    style={[
                      styles.savedChip,
                      isActive && styles.savedChipActive,
                    ]}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setActiveTicket(item);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                  >
                    <Text
                      style={[
                        styles.savedChipTitle,
                        isActive && styles.savedChipTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {item.movieTitle}
                    </Text>
                    <Text
                      style={[
                        styles.savedChipSub,
                        isActive && styles.savedChipTextActive,
                      ]}
                    >
                      {item.seats}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          <View style={styles.ticketCard}>
            <View style={styles.ticketTopSection}>
              <View style={styles.movieSummaryRow}>
                <View style={styles.posterThumb}>
                  {posterUrl ? (
                    <Image
                      source={{ uri: posterUrl }}
                      style={styles.posterImg}
                      contentFit="cover"
                      transition={200}
                    />
                  ) : (
                    <View style={styles.posterPlaceholder}>
                      <Ionicons
                        name="film-outline"
                        size={26}
                        color={Palette.textMuted}
                      />
                    </View>
                  )}
                </View>

                <View style={styles.movieDetails}>
                  <Text style={styles.movieTitle} numberOfLines={2}>
                    {movieTitle.toUpperCase()}
                  </Text>
                  <Text style={styles.cinemaMeta} numberOfLines={1}>
                    {cinemaName.toUpperCase()} • {studioName.toUpperCase()}
                  </Text>
                  <Text style={styles.formatMeta}>
                    {format.toUpperCase()} • SUB INDO
                  </Text>
                </View>
              </View>

              <View style={styles.softDivider} />

              <View style={styles.scheduleBlock}>
                <Text style={styles.showDateText}>
                  {showDate} • {showTime}
                </Text>
                <Text style={styles.seatHighlight}>{seatHeadline}</Text>
                <Text style={styles.ticketMetaLine}>
                  {ticketCount} TIKET • DEWASA • {formatRupiah(moviePrice)}
                </Text>
                {distanceKm ? (
                  <Text style={styles.addressLine}>
                    Jarak {distanceKm} km • {cinemaAddress}
                  </Text>
                ) : (
                  <Text style={styles.addressLine} numberOfLines={1}>
                    {cinemaAddress}
                  </Text>
                )}
              </View>

              <View style={styles.orderRow}>
                <Text style={styles.orderIdText}>ORDER #{orderId}</Text>
                <View style={styles.confirmedBadge}>
                  <Ionicons name="ticket" size={12} color={Palette.onGold} />
                  <Text style={styles.confirmedText}>TERKONFIRMASI</Text>
                </View>
              </View>
            </View>

            <View style={styles.perforationRow} accessible={false}>
              <View style={styles.notchLeft} />
              <View style={styles.dashedLine} />
              <View style={styles.notchRight} />
            </View>

            <View style={styles.ticketBottomSection}>
              <View style={styles.qrFrame}>
                <QRCode
                  value={qrPayload}
                  size={148}
                  color={Palette.background}
                  backgroundColor={Palette.white}
                />
              </View>

              <Text style={styles.scanInstruction}>
                PINDAI DI PINTU MASUK STUDIO
              </Text>
              <Text style={styles.bookingCodeText}>
                Kode Booking: {bookingCode}
              </Text>

              <View
                style={styles.barcodeRow}
                accessibilityLabel={`Barcode kode booking ${bookingCode}`}
              >
                {BARCODE_BAR_WIDTHS.map((width, index) => (
                  <View
                    key={`${width}-${index}`}
                    style={[
                      styles.barcodeBar,
                      {
                        width,
                        opacity: index % 2 === 0 ? 0.92 : 0,
                      },
                    ]}
                  />
                ))}
              </View>

              <Text style={styles.arrivalNote}>
                Harap tiba 15 menit sebelum jam tayang dimulai
              </Text>
              <Text style={styles.ownerNote}>
                Pemilik: {user?.email ?? "Pengguna Tixify"}
              </Text>
            </View>
          </View>

          <View style={styles.scanControlCard}>
            <View style={styles.scanHeaderRow}>
              <View style={styles.scanTitleRow}>
                <Ionicons
                  name={isScanMode ? "sunny" : "sunny-outline"}
                  size={19}
                  color={isScanMode ? Palette.gold : Palette.textPrimary}
                />
                <Text style={styles.scanTitle}>Mode Scan Kecerahan Layar</Text>
              </View>
              <Text style={styles.scanPercentValue}>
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

            <Text style={styles.scanStatusText}>{statusMessage}</Text>

            <View style={styles.metricInlineRow}>
              <Text style={styles.metricMini}>
                Sensor: {isAvailable ? "Aktif" : "Web/Simulasi"}
              </Text>
              <Text style={styles.metricMini}>
                Awal: {formatPercent(initialBrightness)}
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.scanCtaButton,
                isScanMode && styles.scanCtaActive,
                pressed && styles.pressed,
              ]}
              onPress={toggleScanMode}
              accessibilityRole="button"
              accessibilityLabel={
                isScanMode
                  ? "Matikan mode scan dan kembalikan kecerahan"
                  : "Aktifkan mode scan 100 persen"
              }
            >
              <Ionicons
                name={isScanMode ? "contrast-outline" : "scan-outline"}
                size={18}
                color={isScanMode ? Palette.onGold : Palette.onPrimary}
              />
              <Text
                style={[
                  styles.scanCtaText,
                  isScanMode && styles.scanCtaTextActive,
                ]}
              >
                {isScanMode ? "Matikan Mode Scan" : "Aktifkan Mode Scan (100%)"}
              </Text>
            </Pressable>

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
                      pressed && styles.pressed,
                    ]}
                    onPress={() =>
                      applyBrightnessPreset(preset.value, preset.subtitle)
                    }
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text
                      style={[
                        styles.presetLabel,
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

            <Pressable
              style={({ pressed }) => [
                styles.restoreBtn,
                pressed && styles.pressed,
              ]}
              onPress={restoreBrightness}
              accessibilityRole="button"
            >
              <Text style={styles.restoreBtnText}>
                Kembalikan Kecerahan Sistem Awal
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// 1.4 STYLESHEET SECTION
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  headerIconBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 1.6,
    color: Palette.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  column: {
    width: "100%",
    maxWidth: Math.min(MaxContentWidth, 480),
    alignSelf: "center",
    gap: 18,
  },
  savedSwitcherRow: {
    gap: 8,
    paddingBottom: 2,
  },
  savedChip: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 48,
    maxWidth: 190,
    justifyContent: "center",
  },
  savedChipActive: {
    backgroundColor: Palette.primary,
  },
  savedChipTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  savedChipSub: {
    fontSize: 11,
    color: Palette.gold,
    fontWeight: "600",
    marginTop: 2,
  },
  savedChipTextActive: {
    color: Palette.onPrimary,
  },
  ticketCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.xl,
    overflow: "hidden",
  },
  ticketTopSection: {
    padding: 20,
    paddingBottom: 18,
  },
  movieSummaryRow: {
    flexDirection: "row",
    gap: 14,
    alignItems: "center",
  },
  posterThumb: {
    width: 60,
    height: 84,
    borderRadius: Radius.sm,
    overflow: "hidden",
    backgroundColor: Palette.surfaceElevated,
  },
  posterImg: {
    width: "100%",
    height: "100%",
  },
  posterPlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  movieDetails: {
    flex: 1,
    gap: 4,
  },
  movieTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: Palette.textPrimary,
    letterSpacing: 0.2,
  },
  cinemaMeta: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.textSecondary,
    letterSpacing: 0.4,
  },
  formatMeta: {
    fontSize: 11,
    fontWeight: "600",
    color: Palette.textMuted,
    letterSpacing: 0.5,
  },
  softDivider: {
    height: 1,
    backgroundColor: Palette.border,
    marginVertical: 16,
  },
  scheduleBlock: {
    gap: 5,
    marginBottom: 16,
  },
  showDateText: {
    fontSize: 14,
    fontWeight: "800",
    color: Palette.textPrimary,
    letterSpacing: 0.5,
    fontVariant: ["tabular-nums"],
  },
  seatHighlight: {
    fontSize: 15,
    fontWeight: "800",
    color: Palette.gold,
    letterSpacing: 0.4,
    fontVariant: ["tabular-nums"],
  },
  ticketMetaLine: {
    fontSize: 12,
    fontWeight: "600",
    color: Palette.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  addressLine: {
    fontSize: 12,
    color: Palette.textMuted,
    marginTop: 2,
  },
  orderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  orderIdText: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.textSecondary,
    letterSpacing: 0.6,
    fontVariant: ["tabular-nums"],
  },
  confirmedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Palette.gold,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.xs,
  },
  confirmedText: {
    fontSize: 11,
    fontWeight: "900",
    color: Palette.onGold,
    letterSpacing: 0.6,
  },
  perforationRow: {
    height: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  notchLeft: {
    width: 14,
    height: 28,
    borderTopRightRadius: 14,
    borderBottomRightRadius: 14,
    backgroundColor: Palette.background,
  },
  dashedLine: {
    flex: 1,
    marginHorizontal: 10,
    borderBottomWidth: 1.5,
    borderStyle: "dashed",
    borderColor: Palette.border,
  },
  notchRight: {
    width: 14,
    height: 28,
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
    backgroundColor: Palette.background,
  },
  ticketBottomSection: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 22,
    alignItems: "center",
  },
  qrFrame: {
    backgroundColor: Palette.white,
    padding: 14,
    borderRadius: Radius.md,
    marginBottom: 16,
  },
  scanInstruction: {
    fontSize: 13,
    fontWeight: "800",
    color: Palette.textPrimary,
    letterSpacing: 0.9,
    marginBottom: 4,
  },
  bookingCodeText: {
    fontSize: 13,
    fontWeight: "600",
    color: Palette.textSecondary,
    fontVariant: ["tabular-nums"],
    marginBottom: 16,
  },
  barcodeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 46,
    width: "100%",
    marginBottom: 14,
  },
  barcodeBar: {
    height: "100%",
    backgroundColor: Palette.textPrimary,
    marginHorizontal: 1,
    borderRadius: 0.5,
  },
  arrivalNote: {
    fontSize: 12,
    color: Palette.textSecondary,
    textAlign: "center",
  },
  ownerNote: {
    fontSize: 11,
    color: Palette.textMuted,
    marginTop: 4,
    textAlign: "center",
  },
  scanControlCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 18,
    gap: 12,
  },
  scanHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  scanTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  scanTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  scanPercentValue: {
    fontSize: 15,
    fontWeight: "800",
    color: Palette.gold,
    fontVariant: ["tabular-nums"],
  },
  progressTrack: {
    height: 8,
    backgroundColor: Palette.background,
    borderRadius: Radius.pill,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: Palette.gold,
    borderRadius: Radius.pill,
  },
  scanStatusText: {
    fontSize: 13,
    color: Palette.textSecondary,
    lineHeight: 19,
  },
  metricInlineRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  metricMini: {
    fontSize: 12,
    color: Palette.textMuted,
    fontVariant: ["tabular-nums"],
  },
  scanCtaButton: {
    backgroundColor: Palette.primary,
    minHeight: 50,
    borderRadius: Radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  scanCtaActive: {
    backgroundColor: Palette.gold,
  },
  scanCtaText: {
    color: Palette.onPrimary,
    fontSize: 14,
    fontWeight: "800",
  },
  scanCtaTextActive: {
    color: Palette.onGold,
  },
  presetRow: {
    flexDirection: "row",
    gap: 8,
  },
  presetChip: {
    flex: 1,
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    paddingVertical: 11,
    paddingHorizontal: 6,
    alignItems: "center",
    minHeight: 54,
    justifyContent: "center",
  },
  presetChipActive: {
    backgroundColor: Palette.primary,
  },
  presetLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: Palette.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  presetSub: {
    fontSize: 11,
    color: Palette.textSecondary,
    marginTop: 2,
  },
  presetTextActive: {
    color: Palette.onPrimary,
  },
  restoreBtn: {
    backgroundColor: Palette.surfaceElevated,
    minHeight: 46,
    borderRadius: Radius.md,
    justifyContent: "center",
    alignItems: "center",
  },
  restoreBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  pressed: {
    opacity: 0.82,
  },
});
