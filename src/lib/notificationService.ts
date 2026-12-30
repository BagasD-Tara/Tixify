/*
====================================================================
TABLE OF CONTENTS
1.1 IMPORT SECTION
1.2 TYPES & CONSTANTS SECTION
1.3 FOREGROUND NOTIFICATION HANDLER CONFIG
1.4 LOCAL & SCHEDULED NOTIFICATION FUNCTIONS
1.5 REMOTE PUSH REGISTRATION & ANDROID CHANNEL
1.6 REMOTE PUSH HTTP PAYLOAD DISPATCHER
1.7 IN-APP NOTIFICATION PAYLOAD ROUTING & TELEMETRY STORE
====================================================================
*/

// 1.1 IMPORT SECTION
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import type { Href, useRouter } from "expo-router";
import { Platform } from "react-native";

type AppRouter = ReturnType<typeof useRouter>;

// 1.2 TYPES & CONSTANTS SECTION
export const DEFAULT_ANDROID_CHANNEL_ID = "default";
export const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";

export type AllowedNotificationScreen =
  | "/"
  | "/local"
  | "/push"
  | "/e-ticket"
  | "/nearby-cinema"
  | "/detail"
  | "/profile";

export interface NotificationPayloadData {
  userId?: string;
  screen?: string;
  orderId?: string;
  promoCode?: string;
  discount?: number;
  movieTitle?: string;
  movieGenre?: string;
  moviePrice?: string;
  cinemaName?: string;
  cinemaAddress?: string;
  [key: string]: unknown;
}

export interface PushRegistrationResult {
  token: string | null;
  permissionStatus: string;
  isPhysicalDevice: boolean;
  channelConfigured: boolean;
  projectId: string | null;
  errorMessage: string | null;
}

export interface RemotePushMessageInput {
  to: string;
  title: string;
  body: string;
  data?: NotificationPayloadData;
}

export interface RemotePushSendResult {
  ok: boolean;
  statusMessage: string;
  rawResponse?: unknown;
}

export interface NotificationEventLog {
  id: string;
  type: "foreground" | "tapped" | "cold-start";
  title: string;
  body: string;
  targetScreen: string;
  data: NotificationPayloadData;
  timestamp: string;
}

const ALLOWED_SCREENS: AllowedNotificationScreen[] = [
  "/",
  "/local",
  "/push",
  "/e-ticket",
  "/nearby-cinema",
  "/detail",
  "/profile",
];

// 1.3 FOREGROUND NOTIFICATION HANDLER CONFIG
// Menginstruksikan OS agar tetap menampilkan spanduk dan suara saat aplikasi aktif di latar depan
export function configureForegroundNotificationHandler(): void {
  if (Platform.OS === "web") {
    return;
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

// Memastikan izin notifikasi tersedia sebelum menjadwalkan notifikasi lokal
export async function ensureLocalNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") {
    return false;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(DEFAULT_ANDROID_CHANNEL_ID, {
      name: "Tixify Cinema Notifications",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#38bdf8",
      sound: "default",
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  return finalStatus === "granted";
}

// 1.4 LOCAL & SCHEDULED NOTIFICATION FUNCTIONS

/**
 * Memicu notifikasi lokal instan (trigger: null) dengan muatan data kustom Tixify.
 */
export async function triggerInstantCinemaNotification(params?: {
  title?: string;
  body?: string;
  data?: NotificationPayloadData;
  userId?: string;
}): Promise<string> {
  const payloadData: NotificationPayloadData = params?.data
    ? {
        ...params.data,
        ...(params.userId ? { userId: params.userId } : {}),
      }
    : {
        ...(params?.userId ? { userId: params.userId } : {}),
        screen: "/e-ticket",
        orderId: "TIX-INSTANT-001",
        promoCode: "TIXIFY50",
        movieTitle: "Spirited Away",
        cinemaName: "Movimax Dinoyo",
      };

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: params?.title ?? "Promo Kilat Tixify! 🎬",
      body:
        params?.body ??
        "Diskon tiket 50% untuk film pilihan hari ini. Ketuk untuk membuka E-Ticket!",
      sound: "default",
      data: payloadData,
    },
    trigger: null,
  });

  return notificationId;
}

/**
 * Menjadwalkan notifikasi pengingat tayang tertunda berdasarkan detik (TIME_INTERVAL).
 * Mengembalikan notificationId unik agar dapat dibatalkan secara spesifik.
 */
export async function scheduleShowtimeReminder(options: {
  seconds: number;
  movieTitle?: string;
  cinemaName?: string;
  screen?: AllowedNotificationScreen;
  userId?: string;
}): Promise<string> {
  const movieTitle = options.movieTitle || "Spirited Away";
  const cinemaName = options.cinemaName || "Movimax Dinoyo";
  const safeSeconds = Math.max(1, Math.round(options.seconds));

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: `Pengingat Tayang: ${movieTitle} 🍿`,
      body: `Film di ${cinemaName} akan segera dimulai! Ketuk notifikasi untuk membuka E-Ticket.`,
      sound: "default",
      data: {
        ...(options.userId ? { userId: options.userId } : {}),
        screen: options.screen ?? "/e-ticket",
        orderId: `TIX-${Date.now().toString().slice(-4)}`,
        movieTitle,
        cinemaName,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: safeSeconds,
      repeats: false,
      channelId: Platform.OS === "android" ? DEFAULT_ANDROID_CHANNEL_ID : undefined,
    },
  });

  return notificationId;
}

/**
 * Menjadwalkan pengingat harian promo bioskop pada jam & menit tertentu (DAILY trigger - Codelab 1).
 */
export async function scheduleDailyPromoReminder(
  hour: number,
  minute: number,
  userId?: string,
): Promise<string> {
  const safeHour = Math.min(23, Math.max(0, Math.floor(hour)));
  const safeMinute = Math.min(59, Math.max(0, Math.floor(minute)));
  const formattedTime = `${String(safeHour).padStart(2, "0")}:${String(safeMinute).padStart(2, "0")}`;

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: "Waktunya Cek Jadwal Film Tixify! 🎟️",
      body: `Pengingat harian pukul ${formattedTime}: Promo tiket dan jadwal tayang terbaru sudah tersedia.`,
      sound: "default",
      data: {
        ...(userId ? { userId } : {}),
        screen: "/",
        promoCode: "DAILYMOVIE99",
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: safeHour,
      minute: safeMinute,
      channelId: Platform.OS === "android" ? DEFAULT_ANDROID_CHANNEL_ID : undefined,
    },
  });

  return notificationId;
}

/**
 * Membatalkan satu notifikasi terjadwal spesifik berdasarkan notificationId (Codelab 2).
 * Tidak menghapus antrean notifikasi terjadwal lainnya.
 */
export async function cancelSpecificReminder(
  notificationId: string,
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

/**
 * Menghapus notifikasi terjadwal (khusus milik userId jika diberikan) dan membersihkan baki aktif.
 */
export async function clearAllReminders(userId?: string): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }

  if (userId) {
    const owned = await getScheduledReminders(userId);
    await Promise.all(
      owned.map((item) =>
        Notifications.cancelScheduledNotificationAsync(item.identifier),
      ),
    );
  } else {
    await Notifications.cancelAllScheduledNotificationsAsync();
  }
  await Notifications.dismissAllNotificationsAsync();
}

/**
 * Mengambil daftar notifikasi yang sedang terjadwal di perangkat.
 * Jika userId diberikan, hanya mengembalikan pengingat milik akun tersebut.
 */
export async function getScheduledReminders(
  userId?: string,
): Promise<Notifications.NotificationRequest[]> {
  if (Platform.OS === "web") {
    return [];
  }

  const all = await Notifications.getAllScheduledNotificationsAsync();
  if (!userId) {
    return all;
  }

  return all.filter((item) => {
    const rawData = item.content.data;
    if (!rawData || typeof rawData !== "object") {
      return false;
    }
    return (rawData as NotificationPayloadData).userId === userId;
  });
}

// 1.5 REMOTE PUSH REGISTRATION & ANDROID CHANNEL

/**
 * Mengambil EAS projectId dari konfigurasi Expo Constants secara aman.
 */
export function getExpoProjectId(): string | null {
  return (
    Constants?.expoConfig?.extra?.eas?.projectId ??
    Constants?.easConfig?.projectId ??
    null
  );
}

/**
 * STEP 1 & 2 (Modul 6 Bagian 3.2):
 * Validasi perangkat fisik (Device.isDevice) dan konfigurasi saluran notifikasi Android 8.0+.
 */
export async function setupDeviceAndChannel(): Promise<{
  isReady: boolean;
  isPhysicalDevice: boolean;
  channelConfigured: boolean;
  errorMessage: string | null;
}> {
  // STEP 1: PHYSICAL HARDWARE CHECK
  if (Platform.OS === "web") {
    return {
      isReady: false,
      isPhysicalDevice: false,
      channelConfigured: false,
      errorMessage:
        "Push Notification native hanya didukung pada perangkat fisik Android atau iOS (bukan browser Web).",
    };
  }

  if (!Device.isDevice) {
    return {
      isReady: false,
      isPhysicalDevice: false,
      channelConfigured: false,
      errorMessage:
        "Wajib menggunakan perangkat fisik untuk Remote Push Notification! Emulator/Simulator tidak dapat menghasilkan ExponentPushToken yang valid.",
    };
  }

  // STEP 2: ANDROID NOTIFICATION CHANNEL CONFIGURATION (Android 8.0+)
  let channelConfigured = Platform.OS !== "android";
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(DEFAULT_ANDROID_CHANNEL_ID, {
      name: "Tixify Cinema Notifications",
      importance: Notifications.AndroidImportance.MAX, // Heads-Up Banner dengan suara & getaran
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#38bdf8",
      sound: "default",
    });
    channelConfigured = true;
  }

  return {
    isReady: true,
    isPhysicalDevice: true,
    channelConfigured,
    errorMessage: null,
  };
}

/**
 * STEP 3 & 4 (Modul 6 Bagian 3.3):
 * Pengawas izin sistem (requestPermissionsAsync) dan pengambilan ExponentPushToken unik.
 */
export async function fetchDevicePushToken(): Promise<{
  token: string | null;
  permissionStatus: string;
  projectId: string | null;
  errorMessage: string | null;
}> {
  // STEP 3: REQUEST USER PERMISSIONS
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  // Tampilkan dialog izin OS asli jika pengguna belum memberikan izin
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  // Batalkan proses dengan sopan jika pengguna menolak izin
  if (finalStatus !== "granted") {
    return {
      token: null,
      permissionStatus: finalStatus,
      projectId: getExpoProjectId(),
      errorMessage:
        "Izin notifikasi ditolak! Aktifkan izin notifikasi di pengaturan perangkat agar bisa menerima push notification dari Tixify.",
    };
  }

  // STEP 4: FETCH EXPONENT PUSH TOKEN
  const projectId = getExpoProjectId();
  try {
    const pushTokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    const token = pushTokenData.data;
    console.log("Tixify Device Push Token:", token);

    return {
      token,
      permissionStatus: finalStatus,
      projectId,
      errorMessage: null,
    };
  } catch (error) {
    console.error("Gagal memperoleh ExponentPushToken:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal mengambil ExponentPushToken dari Expo Push Server.";
    return {
      token: null,
      permissionStatus: finalStatus,
      projectId,
      errorMessage: message,
    };
  }
}

/**
 * Menggabungkan seluruh 4 langkah pendaftaran Push Notification (Modul 6 Bagian 3.4).
 */
export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  const projectId = getExpoProjectId();
  const hardwareResult = await setupDeviceAndChannel();

  if (!hardwareResult.isReady) {
    return {
      token: null,
      permissionStatus: "unavailable",
      isPhysicalDevice: hardwareResult.isPhysicalDevice,
      channelConfigured: hardwareResult.channelConfigured,
      projectId,
      errorMessage: hardwareResult.errorMessage,
    };
  }

  const tokenResult = await fetchDevicePushToken();

  return {
    token: tokenResult.token,
    permissionStatus: tokenResult.permissionStatus,
    isPhysicalDevice: hardwareResult.isPhysicalDevice,
    channelConfigured: hardwareResult.channelConfigured,
    projectId: tokenResult.projectId,
    errorMessage: tokenResult.errorMessage,
  };
}

// 1.6 REMOTE PUSH HTTP PAYLOAD DISPATCHER

/**
 * Mengirimkan permintaan HTTP POST langsung ke Expo Push API (Modul 6 Bagian 3.5).
 * Berguna untuk menguji pengiriman push jarak jauh dari cloud ke perangkat target.
 */
export async function sendRemotePushNotificationAsync(
  message: RemotePushMessageInput,
): Promise<RemotePushSendResult> {
  try {
    const response = await fetch(EXPO_PUSH_ENDPOINT, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: message.to,
        title: message.title,
        body: message.body,
        sound: "default",
        data: message.data ?? {},
      }),
    });

    const resultJson = await response.json();

    if (!response.ok) {
      return {
        ok: false,
        statusMessage: `HTTP ${response.status}: Gagal mengirim ke Expo Push API.`,
        rawResponse: resultJson,
      };
    }

    const ticket = Array.isArray(resultJson?.data)
      ? resultJson.data[0]
      : resultJson?.data;

    if (ticket?.status === "error") {
      return {
        ok: false,
        statusMessage:
          ticket.message || "Expo Push API mengembalikan status error.",
        rawResponse: resultJson,
      };
    }

    return {
      ok: true,
      statusMessage: `Berhasil dikirim ke Expo Push Server (Ticket ID: ${ticket?.id ?? "ok"}).`,
      rawResponse: resultJson,
    };
  } catch (error) {
    const errMsg =
      error instanceof Error
        ? error.message
        : "Gagal terhubung ke Expo Push API. Periksa koneksi internet.";
    return {
      ok: false,
      statusMessage: errMsg,
    };
  }
}

// 1.7 IN-APP NOTIFICATION PAYLOAD ROUTING & TELEMETRY STORE

type TelemetryListener = (logs: NotificationEventLog[]) => void;

const notificationLogs: NotificationEventLog[] = [];
const telemetryListeners = new Set<TelemetryListener>();

function emitTelemetryUpdate(): void {
  const snapshot = [...notificationLogs];
  telemetryListeners.forEach((listener) => listener(snapshot));
}

export function recordNotificationEvent(
  event: Omit<NotificationEventLog, "id" | "timestamp">,
): void {
  const entry: NotificationEventLog = {
    ...event,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
  };

  notificationLogs.unshift(entry);
  if (notificationLogs.length > 10) {
    notificationLogs.pop();
  }
  emitTelemetryUpdate();
}

export function subscribeNotificationLogs(
  listener: TelemetryListener,
): () => void {
  telemetryListeners.add(listener);
  listener([...notificationLogs]);

  return () => {
    telemetryListeners.delete(listener);
  };
}

export function clearNotificationLogs(): void {
  notificationLogs.length = 0;
  emitTelemetryUpdate();
}

/**
 * Mengekstrak payload kustom dari objek NotificationResponse dengan aman.
 */
export function extractNotificationPayload(
  response: Notifications.NotificationResponse,
): NotificationPayloadData {
  const rawData = response.notification.request.content.data;
  if (!rawData || typeof rawData !== "object") {
    return {};
  }
  return rawData as NotificationPayloadData;
}

/**
 * Menentukan layar tujuan yang valid dari payload notifikasi.
 * Jika properti screen tidak ditentukan atau tidak valid, fallback ke layar beranda ("/").
 */
export function resolveNotificationScreen(
  data: NotificationPayloadData,
): AllowedNotificationScreen {
  const candidate = typeof data.screen === "string" ? data.screen.trim() : "";

  if (ALLOWED_SCREENS.includes(candidate as AllowedNotificationScreen)) {
    return candidate as AllowedNotificationScreen;
  }

  return "/";
}

/**
 * Dispatcher Perutean Muatan Dalam Aplikasi (Modul 6 Bagian 4.2 & Codelab 3).
 * Membaca payload dari NotificationResponse dan mengarahkan pengguna ke layar tujuan
 * beserta parameter film/bioskop jika tersedia, atau kembali ke "/" jika tidak ditentukan.
 */
export function routeToMissionScreen(
  response: Notifications.NotificationResponse,
  router: AppRouter,
  source: "tapped" | "cold-start" = "tapped",
  currentUserId?: string,
): AllowedNotificationScreen {
  const content = response.notification.request.content;
  const data = extractNotificationPayload(response);

  if (
    typeof data.userId === "string" &&
    currentUserId &&
    data.userId !== currentUserId
  ) {
    return "/";
  }

  const targetScreen = resolveNotificationScreen(data);

  recordNotificationEvent({
    type: source,
    title: content.title ?? "(Tanpa Judul)",
    body: content.body ?? "(Tanpa Isi)",
    targetScreen,
    data,
  });

  if (targetScreen === "/e-ticket") {
    const orderId =
      typeof data.orderId === "string" && data.orderId.startsWith("CINE-")
        ? data.orderId
        : undefined;
    router.push(
      orderId
        ? { pathname: "/e-ticket", params: { orderId } }
        : "/e-ticket",
    );
    return targetScreen;
  }

  if (targetScreen === "/nearby-cinema" && typeof data.movieTitle === "string") {
    router.push({
      pathname: "/nearby-cinema",
      params: {
        movieTitle: data.movieTitle,
        movieGenre:
          typeof data.movieGenre === "string" ? data.movieGenre : undefined,
        moviePrice:
          typeof data.moviePrice === "string" ? data.moviePrice : undefined,
      },
    });
    return targetScreen;
  }

  if (targetScreen === "/detail") {
    router.push({
      pathname: "/detail",
      params: {
        id: typeof data.orderId === "string" ? data.orderId : "notif-film",
        title:
          typeof data.movieTitle === "string"
            ? data.movieTitle
            : "Spirited Away",
        genre:
          typeof data.movieGenre === "string"
            ? data.movieGenre
            : "Animation",
        price: typeof data.moviePrice === "string" ? data.moviePrice : "50000",
        description:
          typeof content.body === "string"
            ? content.body
            : "Dibuka langsung melalui notifikasi push Tixify.",
      },
    });
    return targetScreen;
  }

  router.push(targetScreen as Href);
  return targetScreen;
}
