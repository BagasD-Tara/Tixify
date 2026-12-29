/*
====================================================================
TABLE OF CONTENTS
1.1 IMPORTS SECTION
1.2 TYPES & HELPER FUNCTIONS SECTION (HAVERSINE DISTANCE)
1.3 EXPORT DEFAULT FUNCTION (NearbyCinemaScreen)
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
import {
    triggerImpactHaptic,
    triggerNotificationHaptic,
    triggerSelectionHaptic,
} from "@/lib/haptics";
import { type CinemaInfo, MALANG_CINEMAS } from "@/lib/movies";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// 1.2 TYPES & HELPER FUNCTIONS SECTION
interface CinemaWithDistance extends CinemaInfo {
  distanceKm: number;
}

function toRadians(degree: number): number {
  return (degree * Math.PI) / 180;
}

function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const EARTH_RADIUS_KM = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

// 1.3 EXPORT DEFAULT FUNCTION
export default function NearbyCinemaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    movieTitle?: string;
    movieGenre?: string;
    moviePrice?: string;
  }>();

  const [location, setLocation] = useState<Location.LocationObject | null>(
    null,
  );
  const [permissionStatus, setPermissionStatus] =
    useState<Location.PermissionStatus | null>(null);
  const [isFetching, setIsFetching] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedCinemaId, setSelectedCinemaId] = useState<string | null>(null);

  const nearbyCinemas = useMemo<CinemaWithDistance[]>(() => {
    if (!location) {
      return [];
    }

    return MALANG_CINEMAS.map((cinema) => ({
      ...cinema,
      distanceKm: calculateDistanceKm(
        location.coords.latitude,
        location.coords.longitude,
        cinema.latitude,
        cinema.longitude,
      ),
    })).sort((a, b) => a.distanceKm - b.distanceKm);
  }, [location]);

  const selectedCinema = useMemo<CinemaWithDistance | null>(() => {
    if (nearbyCinemas.length === 0) {
      return null;
    }

    return (
      nearbyCinemas.find((item) => item.id === selectedCinemaId) ??
      nearbyCinemas[0]
    );
  }, [nearbyCinemas, selectedCinemaId]);

  async function getLocation() {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setErrorMessage(null);
    setIsFetching(true);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setPermissionStatus(status);

      if (status !== Location.PermissionStatus.GRANTED) {
        await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
        const deniedMsg =
          "Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan perangkat untuk menemukan bioskop terdekat.";
        setErrorMessage(deniedMsg);
        Alert.alert("Izin Lokasi Ditolak", deniedMsg);
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setLocation(currentLocation);
      setSelectedCinemaId(null);
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      const message =
        error instanceof Error
          ? error.message
          : "Gagal mengambil lokasi perangkat. Pastikan layanan GPS aktif.";
      setErrorMessage(message);
      Alert.alert("Gagal Mengambil Lokasi", message);
    } finally {
      setIsFetching(false);
    }
  }

  async function handleSelectCinema(cinemaId: string) {
    await triggerSelectionHaptic();
    setSelectedCinemaId(cinemaId);
  }

  async function handleContinueToSeats() {
    if (!selectedCinema) {
      return;
    }

    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Medium);
    router.push({
      pathname: "/seat-selection",
      params: {
        movieTitle: params.movieTitle || "Spirited Away",
        movieGenre: params.movieGenre || "Animasi • Fantasi",
        moviePrice: params.moviePrice || "50000",
        cinemaName: selectedCinema.name,
        cinemaAddress: selectedCinema.address,
        studioName: selectedCinema.defaultStudio,
      },
    });
  }

  async function handleOpenETicket() {
    if (!selectedCinema) {
      return;
    }

    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: "/e-ticket",
      params: {
        movieTitle: params.movieTitle || "Spirited Away",
        movieGenre: params.movieGenre || "Animasi • Fantasi",
        moviePrice: params.moviePrice || "50000",
        cinemaName: selectedCinema.name,
        cinemaAddress: selectedCinema.address,
        studioName: selectedCinema.defaultStudio,
        distanceKm: selectedCinema.distanceKm.toFixed(2),
      },
    });
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 28, 36) },
        ]}
      >
        <View style={styles.column}>
          <Text style={styles.subtitle}>
            Temukan bioskop terdekat dari posisi GPS perangkat Anda secara
            otomatis.
          </Text>

          {params.movieTitle ? (
            <View style={styles.movieBanner}>
              <View style={styles.movieBannerIcon}>
                <Ionicons name="film-outline" size={20} color={Palette.gold} />
              </View>
              <View style={styles.movieBannerBody}>
                <Text style={styles.bannerTitle}>{params.movieTitle}</Text>
                <Text style={styles.bannerMeta}>
                  {params.movieGenre || "Sedang Tayang"} •{" "}
                  {formatRupiah(params.moviePrice || 50000)}
                </Text>
              </View>
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.buttonPressed,
              isFetching && styles.buttonDisabled,
            ]}
            onPress={getLocation}
            disabled={isFetching}
            accessibilityRole="button"
            accessibilityLabel="Ambil lokasi GPS dan cari bioskop terdekat"
          >
            {isFetching ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={Palette.onPrimary} />
                <Text style={styles.primaryButtonText}>
                  Mengambil Lokasi GPS...
                </Text>
              </View>
            ) : (
              <View style={styles.loadingRow}>
                <Ionicons
                  name="navigate-outline"
                  size={18}
                  color={Palette.onPrimary}
                />
                <Text style={styles.primaryButtonText}>
                  {location
                    ? "Perbarui Lokasi Saya"
                    : "Ambil Lokasi & Cari Bioskop"}
                </Text>
              </View>
            )}
          </Pressable>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons
                name="alert-circle-outline"
                size={18}
                color={Palette.danger}
              />
              <View style={styles.flex}>
                <Text style={styles.errorTitle}>
                  Status Izin: {permissionStatus ?? "gagal"}
                </Text>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            </View>
          ) : null}

          {!location && !isFetching ? (
            <View style={styles.emptyCard}>
              <Ionicons
                name="location-outline"
                size={30}
                color={Palette.textMuted}
              />
              <Text style={styles.emptyTitle}>Lokasi Belum Diambil</Text>
              <Text style={styles.emptyText}>
                Tekan tombol di atas untuk meminta izin lokasi dan mengurutkan
                bioskop berdasarkan jarak terdekat.
              </Text>
            </View>
          ) : null}

          {location && (
            <View style={styles.resultsWrapper}>
              <View style={styles.telemetryCard}>
                <View style={styles.telemetryHeader}>
                  <Text style={styles.sectionTitle}>Koordinat Perangkat</Text>
                  <View style={styles.statusBadge}>
                    <Text style={styles.statusBadgeText}>
                      {permissionStatus ?? "aktif"}
                    </Text>
                  </View>
                </View>

                <View style={styles.metricRow}>
                  <Text style={styles.metricLabel}>Latitude</Text>
                  <Text style={styles.metricValue}>
                    {location.coords.latitude.toFixed(6)}
                  </Text>
                </View>

                <View style={styles.metricRow}>
                  <Text style={styles.metricLabel}>Longitude</Text>
                  <Text style={styles.metricValue}>
                    {location.coords.longitude.toFixed(6)}
                  </Text>
                </View>

                <View style={[styles.metricRow, styles.metricRowLast]}>
                  <Text style={styles.metricLabel}>Akurasi</Text>
                  <Text style={styles.metricValue}>
                    {location.coords.accuracy !== null
                      ? `${location.coords.accuracy.toFixed(1)} meter`
                      : "Tidak tersedia"}
                  </Text>
                </View>
              </View>

              <Text style={styles.listHeading}>
                Bioskop Terdekat ({nearbyCinemas.length})
              </Text>

              {nearbyCinemas.map((cinema, index) => {
                const isSelected = selectedCinema?.id === cinema.id;

                return (
                  <Pressable
                    key={cinema.id}
                    onPress={() => handleSelectCinema(cinema.id)}
                    style={[
                      styles.cinemaCard,
                      isSelected && styles.cinemaCardSelected,
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${cinema.name}, jarak ${cinema.distanceKm.toFixed(2)} kilometer`}
                  >
                    <View style={styles.cinemaHeader}>
                      <View style={styles.cinemaTitleGroup}>
                        <Text style={styles.cinemaName}>{cinema.name}</Text>
                        {index === 0 ? (
                          <View style={styles.nearestTag}>
                            <Text style={styles.nearestTagText}>TERDEKAT</Text>
                          </View>
                        ) : null}
                      </View>
                      <View style={styles.distanceBadge}>
                        <Text style={styles.distanceText}>
                          {cinema.distanceKm.toFixed(2)} km
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.cinemaAddress}>{cinema.address}</Text>
                    <Text style={styles.cinemaStudio}>{cinema.studioType}</Text>
                  </Pressable>
                );
              })}

              {selectedCinema ? (
                <View style={styles.actionGroup}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryButton,
                      pressed && styles.buttonPressed,
                    ]}
                    onPress={handleContinueToSeats}
                  >
                    <Text style={styles.primaryButtonText}>
                      Pilih Kursi di {selectedCinema.name}
                    </Text>
                    <Ionicons
                      name="arrow-forward"
                      size={18}
                      color={Palette.onPrimary}
                    />
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryButton,
                      pressed && styles.buttonPressed,
                    ]}
                    onPress={handleOpenETicket}
                  >
                    <Ionicons
                      name="qr-code-outline"
                      size={18}
                      color={Palette.gold}
                    />
                    <Text style={styles.secondaryButtonText}>
                      Buka E-Tiket Langsung
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          )}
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
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  column: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    gap: 14,
  },
  subtitle: {
    fontSize: 14,
    color: Palette.textSecondary,
    lineHeight: 20,
  },
  movieBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Palette.surface,
    borderRadius: Radius.md,
    padding: 14,
  },
  movieBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.sm,
    backgroundColor: Palette.goldSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  movieBannerBody: {
    flex: 1,
    gap: 2,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: Palette.textPrimary,
  },
  bannerMeta: {
    fontSize: 13,
    color: Palette.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  primaryButton: {
    backgroundColor: Palette.primary,
    minHeight: 52,
    paddingHorizontal: 18,
    borderRadius: Radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryButton: {
    backgroundColor: Palette.surface,
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: Radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryButtonText: {
    color: Palette.textPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
  buttonPressed: {
    opacity: 0.84,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  primaryButtonText: {
    color: Palette.onPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: Palette.dangerSoft,
    borderColor: Palette.dangerBorder,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 14,
  },
  errorTitle: {
    color: Palette.dangerTitle,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 3,
  },
  errorText: {
    color: Palette.dangerText,
    fontSize: 13,
    lineHeight: 19,
  },
  emptyCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 26,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  emptyText: {
    fontSize: 13,
    color: Palette.textSecondary,
    lineHeight: 20,
    textAlign: "center",
  },
  resultsWrapper: {
    gap: 12,
  },
  telemetryCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 16,
  },
  telemetryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Palette.textPrimary,
  },
  statusBadge: {
    backgroundColor: Palette.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  statusBadgeText: {
    color: Palette.success,
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  metricRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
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
    fontSize: 14,
    fontWeight: "700",
    color: Palette.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  listHeading: {
    fontSize: 17,
    fontWeight: "800",
    color: Palette.textPrimary,
    marginTop: 6,
  },
  cinemaCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  cinemaCardSelected: {
    borderColor: Palette.primary,
    backgroundColor: Palette.surfaceElevated,
  },
  cinemaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
    gap: 8,
  },
  cinemaTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    flexWrap: "wrap",
  },
  cinemaName: {
    fontSize: 16,
    fontWeight: "800",
    color: Palette.textPrimary,
  },
  nearestTag: {
    backgroundColor: Palette.gold,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.xs,
  },
  nearestTagText: {
    color: Palette.onGold,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  distanceBadge: {
    backgroundColor: Palette.background,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.sm,
  },
  distanceText: {
    color: Palette.gold,
    fontSize: 13,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  cinemaAddress: {
    fontSize: 13,
    color: Palette.textSecondary,
    lineHeight: 19,
    marginBottom: 4,
  },
  cinemaStudio: {
    fontSize: 12,
    color: Palette.textMuted,
  },
  actionGroup: {
    gap: 10,
    marginTop: 6,
  },
});
