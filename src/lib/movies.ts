export interface ApiFilm {
  id: string;
  title: string;
  description: string;
  director: string;
  release_date: string;
  running_time?: string;
  rt_score?: string;
  image?: string;
  movie_banner?: string;
}

export interface Movie {
  id: string;
  title: string;
  genre: string;
  tags: string[];
  price: number;
  description: string;
  director: string;
  releaseYear: string;
  durationMinutes: number;
  ageRating: string;
  rating: string;
  reviewCount: string;
  posterUrl?: string;
  bannerUrl?: string;
  format: string;
  studioName: string;
}

export interface ShowDateOption {
  id: string;
  dayShort: string;
  dateNum: string;
  monthShort: string;
  fullLabel: string;
}

export interface CinemaInfo {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  studioType: string;
  defaultStudio: string;
}

export const API_URL = "https://ghibliapi.vercel.app/films";

export const MALANG_CINEMAS: CinemaInfo[] = [
  {
    id: "movimax-dinoyo",
    name: "Movimax Dinoyo",
    address: "Mall Dinoyo City Lt. 3, Jl. MT Haryono No. 195, Malang",
    latitude: -7.9367,
    longitude: 112.6066,
    studioType: "Regular & Deluxe",
    defaultStudio: "Studio 1 (Deluxe)",
  },
  {
    id: "xxi-matos",
    name: "Cinema XXI Matos",
    address: "Malang Town Square Lt. Upper Ground, Jl. Veteran No. 2, Malang",
    latitude: -7.9565,
    longitude: 112.6186,
    studioType: "Deluxe & The Premiere",
    defaultStudio: "Studio 2 (IMAX)",
  },
  {
    id: "cgv-mcp",
    name: "CGV Malang City Point",
    address: "Malang City Point Lt. 2, Jl. Terusan Dieng No. 32, Malang",
    latitude: -7.9776,
    longitude: 112.6119,
    studioType: "Regular & Satin Suite",
    defaultStudio: "Audi 1 (Satin)",
  },
  {
    id: "movimax-sarinah",
    name: "Movimax Sarinah",
    address: "Mall Sarinah Lt. 2, Jl. Basuki Rahmat No. 2A, Malang",
    latitude: -7.9818,
    longitude: 112.6305,
    studioType: "Regular & Executive",
    defaultStudio: "Studio 3 (Executive)",
  },
  {
    id: "xxi-araya",
    name: "Araya XXI",
    address: "Plaza Araya Lt. 2, Jl. Blimbing Indah Megah No. 2, Malang",
    latitude: -7.9355,
    longitude: 112.6512,
    studioType: "Deluxe",
    defaultStudio: "Studio 1 (Deluxe)",
  },
];

export const SHOWTIME_SLOTS = ["13:15", "15:45", "18:30", "21:15", "23:45"];

const ID_DAYS = ["MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"];
const ID_MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MEI",
  "JUN",
  "JUL",
  "AGU",
  "SEP",
  "OKT",
  "NOV",
  "DES",
];

export function buildUpcomingDates(count = 6): ShowDateOption[] {
  const base = new Date();
  const options: ShowDateOption[] = [];

  for (let i = 0; i < count; i += 1) {
    const next = new Date(base);
    next.setDate(base.getDate() + i);
    const dayShort = ID_DAYS[next.getDay()];
    const dateNum = String(next.getDate()).padStart(2, "0");
    const monthShort = ID_MONTHS[next.getMonth()];

    options.push({
      id: `${next.getFullYear()}-${next.getMonth() + 1}-${next.getDate()}`,
      dayShort,
      dateNum,
      monthShort,
      fullLabel: `${dayShort}, ${dateNum} ${monthShort}`,
    });
  }

  return options;
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "2j 05m";
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}j ${String(m).padStart(2, "0")}m` : `${m}m`;
}

function scoreToFiveStar(rtScore?: string, index = 0): string {
  const parsed = Number(rtScore);
  if (Number.isFinite(parsed) && parsed > 0) {
    const scaled = Math.min(5, Math.max(3.6, (parsed / 100) * 5));
    return scaled.toFixed(1);
  }
  const fallback = 4.6 + ((index % 4) * 0.1);
  return Math.min(4.9, fallback).toFixed(1);
}

const FORMAT_CYCLE = ["IMAX 2D", "IMAX 3D", "Dolby Atmos", "Deluxe 2D"];
const AGE_CYCLE = ["SU", "13+", "13+", "SU"];
const SECONDARY_GENRE_CYCLE = ["Fantasi", "Petualangan", "Drama", "Keluarga"];

export const FALLBACK_MOVIES: Movie[] = [
  {
    id: "fallback-spirited-away",
    title: "Spirited Away",
    genre: "Animasi • Fantasi (2001)",
    tags: ["Animasi", "Fantasi", "IMAX 2D"],
    price: 50000,
    description:
      "Chihiro tersesat ke dunia roh misterius saat pindah rumah bersama orang tuanya. Ia harus bekerja di pemandian milik penyihir Yubaba demi menyelamatkan keluarganya dan menemukan jalan pulang.",
    director: "Hayao Miyazaki",
    releaseYear: "2001",
    durationMinutes: 125,
    ageRating: "SU",
    rating: "4.9",
    reviewCount: "14,2 rb ulasan",
    format: "IMAX 2D",
    studioName: "Studio 1 (IMAX)",
  },
  {
    id: "fallback-howls-castle",
    title: "Howl's Moving Castle",
    genre: "Animasi • Petualangan (2004)",
    tags: ["Animasi", "Petualangan", "Dolby Atmos"],
    price: 55000,
    description:
      "Sophie, pembuat topi muda yang dikutuk menjadi wanita tua, berlindung di kastil berjalan milik penyihir misterius bernama Howl di tengah konflik dua kerajaan.",
    director: "Hayao Miyazaki",
    releaseYear: "2004",
    durationMinutes: 119,
    ageRating: "13+",
    rating: "4.8",
    reviewCount: "11,6 rb ulasan",
    format: "Dolby Atmos",
    studioName: "Studio 2 (Dolby)",
  },
  {
    id: "fallback-princess-mononoke",
    title: "Princess Mononoke",
    genre: "Animasi • Aksi (1997)",
    tags: ["Animasi", "Aksi", "IMAX 3D"],
    price: 50000,
    description:
      "Pangeran Ashitaka melakukan perjalanan ke barat untuk menyembuhkan kutukan di lengannya, lalu terperangkap dalam perang antara dewa hutan dan kota besi.",
    director: "Hayao Miyazaki",
    releaseYear: "1997",
    durationMinutes: 134,
    ageRating: "13+",
    rating: "4.9",
    reviewCount: "12,8 rb ulasan",
    format: "IMAX 3D",
    studioName: "Studio 1 (IMAX)",
  },
];

export async function fetchMovies(): Promise<Movie[]> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(API_URL, { signal: controller.signal });

    if (!response.ok) {
      return Promise.reject(
        new Error(`Gagal mengambil data API (status: ${response.status})`),
      );
    }

    const data: ApiFilm[] = await response.json();

    if (!Array.isArray(data) || data.length === 0) {
      return Promise.reject(new Error("Data film kosong"));
    }

    const mappedMovies: Movie[] = data.map((item, index) => {
      const format = FORMAT_CYCLE[index % FORMAT_CYCLE.length];
      const secondaryGenre =
        SECONDARY_GENRE_CYCLE[index % SECONDARY_GENRE_CYCLE.length];
      const durationMinutes = Number(item.running_time) || 118;
      const reviewThousands = (4.2 + ((index * 1.7) % 10.5)).toFixed(1).replace(".", ",");

      return {
        id: item.id,
        title: item.title,
        genre: `Animasi • ${secondaryGenre} (${item.release_date})`,
        tags: ["Animasi", secondaryGenre, format],
        price: 45000 + (index % 3) * 5000,
        description: item.description,
        director: item.director || "Studio Ghibli",
        releaseYear: item.release_date || "2026",
        durationMinutes,
        ageRating: AGE_CYCLE[index % AGE_CYCLE.length],
        rating: scoreToFiveStar(item.rt_score, index),
        reviewCount: `${reviewThousands} rb ulasan`,
        posterUrl: item.image,
        bannerUrl: item.movie_banner || item.image,
        format,
        studioName: `Studio ${(index % 3) + 1} (${format.split(" ")[0]})`,
      };
    });

    return Promise.resolve(mappedMovies);
  } catch (error) {
    return Promise.reject(error);
  } finally {
    clearTimeout(timeoutId);
  }
}

export function generateBookingCode(movieTitle: string, seats: string[]): string {
  const initials = movieTitle
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("")
    .padEnd(2, "X");

  let hash = 0;
  const seed = `${movieTitle}-${seats.join(",")}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 10000;
  }
  const num = String(Math.abs(hash)).padStart(4, "0");
  const suffix = String(Math.max(10, (seats.length * 13 + 10) % 99));
  return `${initials}-${num}-${suffix}`;
}

