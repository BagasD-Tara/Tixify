import { Palette, formatRupiah } from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import {
  FALLBACK_MOVIES,
  type Movie,
  fetchMovies,
  formatDuration,
} from "@/lib/movies";
import { styles } from "@/styles/index.styles";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const FORMAT_FILTERS = [
  "Semua",
  "IMAX 2D",
  "IMAX 3D",
  "Dolby Atmos",
  "Deluxe 2D",
];

const QUICK_ROUTES: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: "/nearby-cinema" | "/e-ticket" | "/local" | "/push";
}[] = [
  { label: "Bioskop GPS", icon: "location-outline", route: "/nearby-cinema" },
  { label: "E-Tiket Saya", icon: "qr-code-outline", route: "/e-ticket" },
  { label: "Pengingat", icon: "notifications-outline", route: "/local" },
  { label: "Push Cloud", icon: "cloud-outline", route: "/push" },
];

export default function Index() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [movies, setMovies] = useState<Movie[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFormat, setSelectedFormat] = useState("Semua");

  // Memanggil Custom Async Function dengan .then(), .catch(), dan .finally() (Modul 3)
  const loadMovies = useCallback((refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setErrorMessage(null);

    fetchMovies()
      .then((result) => {
        setMovies(result);
      })
      .catch((error) => {
        console.error("Gagal memuat film:", error);
        setErrorMessage(
          "Tidak dapat terhubung ke katalog film online. Menampilkan daftar pilihan lokal.",
        );
        setMovies((prev) => (prev.length > 0 ? prev : FALLBACK_MOVIES));
      })
      .finally(() => {
        setIsLoading(false);
        setIsRefreshing(false);
      });
  }, []);

  useEffect(() => {
    loadMovies(false);
  }, [loadMovies]);

  const filteredMovies = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return movies.filter((movie) => {
      const matchesFormat =
        selectedFormat === "Semua" || movie.format === selectedFormat;
      const matchesQuery =
        query.length === 0 ||
        movie.title.toLowerCase().includes(query) ||
        movie.genre.toLowerCase().includes(query) ||
        movie.director.toLowerCase().includes(query);
      return matchesFormat && matchesQuery;
    });
  }, [movies, searchQuery, selectedFormat]);

  const featuredMovie = useMemo(() => {
    if (searchQuery.trim().length > 0 || selectedFormat !== "Semua") {
      return null;
    }
    return filteredMovies[0] ?? null;
  }, [filteredMovies, searchQuery, selectedFormat]);

  const listMovies = useMemo(() => {
    if (!featuredMovie) {
      return filteredMovies;
    }
    return filteredMovies.slice(1);
  }, [filteredMovies, featuredMovie]);

  const goToDetail = useCallback(
    async (movie: Movie) => {
      await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Light);
      router.push({
        pathname: "/detail",
        params: {
          id: movie.id,
          title: movie.title,
          genre: movie.genre,
          tags: JSON.stringify(movie.tags),
          price: String(movie.price),
          description: movie.description,
          director: movie.director,
          releaseYear: movie.releaseYear,
          durationMinutes: String(movie.durationMinutes),
          ageRating: movie.ageRating,
          rating: movie.rating,
          reviewCount: movie.reviewCount,
          posterUrl: movie.posterUrl ?? "",
          bannerUrl: movie.bannerUrl ?? "",
          format: movie.format,
          studioName: movie.studioName,
        },
      });
    },
    [router],
  );

  const userInitial = (user?.email?.[0] ?? "T").toUpperCase();

  const renderMovieItem = useCallback(
    ({ item }: { item: Movie }) => (
      <Pressable
        style={({ pressed }) => [
          styles.movieCard,
          pressed && styles.cardPressed,
        ]}
        onPress={() => goToDetail(item)}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, rating ${item.rating}, harga ${formatRupiah(item.price)}`}
      >
        <View style={styles.posterContainer}>
          {item.posterUrl ? (
            <Image
              source={{ uri: item.posterUrl }}
              style={styles.posterImage}
              contentFit="cover"
              transition={220}
            />
          ) : (
            <View style={styles.posterFallback}>
              <Ionicons
                name="film-outline"
                size={28}
                color={Palette.textMuted}
              />
            </View>
          )}
        </View>

        <View style={styles.movieBody}>
          <View style={styles.movieTopRow}>
            <View style={styles.ratingInline}>
              <Ionicons name="star" size={13} color={Palette.gold} />
              <Text style={styles.ratingValue}>{item.rating}</Text>
            </View>
            <Text style={styles.metaText}>
              {item.ageRating} • {formatDuration(item.durationMinutes)}
            </Text>
          </View>

          <Text style={styles.movieTitle} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={styles.movieGenre} numberOfLines={1}>
            {item.genre}
          </Text>

          <View style={styles.movieBottomRow}>
            <Text style={styles.priceText}>{formatRupiah(item.price)}</Text>
            <View style={styles.formatBadge}>
              <Text style={styles.formatBadgeText}>{item.format}</Text>
            </View>
          </View>
        </View>
      </Pressable>
    ),
    [goToDetail],
  );

  const listHeader = (
    <View style={styles.headerWrapper}>
      <View style={styles.topBar}>
        <View style={styles.locationBlock}>
          <Text style={styles.appTitle}>Tixify</Text>
          <Pressable
            style={styles.locationPill}
            onPress={() => {
              triggerSelectionHaptic();
              router.push("/nearby-cinema");
            }}
            accessibilityRole="button"
            accessibilityLabel="Pilih bioskop terdekat di Malang"
          >
            <Ionicons name="location-sharp" size={14} color={Palette.primary} />
            <Text style={styles.locationText}>Malang • Bioskop</Text>
            <Ionicons
              name="chevron-down"
              size={14}
              color={Palette.textSecondary}
            />
          </Pressable>
        </View>

        <View style={styles.topActions}>
          <Pressable
            style={({ pressed }) => [
              styles.iconCircle,
              pressed && styles.cardPressed,
            ]}
            onPress={() => {
              triggerSelectionHaptic();
              router.push("/local");
            }}
            accessibilityRole="button"
            accessibilityLabel="Pengingat Tayang"
          >
            <Ionicons
              name="notifications-outline"
              size={20}
              color={Palette.textPrimary}
            />
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.avatarCircle,
              pressed && styles.cardPressed,
            ]}
            onPress={() => {
              triggerSelectionHaptic();
              router.push("/profile");
            }}
            accessibilityRole="button"
            accessibilityLabel="Buka profil akun"
          >
            <Text style={styles.avatarLetter}>{userInitial}</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={19} color={Palette.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Cari judul film atau sutradara..."
          placeholderTextColor={Palette.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
          accessibilityLabel="Cari film"
        />
        {searchQuery.length > 0 && (
          <Pressable
            onPress={() => setSearchQuery("")}
            style={styles.clearButton}
            accessibilityRole="button"
            accessibilityLabel="Hapus pencarian"
          >
            <Ionicons
              name="close-circle"
              size={18}
              color={Palette.textSecondary}
            />
          </Pressable>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickRow}
      >
        {QUICK_ROUTES.map((item) => (
          <Pressable
            key={item.route}
            style={({ pressed }) => [
              styles.quickChip,
              pressed && styles.cardPressed,
            ]}
            onPress={() => {
              triggerSelectionHaptic();
              router.push(item.route);
            }}
            accessibilityRole="button"
            accessibilityLabel={item.label}
          >
            <Ionicons
              name={item.icon}
              size={16}
              color={
                item.route === "/e-ticket" ? Palette.gold : Palette.textPrimary
              }
            />
            <Text style={styles.quickChipText}>{item.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {errorMessage ? (
        <View style={styles.noticeBanner}>
          <Ionicons
            name="cloud-offline-outline"
            size={17}
            color={Palette.gold}
          />
          <Text style={styles.noticeText}>{errorMessage}</Text>
        </View>
      ) : null}

      {featuredMovie ? (
        <Pressable
          style={({ pressed }) => [
            styles.heroCard,
            pressed && styles.cardPressed,
          ]}
          onPress={() => goToDetail(featuredMovie)}
          accessibilityRole="button"
          accessibilityLabel={`Film unggulan ${featuredMovie.title}, beli tiket`}
        >
          {featuredMovie.bannerUrl || featuredMovie.posterUrl ? (
            <Image
              source={{
                uri: featuredMovie.bannerUrl || featuredMovie.posterUrl,
              }}
              style={styles.heroImage}
              contentFit="cover"
              transition={260}
            />
          ) : (
            <View style={[styles.heroImage, styles.posterFallback]} />
          )}

          <LinearGradient
            colors={[
              "rgba(14, 16, 21, 0.08)",
              "rgba(14, 16, 21, 0.58)",
              "rgba(14, 16, 21, 0.96)",
            ]}
            locations={[0, 0.52, 1]}
            style={styles.heroOverlay}
          >
            <View style={styles.heroTopBadges}>
              <View style={styles.heroRatingPill}>
                <Ionicons name="star" size={13} color={Palette.gold} />
                <Text style={styles.heroRatingText}>
                  {featuredMovie.rating}
                </Text>
              </View>
              <View style={styles.heroFormatPill}>
                <Text style={styles.heroFormatText}>
                  {featuredMovie.format}
                </Text>
              </View>
            </View>

            <View style={styles.heroBottom}>
              <Text style={styles.heroTitle} numberOfLines={2}>
                {featuredMovie.title}
              </Text>
              <Text style={styles.heroMeta} numberOfLines={1}>
                {featuredMovie.ageRating} •{" "}
                {formatDuration(featuredMovie.durationMinutes)} •{" "}
                {featuredMovie.studioName}
              </Text>

              <View style={styles.heroActionRow}>
                <View style={styles.heroCta}>
                  <Text style={styles.heroCtaText}>
                    Pesan Tiket • {formatRupiah(featuredMovie.price)}
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={16}
                    color={Palette.onPrimary}
                  />
                </View>
              </View>
            </View>
          </LinearGradient>
        </Pressable>
      ) : null}

      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Sedang Tayang</Text>
        <Text style={styles.sectionCount}>{filteredMovies.length} film</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {FORMAT_FILTERS.map((filter) => {
          const active = selectedFormat === filter;
          return (
            <Pressable
              key={filter}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => {
                triggerSelectionHaptic();
                setSelectedFormat(filter);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[
                  styles.filterChipText,
                  active && styles.filterChipTextActive,
                ]}
              >
                {filter}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.container}>
      {isLoading ? (
        <View style={[styles.loadingState, { paddingTop: insets.top }]}>
          <ActivityIndicator size="large" color={Palette.primary} />
          <Text style={styles.loadingText}>Memuat jadwal film terbaru...</Text>
        </View>
      ) : (
        <FlatList
          data={listMovies}
          keyExtractor={(item) => item.id}
          renderItem={renderMovieItem}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons
                name="film-outline"
                size={34}
                color={Palette.textMuted}
              />
              <Text style={styles.emptyTitle}>Film tidak ditemukan</Text>
              <Text style={styles.emptyDesc}>
                Coba ubah kata kunci pencarian atau pilih filter format lainnya.
              </Text>
              {(searchQuery.length > 0 || selectedFormat !== "Semua") && (
                <Pressable
                  style={styles.resetButton}
                  onPress={() => {
                    setSearchQuery("");
                    setSelectedFormat("Semua");
                  }}
                >
                  <Text style={styles.resetButtonText}>Reset Filter</Text>
                </Pressable>
              )}
            </View>
          }
          contentContainerStyle={[
            styles.listContent,
            {
              paddingTop: Math.max(insets.top + 12, 20),
              paddingBottom: Math.max(insets.bottom + 28, 36),
            },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadMovies(true)}
              tintColor={Palette.primary}
              colors={[Palette.primary]}
            />
          }
        />
      )}
    </View>
  );
}
