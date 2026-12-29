import { Platform } from "react-native";

/**
 * Palet warna sinematik Tixify:
 * - Background utama: #0E1015
 * - Permukaan kartu: #181B22
 * - Aksen primer (CTA, tanggal aktif, kursi terpilih): #E50914
 * - Aksen sekunder (rating, nomor kursi tiket, status terkonfirmasi): #F5C518
 */
export const Palette = {
  background: "#0E1015",
  surface: "#181B22",
  surfaceElevated: "#20242E",
  surfaceMuted: "#13161C",
  border: "#262B36",
  borderSubtle: "#1F232D",

  primary: "#E50914",
  primaryPressed: "#C40812",
  primaryDark: "#B80710",
  primarySoft: "rgba(229, 9, 20, 0.16)",
  primaryBorder: "rgba(229, 9, 20, 0.42)",
  onPrimary: "#FFFFFF",

  gold: "#F5C518",
  goldSoft: "rgba(245, 197, 24, 0.14)",
  goldBorder: "rgba(245, 197, 24, 0.36)",
  goldTextMuted: "#E5D283",
  warningText: "#FEF08A",
  onGold: "#0E1015",

  textPrimary: "#F5F6F8",
  textSecondary: "#A3A9B7",
  textMuted: "#848B9B",

  seatAvailable: "#303644",
  seatAvailableBack: "#3D4456",
  seatOccupied: "#1D2028",
  seatOccupiedBack: "#232732",

  heroFallbackTop: "#2B1418",
  overlayButton: "rgba(14, 16, 21, 0.56)",
  overlayPill: "rgba(14, 16, 21, 0.78)",
  overlayCard: "rgba(24, 27, 34, 0.85)",

  success: "#22C55E",
  successSoft: "rgba(34, 197, 94, 0.14)",
  successBorder: "rgba(34, 197, 94, 0.35)",
  successText: "#BBF7D0",
  danger: "#F87171",
  dangerSoft: "rgba(239, 68, 68, 0.14)",
  dangerBorder: "rgba(248, 113, 113, 0.35)",
  dangerTitle: "#FCA5A5",
  dangerText: "#FECACA",
  info: "#60A5FA",
  infoSoft: "rgba(96, 165, 250, 0.14)",
  white: "#FFFFFF",
} as const;

export const Colors = {
  light: {
    text: Palette.textPrimary,
    background: Palette.background,
    backgroundElement: Palette.surface,
    backgroundSelected: Palette.surfaceElevated,
    textSecondary: Palette.textSecondary,
  },
  dark: {
    text: Palette.textPrimary,
    background: Palette.background,
    backgroundElement: Palette.surface,
    backgroundSelected: Palette.surfaceElevated,
    textSecondary: Palette.textSecondary,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: "system-ui",
    serif: "ui-serif",
    rounded: "ui-rounded",
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "var(--font-display)",
    serif: "var(--font-serif)",
    rounded: "var(--font-rounded)",
    mono: "var(--font-mono)",
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

export function formatRupiah(amount: number | string): string {
  const numeric =
    typeof amount === "number"
      ? amount
      : Number(String(amount).replace(/[^0-9.-]/g, ""));
  if (!Number.isFinite(numeric)) {
    return "Rp 50.000";
  }
  const rounded = Math.round(numeric);
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `Rp ${formatted}`;
}
