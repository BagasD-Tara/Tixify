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
import { generateBookingCode } from "@/lib/movies";
import { saveBookedTicket } from "@/lib/ticketStorage";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from "react-native-svg";

const ROWS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"] as const;
const SEATS_PER_ROW = 10;
const MAX_SELECTABLE_SEATS = 8;

function buildOccupiedSeatSet(seedText: string): Set<string> {
  const occupied = new Set<string>();
  let hash = 17;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash * 31 + seedText.charCodeAt(i)) % 997;
  }

  ROWS.forEach((row, rIdx) => {
    for (let col = 1; col <= SEATS_PER_ROW; col += 1) {
      // Pastikan baris F tengah tetap lega sebagai kursi favorit
      if (row === "F" && col >= 3 && col <= 8) {
        continue;
      }
      const weight = (hash + rIdx * 13 + col * 7) % 19;
      if (weight === 0 || weight === 5 || weight === 11) {
        occupied.add(`${row}${col}`);
      }
    }
  });

  return occupied;
}

function summarizeSelectedSeats(seats: string[]): string {
  if (seats.length === 0) {
    return "Belum ada kursi dipilih";
  }

  const sorted = [...seats].sort((a, b) => {
    const rowA = a[0];
    const rowB = b[0];
    if (rowA !== rowB) {
      return rowA.localeCompare(rowB);
    }
    return Number(a.slice(1)) - Number(b.slice(1));
  });

  const rows = Array.from(new Set(sorted.map((s) => s[0])));
  if (rows.length === 1) {
    return `Baris ${rows[0]} (${sorted.join(", ")})`;
  }
  return `Kursi ${sorted.join(", ")}`;
}

function CinemaScreenArc({ width }: { width: number }) {
  const safeWidth = Math.max(260, Math.min(width, 460));
  const arcStart = 18;
  const arcEnd = safeWidth - 18;
  const midX = safeWidth / 2;

  return (
    <View style={styles.screenContainer} accessible={false}>
      <Svg width={safeWidth} height={74} viewBox={`0 0 ${safeWidth} 74`}>
        <Defs>
          <SvgLinearGradient id="screenBeam" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={Palette.white} stopOpacity="0.2" />
            <Stop offset="65%" stopColor={Palette.white} stopOpacity="0.04" />
            <Stop offset="100%" stopColor={Palette.background} stopOpacity="0" />
          </SvgLinearGradient>
        </Defs>
        <Path
          d={`M ${arcStart} 26 Q ${midX} 4 ${arcEnd} 26 L ${arcEnd - 16} 72 L ${arcStart + 16} 72 Z`}
          fill="url(#screenBeam)"
        />
        <Path
          d={`M ${arcStart} 26 Q ${midX} 4 ${arcEnd} 26`}
          stroke={Palette.textPrimary}
          strokeWidth={4.5}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <Text style={styles.screenLabel}>LAYAR BIOSKOP</Text>
    </View>
  );
}

export default function SeatSelectionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { user } = useAuth();

  const params = useLocalSearchParams<{
    movieId?: string;
    movieTitle?: string;
    movieGenre?: string;
    moviePrice?: string;
    posterUrl?: string;
    format?: string;
    cinemaName?: string;
    cinemaAddress?: string;
    studioName?: string;
    showDate?: string;
    showTime?: string;
  }>();

  const movieTitle = params.movieTitle || "Spirited Away";
  const movieGenre = params.movieGenre || "Animasi • Fantasi";
  const unitPrice = Number(params.moviePrice) || 50000;
  const posterUrl = params.posterUrl || "";
  const format = params.format || "IMAX 2D";
  const cinemaName = params.cinemaName || "Movimax Dinoyo";
  const cinemaAddress =
    params.cinemaAddress || "Mall Dinoyo City Lt. 3, Jl. MT Haryono, Malang";
  const studioName = params.studioName || "Studio 1 (IMAX)";
  const showDate = params.showDate || "JUM, 29 DES";
  const showTime = params.showTime || "18:30";

  const occupiedSeats = useMemo(
    () => buildOccupiedSeatSet(`${movieTitle}-${showDate}-${showTime}`),
    [movieTitle, showDate, showTime],
  );

  const [selectedSeats, setSelectedSeats] = useState<string[]>([
    "F4",
    "F5",
    "F6",
  ]);

  const contentWidth = Math.min(windowWidth - 32, MaxContentWidth - 32);
  const seatSize = Math.max(20, Math.min(30, Math.floor((contentWidth - 88) / 10)));
  const seatHeight = Math.round(seatSize * 0.92);

  const totalPrice = selectedSeats.length * unitPrice;
  const seatSummary = useMemo(
    () => summarizeSelectedSeats(selectedSeats),
    [selectedSeats],
  );

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const handleToggleSeat = async (seatId: string) => {
    if (occupiedSeats.has(seatId)) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    if (selectedSeats.includes(seatId)) {
      await triggerSelectionHaptic();
      setSelectedSeats((prev) => prev.filter((item) => item !== seatId));
      return;
    }

    if (selectedSeats.length >= MAX_SELECTABLE_SEATS) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(
        "Batas Maksimal Kursi",
        `Anda dapat memilih hingga ${MAX_SELECTABLE_SEATS} kursi dalam satu transaksi.`,
      );
      return;
    }

    await triggerSelectionHaptic();
    setSelectedSeats((prev) => [...prev, seatId]);
  };

  const handleCheckout = async () => {
    if (selectedSeats.length === 0) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(
        "Pilih Kursi Terlebih Dahulu",
        "Silakan pilih minimal satu kursi yang tersedia di peta studio.",
      );
      return;
    }

    if (!user?.id) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "Sesi Tidak Ditemukan",
        "Silakan masuk kembali sebelum menyelesaikan pemesanan tiket.",
      );
      return;
    }

    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Heavy);

    const sortedSeats = [...selectedSeats].sort((a, b) => {
      if (a[0] !== b[0]) {
        return a[0].localeCompare(b[0]);
      }
      return Number(a.slice(1)) - Number(b.slice(1));
    });

    const bookingCode = generateBookingCode(movieTitle, sortedSeats);
    const uniqueSuffix = Date.now().toString().slice(-4);
    const orderId = `CINE-${bookingCode.replace(/[^0-9]/g, "").slice(0, 4).padEnd(4, "1")}-${uniqueSuffix}`;

    const ticketPayload = {
      movieTitle,
      movieGenre,
      moviePrice: String(totalPrice),
      unitPrice: String(unitPrice),
      posterUrl,
      format,
      cinemaName,
      cinemaAddress,
      studioName,
      showDate,
      showTime,
      seats: sortedSeats.join(", "),
      ticketCount: String(sortedSeats.length),
      bookingCode,
      orderId,
    };

    await saveBookedTicket(user.id, ticketPayload);

    router.push({
      pathname: "/e-ticket",
      params: { orderId },
    });
  };

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top + 8, 16) },
        ]}
      >
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke detail film"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.textPrimary} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {movieTitle.toUpperCase()}
          </Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {studioName} • {showDate}, {showTime}
          </Text>
        </View>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 150, 170) },
        ]}
      >
        <View style={styles.centerColumn}>
          <CinemaScreenArc width={contentWidth} />

          <View style={styles.legendCard}>
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: Palette.primary }]}
              />
              <Text style={styles.legendText}>Dipilih</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: Palette.seatAvailableBack },
                ]}
              />
              <Text style={styles.legendText}>Tersedia</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  {
                    backgroundColor: Palette.seatOccupied,
                    borderWidth: 1,
                    borderColor: Palette.border,
                  },
                ]}
              />
              <Text style={styles.legendText}>Terisi</Text>
            </View>
          </View>

          <View style={styles.seatGrid}>
            {ROWS.map((row) => (
              <View key={row} style={styles.seatRow}>
                <Text style={styles.rowLabel}>{row}</Text>

                <View style={styles.seatRowBlocks}>
                  <View style={styles.seatBlock}>
                    {[1, 2].map((col) => {
                      const seatId = `${row}${col}`;
                      const isOccupied = occupiedSeats.has(seatId);
                      const isSelected = selectedSeats.includes(seatId);
                      return (
                        <SeatButton
                          key={seatId}
                          seatId={seatId}
                          size={seatSize}
                          height={seatHeight}
                          isOccupied={isOccupied}
                          isSelected={isSelected}
                          onPress={() => handleToggleSeat(seatId)}
                        />
                      );
                    })}
                  </View>

                  <View style={styles.aisleGap} />

                  <View style={styles.seatBlock}>
                    {[3, 4, 5, 6, 7, 8].map((col) => {
                      const seatId = `${row}${col}`;
                      const isOccupied = occupiedSeats.has(seatId);
                      const isSelected = selectedSeats.includes(seatId);
                      return (
                        <SeatButton
                          key={seatId}
                          seatId={seatId}
                          size={seatSize}
                          height={seatHeight}
                          isOccupied={isOccupied}
                          isSelected={isSelected}
                          onPress={() => handleToggleSeat(seatId)}
                        />
                      );
                    })}
                  </View>

                  <View style={styles.aisleGap} />

                  <View style={styles.seatBlock}>
                    {[9, 10].map((col) => {
                      const seatId = `${row}${col}`;
                      const isOccupied = occupiedSeats.has(seatId);
                      const isSelected = selectedSeats.includes(seatId);
                      return (
                        <SeatButton
                          key={seatId}
                          seatId={seatId}
                          size={seatSize}
                          height={seatHeight}
                          isOccupied={isOccupied}
                          isSelected={isSelected}
                          onPress={() => handleToggleSeat(seatId)}
                        />
                      );
                    })}
                  </View>
                </View>

                <Text style={styles.rowLabel}>{row}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.seatHint}>
            Ketuk kursi untuk memilih atau membatalkan (maks.{" "}
            {MAX_SELECTABLE_SEATS} kursi).
          </Text>
        </View>
      </ScrollView>

      <View
        style={[
          styles.checkoutDock,
          { paddingBottom: Math.max(insets.bottom + 14, 20) },
        ]}
      >
        <View style={styles.checkoutInner}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryLeft}>
              <Text style={styles.summaryCount}>
                {selectedSeats.length > 0
                  ? `${selectedSeats.length} Tiket`
                  : "0 Tiket"}
              </Text>
              <Text style={styles.summarySeats} numberOfLines={1}>
                {seatSummary}
              </Text>
            </View>
            <Text style={styles.summaryTotal}>{formatRupiah(totalPrice)}</Text>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.checkoutButton,
              selectedSeats.length === 0 && styles.checkoutButtonDisabled,
              pressed && selectedSeats.length > 0 && styles.checkoutPressed,
            ]}
            onPress={handleCheckout}
            disabled={selectedSeats.length === 0}
            accessibilityRole="button"
            accessibilityLabel={`Lanjut ke e-tiket total ${formatRupiah(totalPrice)}`}
          >
            <Text style={styles.checkoutButtonText}>
              {selectedSeats.length > 0
                ? `LANJUT KE E-TIKET (${formatRupiah(totalPrice)})`
                : "PILIH KURSI TERLEBIH DAHULU"}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

interface SeatButtonProps {
  seatId: string;
  size: number;
  height: number;
  isOccupied: boolean;
  isSelected: boolean;
  onPress: () => void;
}

function SeatButton({
  seatId,
  size,
  height,
  isOccupied,
  isSelected,
  onPress,
}: SeatButtonProps) {
  const statusLabel = isOccupied
    ? "terisi"
    : isSelected
      ? "dipilih"
      : "tersedia";

  return (
    <Pressable
      onPress={onPress}
      disabled={isOccupied}
      hitSlop={4}
      accessibilityRole="checkbox"
      accessibilityLabel={`Kursi ${seatId}, ${statusLabel}`}
      accessibilityState={{ checked: isSelected, disabled: isOccupied }}
      style={({ pressed }) => [
        styles.seatWrapper,
        { width: size, height },
        pressed && !isOccupied && styles.seatPressed,
      ]}
    >
      <View
        style={[
          styles.seatBackrest,
          isSelected
            ? styles.seatBackrestSelected
            : isOccupied
              ? styles.seatBackrestOccupied
              : styles.seatBackrestAvailable,
        ]}
      />
      <View
        style={[
          styles.seatCushion,
          isSelected
            ? styles.seatCushionSelected
            : isOccupied
              ? styles.seatCushionOccupied
              : styles.seatCushionAvailable,
        ]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    justifyContent: "center",
    alignItems: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: Palette.textPrimary,
    letterSpacing: 0.6,
  },
  headerSubtitle: {
    fontSize: 12,
    color: Palette.textSecondary,
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  headerSpacer: {
    width: 44,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  centerColumn: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    alignItems: "center",
  },
  screenContainer: {
    alignItems: "center",
    marginBottom: 12,
  },
  screenLabel: {
    marginTop: -40,
    marginBottom: 24,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 3,
    color: Palette.textSecondary,
  },
  legendCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    backgroundColor: Palette.surface,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.md,
    marginBottom: 20,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 12,
    fontWeight: "600",
    color: Palette.textSecondary,
  },
  seatGrid: {
    width: "100%",
    gap: 8,
    alignItems: "center",
  },
  seatRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  rowLabel: {
    width: 16,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
    color: Palette.textMuted,
  },
  seatRowBlocks: {
    flexDirection: "row",
    alignItems: "center",
  },
  seatBlock: {
    flexDirection: "row",
    gap: 4,
  },
  aisleGap: {
    width: 10,
  },
  seatWrapper: {
    justifyContent: "flex-end",
    alignItems: "center",
  },
  seatPressed: {
    transform: [{ scale: 0.92 }],
  },
  seatBackrest: {
    width: "84%",
    height: "62%",
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginBottom: 1.5,
  },
  seatCushion: {
    width: "100%",
    height: "32%",
    borderRadius: 3,
  },
  seatBackrestAvailable: {
    backgroundColor: Palette.seatAvailableBack,
  },
  seatCushionAvailable: {
    backgroundColor: Palette.seatAvailable,
  },
  seatBackrestSelected: {
    backgroundColor: Palette.primary,
  },
  seatCushionSelected: {
    backgroundColor: Palette.primaryDark,
  },
  seatBackrestOccupied: {
    backgroundColor: Palette.seatOccupiedBack,
  },
  seatCushionOccupied: {
    backgroundColor: Palette.seatOccupied,
  },
  seatHint: {
    marginTop: 18,
    fontSize: 12,
    color: Palette.textMuted,
    textAlign: "center",
  },
  checkoutDock: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Palette.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    paddingTop: 16,
    paddingHorizontal: 18,
  },
  checkoutInner: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    gap: 14,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  summaryLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  summaryCount: {
    fontSize: 14,
    fontWeight: "700",
    color: Palette.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  summarySeats: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: Palette.gold,
  },
  summaryTotal: {
    fontSize: 18,
    fontWeight: "800",
    color: Palette.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  checkoutButton: {
    backgroundColor: Palette.primary,
    minHeight: 54,
    borderRadius: Radius.md,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  checkoutButtonDisabled: {
    backgroundColor: Palette.surfaceElevated,
    opacity: 0.7,
  },
  checkoutPressed: {
    backgroundColor: Palette.primaryPressed,
  },
  checkoutButtonText: {
    color: Palette.onPrimary,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.4,
    fontVariant: ["tabular-nums"],
  },
  pressed: {
    opacity: 0.8,
  },
});

