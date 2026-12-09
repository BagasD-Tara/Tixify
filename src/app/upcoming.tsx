import { useAuth } from "@/context/auth";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { styles } from "@/styles/index.styles";
import { Link, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";

interface Movie {
  id: string;
  title: string;
  genre: string;
  price: number;
  description: string;
}

const DEFAULT_UPCOMING_MOVIES: Movie[] = [
  {
    id: "upcoming-1",
    title: "Dune: Messiah",
    genre: "Sci-Fi / Adventure (Upcoming 2026)",
    price: 60000,
    description:
      "Melanjutkan kisah Paul Atreides sebagai Kaisar Arrakis yang menghadapi konsekuensi politik dan ramalan masa depan di seluruh galaksi.",
  },
  {
    id: "upcoming-2",
    title: "Spider-Man: Brand New Day",
    genre: "Action / Superhero (Upcoming 2026)",
    price: 55000,
    description:
      "Babak baru kehidupan Peter Parker di New York setelah dunia melupakan identitas aslinya, menghadapi ancaman baru yang menguji tekadnya.",
  },
  {
    id: "upcoming-3",
    title: "The Odyssey",
    genre: "Historical / Epic Drama (Upcoming 2026)",
    price: 65000,
    description:
      "Adaptasi epik perjalanan panjang Odysseus mengarungi lautan penuh rintangan demi kembali ke tanah airnya di Ithaca.",
  },
];

const fetchUserUpcomingMovies = async (userId: string): Promise<Movie[]> => {
  const { data, error } = await supabase
    .from("upcoming_films")
    .select("id, title, genre, price, description")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(3);

  if (error || !data || data.length === 0) {
    return [];
  }

  return data.map((item) => ({
    id: String(item.id),
    title: item.title,
    genre: item.genre,
    price: Number(item.price),
    description: item.description,
  }));
};

export default function UpcomingScreen() {
  const router = useRouter();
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

  const goToDetail = (movie: Movie) => {
    router.push({
      pathname: "/detail",
      params: {
        id: movie.id,
        title: movie.title,
        genre: movie.genre,
        price: movie.price.toString(),
        description: movie.description,
      },
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.headerText}>Tixify - Upcoming Film</Text>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 14,
          marginBottom: 14,
        }}
      >
        <Link href="/profile" style={{ color: "#38bdf8", fontWeight: "600" }}>
          Lihat Pengguna →
        </Link>
        <Link
          href="/nearby-cinema"
          style={{ color: "#22e409", fontWeight: "600" }}
        >
          Bioskop Terdekat (GPS) →
        </Link>
        <Link href="/e-ticket" style={{ color: "#e9a40e", fontWeight: "600" }}>
          E-Ticket &amp; Mode Scan →
        </Link>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
        {movies.map((movie) => (
          <View key={movie.id} style={styles.card}>
            <View style={styles.textContainer}>
              <TouchableOpacity onPress={() => goToDetail(movie)}>
                <Text style={styles.movieTitle}>{movie.title} ↗</Text>
              </TouchableOpacity>
              <Text style={styles.movieInfo}>Genre: {movie.genre}</Text>
            </View>

            <View
              style={{
                backgroundColor: "#e9a40e",
                paddingVertical: 6,
                paddingHorizontal: 12,
                borderRadius: 8,
              }}
            >
              <Text style={styles.moviePrice}>Rp {movie.price}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

