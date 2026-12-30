import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const LEGACY_TICKET_STORAGE_KEY = "tixify_saved_etickets_v1";
const USER_TICKET_STORAGE_PREFIX = "tixify_saved_etickets_v2_";
const MAX_SAVED_TICKETS = 10;

export interface SavedTicket {
  userId: string;
  orderId: string;
  bookingCode: string;
  movieTitle: string;
  movieGenre: string;
  moviePrice: string;
  unitPrice?: string;
  posterUrl: string;
  format: string;
  cinemaName: string;
  cinemaAddress: string;
  studioName: string;
  showDate: string;
  showTime: string;
  seats: string;
  ticketCount: string;
  distanceKm?: string;
  purchasedAt: string;
}

export type NewTicketInput = Omit<SavedTicket, "purchasedAt" | "userId">;

interface SupabaseTicketRow {
  user_id: string;
  order_id: string;
  booking_code: string;
  movie_title: string;
  movie_genre: string | null;
  movie_price: string;
  unit_price: string | null;
  poster_url: string | null;
  format: string | null;
  cinema_name: string;
  cinema_address: string | null;
  studio_name: string | null;
  show_date: string;
  show_time: string;
  seats: string;
  ticket_count: string | null;
  distance_km: string | null;
  purchased_at: string;
}

function getUserTicketStorageKey(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${USER_TICKET_STORAGE_PREFIX}${safeId}`;
}

async function readRawKey(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    if (typeof localStorage === "undefined") {
      return null;
    }
    return localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function writeRawKey(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, value);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteRawKey(key: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(key);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

/**
 * Menghapus key penyimpanan global lama (v1) agar tiket lintas akun tidak lagi terbaca.
 */
export async function clearLegacyGlobalTicketStorage(): Promise<void> {
  try {
    await deleteRawKey(LEGACY_TICKET_STORAGE_KEY);
  } catch {
    // Abaikan jika key sudah tidak ada
  }
}

async function readUserLocalTickets(userId: string): Promise<SavedTicket[]> {
  try {
    const raw = await readRawKey(getUserTicketStorageKey(userId));
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return (parsed as SavedTicket[]).filter(
      (item) => item && item.userId === userId,
    );
  } catch {
    return [];
  }
}

async function writeUserLocalTickets(
  userId: string,
  tickets: SavedTicket[],
): Promise<void> {
  const key = getUserTicketStorageKey(userId);
  const ownedTickets = tickets
    .filter((item) => item.userId === userId)
    .slice(0, MAX_SAVED_TICKETS);

  if (ownedTickets.length === 0) {
    try {
      await deleteRawKey(key);
    } catch {
      // Abaikan jika key tidak ada
    }
    return;
  }

  // Pada native SecureStore ada batas ukuran nilai; pangkas bertahap jika payload terlalu besar.
  let limit = ownedTickets.length;
  while (limit >= 1) {
    try {
      await writeRawKey(key, JSON.stringify(ownedTickets.slice(0, limit)));
      return;
    } catch (error) {
      if (limit === 1) {
        console.warn("Gagal menulis cache tiket lokal akun:", error);
        return;
      }
      limit = Math.max(1, Math.floor(limit / 2));
    }
  }
}

function mapRowToSavedTicket(row: SupabaseTicketRow): SavedTicket {
  return {
    userId: row.user_id,
    orderId: row.order_id,
    bookingCode: row.booking_code,
    movieTitle: row.movie_title,
    movieGenre: row.movie_genre ?? "",
    moviePrice: row.movie_price,
    unitPrice: row.unit_price ?? undefined,
    posterUrl: row.poster_url ?? "",
    format: row.format ?? "IMAX 2D",
    cinemaName: row.cinema_name,
    cinemaAddress: row.cinema_address ?? "",
    studioName: row.studio_name ?? "Studio 1",
    showDate: row.show_date,
    showTime: row.show_time,
    seats: row.seats,
    ticketCount: row.ticket_count ?? "1",
    distanceKm: row.distance_km ?? undefined,
    purchasedAt: row.purchased_at,
  };
}

/**
 * Mengambil seluruh daftar E-Tiket milik userId tertentu dari Supabase (dengan RLS)
 * dan menyinkronkannya ke cache lokal khusus akun tersebut.
 */
export async function loadSavedTickets(userId: string): Promise<SavedTicket[]> {
  if (!userId) {
    return [];
  }

  await clearLegacyGlobalTicketStorage();

  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from("tickets")
        .select(
          "user_id, order_id, booking_code, movie_title, movie_genre, movie_price, unit_price, poster_url, format, cinema_name, cinema_address, studio_name, show_date, show_time, seats, ticket_count, distance_km, purchased_at",
        )
        .eq("user_id", userId)
        .order("purchased_at", { ascending: false })
        .limit(MAX_SAVED_TICKETS);

      if (!error && Array.isArray(data)) {
        const remoteTickets = (data as SupabaseTicketRow[]).map(
          mapRowToSavedTicket,
        );
        await writeUserLocalTickets(userId, remoteTickets);
        return remoteTickets;
      }

      if (error) {
        console.warn(
          "Gagal memuat E-Tiket dari Supabase, memakai cache lokal akun:",
          error.message,
        );
      }
    } catch (error) {
      console.warn(
        "Kesalahan jaringan saat memuat E-Tiket, memakai cache lokal akun:",
        error,
      );
    }
  }

  return readUserLocalTickets(userId);
}

/**
 * Menyimpan tiket baru milik userId ke Supabase (dengan RLS) dan cache lokal per akun.
 */
export async function saveBookedTicket(
  userId: string,
  ticket: NewTicketInput,
): Promise<SavedTicket[]> {
  if (!userId) {
    return [];
  }

  await clearLegacyGlobalTicketStorage();

  const existing = await readUserLocalTickets(userId);
  const nextEntry: SavedTicket = {
    ...ticket,
    userId,
    purchasedAt: new Date().toISOString(),
  };

  const filtered = existing.filter((item) => item.orderId !== nextEntry.orderId);
  const updated = [nextEntry, ...filtered].slice(0, MAX_SAVED_TICKETS);

  await writeUserLocalTickets(userId, updated);

  if (isSupabaseConfigured) {
    try {
      const { error } = await supabase.from("tickets").upsert(
        {
          user_id: userId,
          order_id: nextEntry.orderId,
          booking_code: nextEntry.bookingCode,
          movie_title: nextEntry.movieTitle,
          movie_genre: nextEntry.movieGenre,
          movie_price: nextEntry.moviePrice,
          unit_price: nextEntry.unitPrice ?? null,
          poster_url: nextEntry.posterUrl,
          format: nextEntry.format,
          cinema_name: nextEntry.cinemaName,
          cinema_address: nextEntry.cinemaAddress,
          studio_name: nextEntry.studioName,
          show_date: nextEntry.showDate,
          show_time: nextEntry.showTime,
          seats: nextEntry.seats,
          ticket_count: nextEntry.ticketCount,
          distance_km: nextEntry.distanceKm ?? null,
          purchased_at: nextEntry.purchasedAt,
        },
        { onConflict: "user_id,order_id" },
      );

      if (error) {
        console.warn("Gagal menyimpan E-Tiket ke Supabase:", error.message);
      }
    } catch (error) {
      console.warn("Kesalahan jaringan saat menyimpan E-Tiket ke Supabase:", error);
    }
  }

  return updated;
}

/**
 * Mengambil E-Tiket terakhir yang dipesan oleh userId tertentu.
 */
export async function getLatestSavedTicket(
  userId: string,
): Promise<SavedTicket | null> {
  const tickets = await loadSavedTickets(userId);
  return tickets[0] ?? null;
}
