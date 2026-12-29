import {
    MaxContentWidth,
    Palette,
    Radius,
    formatRupiah,
} from "@/constants/theme";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import {
    MALANG_CINEMAS,
    SHOWTIME_SLOTS,
    buildUpcomingDates,
    formatDuration,
} from "@/lib/movies";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
    Pressable,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function DetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const params = useLocalSearchParams<{
    id?: string;
    title?: string;
    genre?: string;
    tags?: string;
    price?: string;
    description?: string;
    director?: string;
    releaseYear?: string;
    durationMinutes?: string;
    ageRating?: string;
    rating?: string;
    reviewCount?: string;
    posterUrl?: string;
    bannerUrl?: string;
    format?: string;
    studioName?: string;
    cinemaName?: string;
    cinemaAddress?: string;
  }>();

  const dates = useMemo(() => buildUpcomingDates(6), []);

  const movieTitle = params.title || "Spirited Away";
  const movieGenre = params.genre || "Animasi • Fantasi";
  const unitPrice = Number(params.price) || 50000;
  const description =
    params.description ||
    "Nikmati pengalaman menonton layar lebar dengan tata suara sinematik di bioskop pilihan Anda.";
  const durationMinutes = Number(params.durationMinutes) || 125;
  const ageRating = params.ageRating || "13+";
  const rating = params.rating || "4.9";
  const reviewCount = params.reviewCount || "12,4 rb ulasan";
  const posterUrl = params.posterUrl || "";
  const bannerUrl = params.bannerUrl || posterUrl;
  const format = params.format || "IMAX 2D";
  const studioName = params.studioName || "Studio 1 (IMAX)";

  const parsedTags = useMemo<string[]>(() => {
    if (params.tags) {
      try {
        const arr = JSON.parse(params.tags);
        if (Array.isArray(arr) && arr.length > 0) {
          return arr.map(String);
        }
      } catch {
        // fallback below
      }
    }
    return ["Animasi", "Petualangan", format];
  }, [params.tags, format]);

  const initialCinemaIndex = useMemo(() => {
    if (!params.cinemaName) {
      return 0;
    }
    const found = MALANG_CINEMAS.findIndex(
      (c) => c.name.toLowerCase() === params.cinemaName?.toLowerCase(),
    );
    return found >= 0 ? found : 0;
  }, [params.cinemaName]);

  const [selectedDateId, setSelectedDateId] = useState(dates[0].id);
  const [selectedShowtime, setSelectedShowtime] = useState(SHOWTIME_SLOTS[2]);
  const [cinemaIndex, setCinemaIndex] = useState(initialCinemaIndex);
  const [isSynopsisExpanded, setIsSynopsisExpanded] = useState(false);

  const selectedDate =
    dates.find((item) => item.id === selectedDateId) ?? dates[0];
  const selectedCinema = MALANG_CINEMAS[cinemaIndex] ?? MALANG_CINEMAS[0];

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const handleShare = async () => {
    await triggerSelectionHaptic();
    try {
      await Share.share({
        message: `Yuk nonton ${movieTitle} di ${selectedCinema.name} (${selectedDate.fullLabel}, ${selectedShowtime}) lewat Tixify!`,
      });
    } catch {
      // ignore share dismissal
    }
  };

  const handleCycleCinema = async () => {
    await triggerSelectionHaptic();
    setCinemaIndex((prev) => (prev + 1) % MALANG_CINEMAS.length);
  };

  const handleProceedToSeats = async () => {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Medium);
    router.push({
      pathname: "/seat-selection",
      params: {
        movieId: params.id || "movie-1",
        movieTitle,
        movieGenre,
        moviePrice: String(unitPrice),
        posterUrl,
        format,
        cinemaName: selectedCinema.name,
        cinemaAddress: selectedCinema.address,
        studioName: selectedCinema.defaultStudio || studioName,
        showDate: selectedDate.fullLabel,
        showTime: selectedShowtime,
      },
    });
  };

  const handleFindNearbyCinema = async () => {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: "/nearby-cinema",
      params: {
        movieTitle,
        movieGenre,
        moviePrice: String(unitPrice),
      },
    });
  };

  const handleSetReminder = async () => {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: "/local",
      params: {
        movieTitle,
        cinemaName: selectedCinema.name,
      },
    });
  };

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 104, 120) },
        ]}
      >
        <View style={styles.heroWrapper}>
          {bannerUrl ? (
            <Image
              source={{ uri: bannerUrl }}
              style={styles.heroImage}
              contentFit="cover"
              transition={240}
            />
          ) : (
            <LinearGradient
              colors={[
                Palette.heroFallbackTop,
                Palette.surface,
                Palette.background,
              ]}
              style={styles.heroImage}
            >
              <View style={styles.heroFallbackCenter}>
                <Ionicons
                  name="film-outline"
                  size={54}
                  color={Palette.textMuted}
                />
              </View>
            </LinearGradient>
          )}

          <LinearGradient
            colors={[
              "rgba(14, 16, 21, 0.72)",
              "rgba(14, 16, 21, 0.08)",
              "rgba(14, 16, 21, 0.85)",
              Palette.background,
            ]}
            locations={[0, 0.35, 0.78, 1]}
            style={styles.heroGradient}
          />

          <View
            style={[
              styles.overlayHeader,
              { paddingTop: Math.max(insets.top + 8, 16) },
            ]}
          >
            <Pressable
              style={({ pressed }) => [
                styles.headerIconButton,
                pressed && styles.pressed,
              ]}
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel="Kembali"
            >
              <Ionicons
                name="arrow-back"
                size={22}
                color={Palette.textPrimary}
              />
            </Pressable>

            <Text style={styles.overlayHeaderTitle}>SEDANG TAYANG</Text>

            <Pressable
              style={({ pressed }) => [
                styles.headerIconButton,
                pressed && styles.pressed,
              ]}
              onPress={handleShare}
              accessibilityRole="button"
              accessibilityLabel="Bagikan film"
            >
              <Ionicons
                name="share-social-outline"
                size={20}
                color={Palette.textPrimary}
              />
            </Pressable>
          </View>
        </View>

        <View style={styles.contentColumn}>
          <View style={styles.ratingMetaRow}>
            <View style={styles.ratingPill}>
              <Ionicons name="star" size={14} color={Palette.gold} />
              <Text style={styles.ratingScore}>{rating}</Text>
              <Text style={styles.ratingReviews}>({reviewCount})</Text>
            </View>

            <Text style={styles.durationMeta}>
              {ageRating} • {formatDuration(durationMinutes)}
            </Text>
          </View>

          <View style={styles.tagRow}>
            {parsedTags.map((tag) => (
              <View key={tag} style={styles.tagChip}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.movieTitle}>{movieTitle.toUpperCase()}</Text>

          <Pressable
            onPress={() => setIsSynopsisExpanded((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel="Tampilkan atau ringkas sinopsis"
          >
            <Text
              style={styles.synopsis}
              numberOfLines={isSynopsisExpanded ? undefined : 3}
            >
              {description}
            </Text>
            {description.length > 130 ? (
              <Text style={styles.expandLink}>
                {isSynopsisExpanded ? "Ringkas sinopsis" : "Baca selengkapnya"}
              </Text>
            ) : null}
          </Pressable>

          <View style={styles.scheduleSection}>
            <Text style={styles.sectionLabel}>Pilih Tanggal</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dateRow}
            >
              {dates.map((item) => {
                const isSelected = item.id === selectedDateId;
                return (
                  <Pressable
                    key={item.id}
                    style={({ pressed }) => [
                      styles.dateCard,
                      isSelected && styles.dateCardActive,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setSelectedDateId(item.id);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Tanggal ${item.fullLabel}`}
                  >
                    <Text
                      style={[
                        styles.dateDay,
                        isSelected && styles.dateTextActive,
                      ]}
                    >
                      {item.dayShort}
                    </Text>
                    <Text
                      style={[
                        styles.dateNumber,
                        isSelected && styles.dateTextActive,
                      ]}
                    >
                      {item.dateNum}
                    </Text>
                    <Text
                      style={[
                        styles.dateMonth,
                        isSelected && styles.dateTextActive,
                      ]}
                    >
                      {item.monthShort}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.cinemaBlock}>
            <View style={styles.cinemaHeaderRow}>
              <View style={styles.cinemaInfo}>
                <Text style={styles.cinemaTitle} numberOfLines={1}>
                  {selectedCinema.name.toUpperCase()} •{" "}
                  {selectedCinema.defaultStudio.toUpperCase()}
                </Text>
                <Text style={styles.cinemaAddress} numberOfLines={1}>
                  {selectedCinema.address}
                </Text>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.switchCinemaBtn,
                  pressed && styles.pressed,
                ]}
                onPress={handleCycleCinema}
                accessibilityRole="button"
                accessibilityLabel="Ganti lokasi bioskop"
              >
                <Ionicons
                  name="swap-horizontal"
                  size={15}
                  color={Palette.textPrimary}
                />
                <Text style={styles.switchCinemaText}>Ganti</Text>
              </Pressable>
            </View>

            <View style={styles.showtimeRow}>
              {SHOWTIME_SLOTS.map((slot) => {
                const isSelected = slot === selectedShowtime;
                return (
                  <Pressable
                    key={slot}
                    style={({ pressed }) => [
                      styles.showtimeChip,
                      isSelected && styles.showtimeChipActive,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setSelectedShowtime(slot);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Jam tayang ${slot}`}
                  >
                    <Text
                      style={[
                        styles.showtimeText,
                        isSelected && styles.showtimeTextActive,
                      ]}
                    >
                      {slot}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.utilityRow}>
            <Pressable
              style={({ pressed }) => [
                styles.utilityButton,
                pressed && styles.pressed,
              ]}
              onPress={handleFindNearbyCinema}
              accessibilityRole="button"
              accessibilityLabel="Cari bioskop terdekat menggunakan GPS"
            >
              <Ionicons
                name="location-outline"
                size={18}
                color={Palette.textPrimary}
              />
              <Text style={styles.utilityText}>Bioskop GPS</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.utilityButton,
                pressed && styles.pressed,
              ]}
              onPress={handleSetReminder}
              accessibilityRole="button"
              accessibilityLabel="Atur pengingat jam tayang"
            >
              <Ionicons
                name="notifications-outline"
                size={18}
                color={Palette.gold}
              />
              <Text style={styles.utilityText}>Pengingat Tayang</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <View
        style={[
          styles.stickyFooter,
          { paddingBottom: Math.max(insets.bottom + 12, 18) },
        ]}
      >
        <View style={styles.footerInner}>
          <Pressable
            style={({ pressed }) => [
              styles.buyButton,
              pressed && styles.buyButtonPressed,
            ]}
            onPress={handleProceedToSeats}
            accessibilityRole="button"
            accessibilityLabel={`Beli tiket seharga ${formatRupiah(unitPrice)}`}
          >
            <Text style={styles.buyButtonText}>
              BELI TIKET • {formatRupiah(unitPrice)}
            </Text>
            <Ionicons
              name="arrow-forward"
              size={20}
              color={Palette.onPrimary}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  scrollContent: {
    flexGrow: 1,
  },
  heroWrapper: {
    width: "100%",
    height: 310,
    backgroundColor: Palette.surface,
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  heroFallbackCenter: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  heroGradient: {
    ...StyleSheet.absoluteFill,
  },
  overlayHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    backgroundColor: Palette.overlayButton,
    justifyContent: "center",
    alignItems: "center",
  },
  overlayHeaderTitle: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 1.6,
    color: Palette.textPrimary,
  },
  contentColumn: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    paddingHorizontal: 18,
    marginTop: -22,
  },
  ratingMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  ratingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Palette.goldSoft,
    borderWidth: 1,
    borderColor: Palette.goldBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  ratingScore: {
    fontSize: 13,
    fontWeight: "800",
    color: Palette.gold,
    fontVariant: ["tabular-nums"],
  },
  ratingReviews: {
    fontSize: 12,
    color: Palette.goldTextMuted,
  },
  durationMeta: {
    fontSize: 13,
    fontWeight: "600",
    color: Palette.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  tagChip: {
    backgroundColor: Palette.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  tagText: {
    fontSize: 12,
    fontWeight: "600",
    color: Palette.textSecondary,
  },
  movieTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: Palette.textPrimary,
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  synopsis: {
    fontSize: 14,
    lineHeight: 22,
    color: Palette.textSecondary,
  },
  expandLink: {
    fontSize: 13,
    fontWeight: "700",
    color: Palette.gold,
    marginTop: 6,
  },
  scheduleSection: {
    marginTop: 22,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: Palette.textPrimary,
    marginBottom: 12,
  },
  dateRow: {
    gap: 10,
    paddingRight: 8,
  },
  dateCard: {
    width: 64,
    paddingVertical: 12,
    borderRadius: Radius.md,
    backgroundColor: Palette.surface,
    alignItems: "center",
    gap: 3,
  },
  dateCardActive: {
    backgroundColor: Palette.primary,
  },
  dateDay: {
    fontSize: 11,
    fontWeight: "700",
    color: Palette.textSecondary,
    letterSpacing: 0.5,
  },
  dateNumber: {
    fontSize: 20,
    fontWeight: "800",
    color: Palette.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  dateMonth: {
    fontSize: 11,
    fontWeight: "600",
    color: Palette.textMuted,
  },
  dateTextActive: {
    color: Palette.onPrimary,
  },
  cinemaBlock: {
    marginTop: 22,
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 16,
  },
  cinemaHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 14,
  },
  cinemaInfo: {
    flex: 1,
    gap: 3,
  },
  cinemaTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: Palette.textPrimary,
    letterSpacing: 0.4,
  },
  cinemaAddress: {
    fontSize: 12,
    color: Palette.textSecondary,
  },
  switchCinemaBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Palette.surfaceElevated,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: Radius.sm,
  },
  switchCinemaText: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  showtimeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  showtimeChip: {
    minWidth: 68,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    backgroundColor: Palette.background,
    justifyContent: "center",
    alignItems: "center",
  },
  showtimeChipActive: {
    backgroundColor: Palette.primary,
  },
  showtimeText: {
    fontSize: 14,
    fontWeight: "700",
    color: Palette.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  showtimeTextActive: {
    color: Palette.onPrimary,
  },
  utilityRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  utilityButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Palette.surface,
    minHeight: 48,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
  },
  utilityText: {
    fontSize: 13,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  pressed: {
    opacity: 0.82,
  },
  stickyFooter: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Palette.background,
    borderTopWidth: 1,
    borderTopColor: Palette.borderSubtle,
    paddingTop: 12,
    paddingHorizontal: 18,
  },
  footerInner: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
  },
  buyButton: {
    backgroundColor: Palette.primary,
    minHeight: 54,
    borderRadius: Radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 20,
  },
  buyButtonPressed: {
    backgroundColor: Palette.primaryPressed,
  },
  buyButtonText: {
    color: Palette.onPrimary,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.5,
    fontVariant: ["tabular-nums"],
  },
});
