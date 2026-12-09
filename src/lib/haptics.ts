/*
====================================================================
TABLE OF CONTENTS
1.1 IMPORTS SECTION
1.2 HELPER FUNCTIONS (SAFE HAPTIC WRAPPERS)
====================================================================
*/

// 1.1 IMPORTS SECTION
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

// 1.2 HELPER FUNCTIONS (SAFE HAPTIC WRAPPERS)

/**
 * Memicu getaran ringan/sedang/kuat saat pengguna menekan tombol aksi.
 * Aman dipanggil lintas platform (tidak akan error di web atau perangkat tanpa motor haptik).
 */
export async function triggerImpactHaptic(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Medium,
): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }

  try {
    await Haptics.impactAsync(style);
  } catch {
    // Abaikan jika perangkat/simulator tidak mendukung motor haptik
  }
}

/**
 * Memicu umpan balik notifikasi (Success, Warning, atau Error)
 * berdasarkan hasil operasi perangkat native seperti izin GPS atau kecerahan layar.
 */
export async function triggerNotificationHaptic(
  type: Haptics.NotificationFeedbackType,
): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }

  try {
    await Haptics.notificationAsync(type);
  } catch {
    // Abaikan jika perangkat/simulator tidak mendukung motor haptik
  }
}

/**
 * Memicu umpan balik halus saat pengguna mengganti pilihan (misalnya pilih bioskop atau preset kecerahan).
 */
export async function triggerSelectionHaptic(): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }

  try {
    await Haptics.selectionAsync();
  } catch {
    // Abaikan jika perangkat/simulator tidak mendukung motor haptik
  }
}

