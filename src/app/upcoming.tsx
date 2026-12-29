import {
    MaxContentWidth,
    Palette,
    Radius,
    formatRupiah,
} from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { type Movie, formatDuration } from "@/lib/movies";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    FlatList,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const DEFAULT_UPCOMING_MOVIES: Movie[] = [
  {
    id: "upcoming-1",
    title: "Dune: Messiah",
    genre: "Fiksi Ilmiah • Petualangan (2026)",
    tags: ["Fiksi Ilmiah", "Petualangan", "IMAX 3D"],
    price: 60000,
    description:
      "Melanjutkan kisah Paul Atreides sebagai Kaisar Arrakis yang menghadapi konsekuensi politik dan ramalan masa depan di seluruh galaksi.",
    director: "Denis Villeneuve",
    releaseYear: "2026",
    durationMinutes: 158,
    ageRating: "13+",
    rating: "4.9",
    reviewCount: "Segera Tayang",
    format: "IMAX 3D",
    studioName: "Studio 1 (IMAX)",
  },
  {
    id: "upcoming-2",
    title: "Spider-Man: Brand New Day",
    genre: "Aksi • Pahlawan Super (2026)",
    tags: ["Aksi", "Superhero", "IMAX 2D"],
    price: 55000,
    description:
      "Babak baru kehidupan Peter Parker di New York setelah dunia melupakan identitas aslinya, menghadapi ancaman baru yang menguji tekadnya.",
    director: "Destin Daniel Cretton",
    releaseYear: "2026",
    durationMinutes: 142,
    ageRating: "13+",
    rating: "4.8",
    reviewCount: "Segera Tayang",
    format: "IMAX 2D",
    studioName: "Studio 2 (IMAX)",
  },
  {
    id: "upcoming-3",
    title: "The Odyssey",
    genre: "Sejarah • Drama Epik (2026)",
    tags: ["Sejarah", "Drama", "Dolby Atmos"],
    price: 65000,
    description:
      "Adaptasi epik perjalanan panjang Odysseus mengarungi lautan penuh rintangan demi kembali ke tanah airnya di Ithaca.",
    director: "Christopher Nolan",
    releaseYear: "2026",
    durationMinutes: 164,
    ageRating: "13+",
    rating: "4.9",
    reviewCount: "Segera Tayang",
    format: "Dolby Atmos",
    studioName: "Studio 1 (Dolby)",
  },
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

const fetchUserUpcomingMovies = async (userId: string): Promise<Movie[]> => {
  const { data, error } = await supabase
    .from("upcoming_films")
    .select("id, title, genre, price, description")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(6);

  if (error || !data || data.length === 0) {
    return [];
  }

  return data.map((item, idx) => ({
    id: String(item.id),
    title: item.title,
    genre: item.genre,
    tags: ["Segera Tayang", "IMAX 2D"],
    price: Number(item.price),
    description: item.description,
    director: "Tixify Premiere",
    releaseYear: "2026",
    durationMinutes: 135 + idx * 10,
    ageRating: "13+",
    rating: "4.8",
    reviewCount: "Pre-Sale",
    format: "IMAX 2D",
    studioName: `Studio ${idx + 1} (IMAX)`,
  }));
};

export default function UpcomingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [movies, setMovies] = useState<Movie[]>(DEFAULT_UPCOMING_MOVIES);

  useEffect(() => {
    let isMounted = true;

    const loadUpcoming = async () => {
      if (!isSupabaseConfigured || !user?.id) {
        return;
      }

      const upcomingMovies = await fetchUserUpcomingMovies(user.id);
      if (isMounted && upcomingMovies.length > 0) {
        setMovies(upcomingMovies);
      }
    };

    loadUpcoming();

    return () => {
      isMounted = false;
    };
  }, [user?.id]);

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
          format: movie.format,
          studioName: movie.studioName,
        },
      });
    },
    [router],
  );

  const userInitial = (user?.email?.[0] ?? "A").toUpperCase();

  return (
    <View style={styles.container}>
      <FlatList
        data={movies}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: Math.max(insets.top + 12, 20),
            paddingBottom: Math.max(insets.bottom + 28, 36),
          },
        ]}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.topBar}>
              <View>
                <Text style={styles.appTitle}>Segera Tayang</Text>
                <Text style={styles.subtitle}>
                  Daftar film rilis eksklusif 2026
                </Text>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.avatarCircle,
                  pressed && styles.pressed,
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
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    triggerSelectionHaptic();
                    router.push(item.route);
                  }}
                >
                  <Ionicons
                    name={item.icon}
                    size={16}
                    color={
                      item.route === "/e-ticket"
                        ? Palette.gold
                        : Palette.textPrimary
                    }
                  />
                  <Text style={styles.quickChipText}>{item.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            onPress={() => goToDetail(item)}
            accessibilityRole="button"
            accessibilityLabel={`Film segera tayang ${item.title}`}
          >
            <View style={styles.cardTopRow}>
              <View style={styles.upcomingBadge}>
                <Ionicons
                  name="calendar-outline"
                  size={13}
                  color={Palette.gold}
                />
                <Text style={styles.upcomingBadgeText}>PRE-SALE 2026</Text>
              </View>
              <Text style={styles.durationText}>
                {item.ageRating} • {formatDuration(item.durationMinutes)}
              </Text>
            </View>

            <Text style={styles.movieTitle}>{item.title}</Text>
            <Text style={styles.movieGenre}>{item.genre}</Text>
            <Text style={styles.movieDesc} numberOfLines={2}>
              {item.description}
            </Text>

            <View style={styles.cardFooter}>
              <View>
                <Text style={styles.priceLabel}>Mulai dari</Text>
                <Text style={styles.priceValue}>
                  {formatRupiah(item.price)}
                </Text>
              </View>

              <View style={styles.ctaPill}>
                <Text style={styles.ctaPillText}>Pesan Awal</Text>
                <Ionicons
                  name="arrow-forward"
                  size={15}
                  color={Palette.onPrimary}
                />
              </View>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  listContent: {
    paddingHorizontal: 18,
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
  },
  headerBlock: {
    marginBottom: 8,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  appTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: Palette.textPrimary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: Palette.textSecondary,
    marginTop: 2,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    backgroundColor: Palette.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarLetter: {
    fontSize: 16,
    fontWeight: "800",
    color: Palette.onPrimary,
  },
  quickRow: {
    gap: 10,
    paddingBottom: 16,
  },
  quickChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Palette.surface,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: Radius.pill,
  },
  quickChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: Palette.textPrimary,
  },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 18,
    marginBottom: 14,
  },
  pressed: {
    opacity: 0.84,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  upcomingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Palette.goldSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  upcomingBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: Palette.gold,
    letterSpacing: 0.6,
  },
  durationText: {
    fontSize: 12,
    color: Palette.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  movieTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: Palette.textPrimary,
    marginBottom: 4,
  },
  movieGenre: {
    fontSize: 13,
    color: Palette.textSecondary,
    marginBottom: 10,
  },
  movieDesc: {
    fontSize: 14,
    color: Palette.textSecondary,
    lineHeight: 20,
    marginBottom: 16,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  priceLabel: {
    fontSize: 11,
    color: Palette.textMuted,
  },
  priceValue: {
    fontSize: 16,
    fontWeight: "800",
    color: Palette.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  ctaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Palette.primary,
    paddingHorizontal: 16,
    minHeight: 44,
    borderRadius: Radius.md,
  },
  ctaPillText: {
    color: Palette.onPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
});
