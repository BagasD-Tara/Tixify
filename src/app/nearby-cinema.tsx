/*
====================================================================
TABLE OF CONTENTS
1.1 IMPORTS SECTION
1.2 TYPES & STATIC CINEMA DATA SECTION
1.3 HELPER FUNCTIONS SECTION (HAVERSINE DISTANCE)
1.4 EXPORT DEFAULT FUNCTION (NearbyCinemaScreen)
    2.1 ROUTE PARAMS & STATE SECTION
    2.2 FUNCTION SECTION (getLocation, selectCinema, openETicket)
    2.3 MAIN RENDER SECTION
        3.1 MAIN CONTAINER & HEADER
        4.1 SELECTED MOVIE BANNER (IF ANY)
        4.2 GET LOCATION ACTION BUTTON
        4.3 ERROR & EMPTY STATE FEEDBACK
        4.4 LOCATION RESULTS (CONDITIONAL RENDERING)
            5.1 GPS TELEMETRY CARD (LATITUDE, LONGITUDE, ACCURACY)
            5.2 SORTED NEARBY CINEMAS LIST
            5.3 CONTINUE TO E-TICKET BUTTON
1.5 STYLESHEET SECTION
====================================================================
*/

// 1.1 IMPORTS SECTION
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "@/lib/haptics";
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

// 1.2 TYPES & STATIC CINEMA DATA SECTION
interface Cinema {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  studioType: string;
}

interface CinemaWithDistance extends Cinema {
  distanceKm: number;
}

const MALANG_CINEMAS: Cinema[] = [
  {
    id: "movimax-dinoyo",
    name: "Movimax Dinoyo",
    address: "Mall Dinoyo City Lt. 3, Jl. MT Haryono No. 195, Malang",
    latitude: -7.9367,
    longitude: 112.6066,
    studioType: "Regular & Deluxe",
  },
  {
    id: "xxi-matos",
    name: "Cinema XXI Matos",
    address: "Malang Town Square Lt. Upper Ground, Jl. Veteran No. 2, Malang",
    latitude: -7.9565,
    longitude: 112.6186,
    studioType: "Deluxe & The Premiere",
  },
  {
    id: "cgv-mcp",
    name: "CGV Malang City Point",
    address: "Malang City Point Lt. 2, Jl. Terusan Dieng No. 32, Malang",
    latitude: -7.9776,
    longitude: 112.6119,
    studioType: "Regular & Satin Suite",
  },
  {
    id: "movimax-sarinah",
    name: "Movimax Sarinah",
    address: "Mall Sarinah Lt. 2, Jl. Basuki Rahmat No. 2A, Malang",
    latitude: -7.9818,
    longitude: 112.6305,
    studioType: "Regular & Executive",
  },
  {
    id: "xxi-araya",
    name: "Araya XXI",
    address: "Plaza Araya Lt. 2, Jl. Blimbing Indah Megah No. 2, Malang",
    latitude: -7.9355,
    longitude: 112.6512,
    studioType: "Deluxe",
  },
];

// 1.3 HELPER FUNCTIONS SECTION (HAVERSINE DISTANCE)
function toRadians(degree: number): number {
  return (degree * Math.PI) / 180;
}

/**
 * Menghitung jarak garis lurus (km) antara dua titik koordinat bumi
 * menggunakan rumus Haversine.
 */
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

// 1.4 EXPORT DEFAULT FUNCTION
export default function NearbyCinemaScreen() {
  // 2.1 ROUTE PARAMS & STATE SECTION
  const router = useRouter();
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

  // 2.2 FUNCTION SECTION
  async function getLocation() {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setErrorMessage(null);
    setIsFetching(true);

    try {
      // Langkah 1: Minta izin akses lokasi foreground dari sistem operasi
      const { status } = await Location.requestForegroundPermissionsAsync();
      setPermissionStatus(status);

      // Langkah 2: Periksa status izin sebelum mengakses koordinat GPS
      if (status !== Location.PermissionStatus.GRANTED) {
        await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
        const deniedMsg =
          "Izin lokasi ditolak. Aktifkan izin lokasi pada pengaturan perangkat untuk mencari bioskop terdekat.";
        setErrorMessage(deniedMsg);
        Alert.alert("Izin Lokasi Ditolak", deniedMsg);
        return;
      }

      // Langkah 3: Ambil koordinat perangkat saat ini
      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      // Langkah 4: Simpan LocationObject ke state dan pilih bioskop terdekat
      setLocation(currentLocation);
      setSelectedCinemaId(null);
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      const message =
        error instanceof Error
          ? error.message
          : "Gagal mengambil lokasi perangkat. Pastikan GPS aktif.";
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

  async function handleOpenETicket() {
    if (!selectedCinema) {
      return;
    }

    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: "/e-ticket",
      params: {
        movieTitle: params.movieTitle || "Spirited Away",
        movieGenre: params.movieGenre || "Animation",
        moviePrice: params.moviePrice || "50000",
        cinemaName: selectedCinema.name,
        cinemaAddress: selectedCinema.address,
        distanceKm: selectedCinema.distanceKm.toFixed(2),
      },
    });
  }

  // 2.3 MAIN RENDER SECTION
  return (
    // 3.1 MAIN CONTAINER & HEADER
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.title}>Bioskop Terdekat (GPS)</Text>
        <Text style={styles.subtitle}>
          Gunakan lokasi perangkat untuk menemukan bioskop terdekat dan
          menghitung jarak secara otomatis.
        </Text>

        {/* 4.1 SELECTED MOVIE BANNER (IF ANY) */}
        {params.movieTitle ? (
          <View style={styles.movieBanner}>
            <Text style={styles.bannerLabel}>Film Dipilih</Text>
            <Text style={styles.bannerTitle}>{params.movieTitle}</Text>
            <Text style={styles.bannerMeta}>
              {params.movieGenre || "Sedang Tayang"} • Rp{" "}
              {params.moviePrice || "50000"}
            </Text>
          </View>
        ) : null}

        {/* 4.2 GET LOCATION ACTION BUTTON */}
        <Pressable
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.buttonPressed,
            isFetching && styles.buttonDisabled,
          ]}
          onPress={getLocation}
          disabled={isFetching}
        >
          {isFetching ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color="#0f172a" />
              <Text style={styles.primaryButtonText}>
                Mengambil Lokasi GPS...
              </Text>
            </View>
          ) : (
            <Text style={styles.primaryButtonText}>
              {location ? "Perbarui Lokasi Saya" : "Ambil Lokasi & Cari Bioskop"}
            </Text>
          )}
        </Pressable>

        {/* 4.3 ERROR & EMPTY STATE FEEDBACK */}
        {errorMessage ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>Status Izin: {permissionStatus ?? "error"}</Text>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        {!location && !isFetching ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Lokasi Belum Diambil</Text>
            <Text style={styles.emptyText}>
              State lokasi masih bernilai null. Tekan tombol &quot;Ambil Lokasi
              &amp; Cari Bioskop&quot; di atas untuk meminta izin akses lokasi
              foreground dan memuat koordinat GPS perangkat.
            </Text>
          </View>
        ) : null}

        {/* 4.4 LOCATION RESULTS (CONDITIONAL RENDERING) */}
        {location && (
          <View style={styles.resultsWrapper}>
            {/* 5.1 GPS TELEMETRY CARD (LATITUDE, LONGITUDE, ACCURACY) */}
            <View style={styles.telemetryCard}>
              <View style={styles.telemetryHeader}>
                <Text style={styles.sectionTitle}>Data Koordinat Perangkat</Text>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusBadgeText}>
                    {permissionStatus ?? "granted"}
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
                <Text style={styles.metricLabel}>Accuracy</Text>
                <Text style={styles.metricValue}>
                  {location.coords.accuracy !== null
                    ? `${location.coords.accuracy.toFixed(2)} meter`
                    : "Tidak tersedia"}
                </Text>
              </View>
            </View>

            {/* 5.2 SORTED NEARBY CINEMAS LIST */}
            <Text style={styles.listHeading}>
              Rekomendasi Bioskop Terdekat ({nearbyCinemas.length})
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
                >
                  <View style={styles.cinemaHeader}>
                    <View style={styles.cinemaTitleGroup}>
                      <Text style={styles.cinemaName}>{cinema.name}</Text>
                      {index === 0 ? (
                        <View style={styles.nearestTag}>
                          <Text style={styles.nearestTagText}>Terdekat</Text>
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
                  <Text style={styles.cinemaStudio}>
                    Studio: {cinema.studioType}
                  </Text>
                </Pressable>
              );
            })}

            {/* 5.3 CONTINUE TO E-TICKET BUTTON */}
            {selectedCinema ? (
              <Pressable
                style={({ pressed }) => [
                  styles.eTicketButton,
                  pressed && styles.buttonPressed,
                ]}
                onPress={handleOpenETicket}
              >
                <Text style={styles.eTicketButtonText}>
                  Buka E-Ticket di {selectedCinema.name} →
                </Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// 1.5 STYLESHEET SECTION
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
  movieBanner: {
    backgroundColor: "#1e293b",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#dd0f99",
    marginBottom: 16,
  },
  bannerLabel: {
    fontSize: 12,
    color: "#38bdf8",
    fontWeight: "bold",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  bannerTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#22e409",
    marginBottom: 2,
  },
  bannerMeta: {
    fontSize: 13,
    color: "#cbd5e1",
  },
  primaryButton: {
    backgroundColor: "#38bdf8",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 16,
  },
  buttonPressed: {
    opacity: 0.85,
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
    color: "#0f172a",
    fontSize: 15,
    fontWeight: "bold",
  },
  errorBox: {
    backgroundColor: "#450a0a",
    borderColor: "#ef4444",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  errorTitle: {
    color: "#fca5a5",
    fontSize: 13,
    fontWeight: "bold",
    marginBottom: 4,
  },
  errorText: {
    color: "#fecaca",
    fontSize: 13,
    lineHeight: 19,
  },
  emptyCard: {
    backgroundColor: "#1e293b",
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: "#334155",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#f8fafc",
    marginBottom: 6,
  },
  emptyText: {
    fontSize: 13,
    color: "#94a3b8",
    lineHeight: 20,
  },
  resultsWrapper: {
    gap: 12,
  },
  telemetryCard: {
    backgroundColor: "#1e293b",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#38bdf8",
  },
  telemetryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#f8fafc",
  },
  statusBadge: {
    backgroundColor: "#064e3b",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusBadgeText: {
    color: "#34d399",
    fontSize: 12,
    fontWeight: "bold",
    textTransform: "uppercase",
  },
  metricRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
  },
  metricRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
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
  listHeading: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#f8fafc",
    marginTop: 6,
  },
  cinemaCard: {
    backgroundColor: "#1e293b",
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: "#334155",
  },
  cinemaCardSelected: {
    borderColor: "#dd0f99",
    backgroundColor: "#252f47",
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
    fontWeight: "bold",
    color: "#22e409",
  },
  nearestTag: {
    backgroundColor: "#e9a40e",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  nearestTagText: {
    color: "#0f172a",
    fontSize: 11,
    fontWeight: "bold",
  },
  distanceBadge: {
    backgroundColor: "#0f172a",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#38bdf8",
  },
  distanceText: {
    color: "#38bdf8",
    fontSize: 13,
    fontWeight: "bold",
  },
  cinemaAddress: {
    fontSize: 13,
    color: "#cbd5e1",
    lineHeight: 18,
    marginBottom: 6,
  },
  cinemaStudio: {
    fontSize: 12,
    color: "#94a3b8",
  },
  eTicketButton: {
    backgroundColor: "#e9a40e",
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
  },
  eTicketButtonText: {
    color: "#0f172a",
    fontSize: 15,
    fontWeight: "bold",
  },
});

