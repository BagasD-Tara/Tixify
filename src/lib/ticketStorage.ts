import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const TICKET_STORAGE_KEY = "tixify_saved_etickets_v1";
const MAX_SAVED_TICKETS = 10;

export interface SavedTicket {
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

async function readRawStorage(): Promise<string | null> {
  if (Platform.OS === "web") {
    if (typeof localStorage === "undefined") {
      return null;
    }
    return localStorage.getItem(TICKET_STORAGE_KEY);
  }
  return SecureStore.getItemAsync(TICKET_STORAGE_KEY);
}

async function writeRawStorage(value: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(TICKET_STORAGE_KEY, value);
    }
    return;
  }
  await SecureStore.setItemAsync(TICKET_STORAGE_KEY, value);
}

/**
 * Mengambil seluruh daftar E-Tiket yang tersimpan permanen di perangkat.
 * Tetap tersedia walaupun aplikasi ditutup dan dibuka kembali (app restart).
 */
export async function loadSavedTickets(): Promise<SavedTicket[]> {
  try {
    const raw = await readRawStorage();
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed as SavedTicket[];
  } catch {
    return [];
  }
}

/**
 * Menyimpan tiket baru ke urutan teratas penyimpanan permanen (deduplikasi by orderId).
 */
export async function saveBookedTicket(
  ticket: Omit<SavedTicket, "purchasedAt">,
): Promise<SavedTicket[]> {
  const existing = await loadSavedTickets();
  const nextEntry: SavedTicket = {
    ...ticket,
    purchasedAt: new Date().toISOString(),
  };

  const filtered = existing.filter(
    (item) =>
      item.orderId !== nextEntry.orderId &&
      item.bookingCode !== nextEntry.bookingCode,
  );
  const updated = [nextEntry, ...filtered].slice(0, MAX_SAVED_TICKETS);

  try {
    await writeRawStorage(JSON.stringify(updated));
  } catch (error) {
    console.warn("Gagal menyimpan tiket ke penyimpanan permanen:", error);
  }

  return updated;
}

/**
 * Mengambil E-Tiket terakhir yang dipesan pengguna.
 */
export async function getLatestSavedTicket(): Promise<SavedTicket | null> {
  const tickets = await loadSavedTickets();
  return tickets[0] ?? null;
}

