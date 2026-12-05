/**
 * Konstanta global aplikasi: URL API, tema warna, spacing, dll.
 *
 * @format
 */

import {
  API_BASE_URL as ENV_API_BASE_URL,
  SOCKET_URL as ENV_SOCKET_URL,
  API_TIMEOUT as ENV_API_TIMEOUT,
} from '@env';

/**
 * Base URL backend API — baca dari .env (react-native-dotenv).
 * - Emulator Android: 10.0.2.2 = localhost mesin host
 * - Simulator iOS: bisa langsung pakai http://localhost:3000
 * - Device fisik: pakai IP LAN komputer (mis. http://192.168.1.5:3000)
 */
export const API_BASE_URL = ENV_API_BASE_URL || 'http://10.0.2.2:3000/api';

/** URL server Socket.io (tanpa suffix /api). */
export const SOCKET_URL = ENV_SOCKET_URL || 'http://10.0.2.2:3000';

/** Timeout request HTTP (ms) — 30s untuk upload + inference server. */
export const API_TIMEOUT = Number(ENV_API_TIMEOUT) || 30000;

/**
 * Lapis 1 — palet brand Blume ("Serene Botanical Health"). Hanya dipakai di
 * file ini; layar dan komponen memakai `Colors` (peran) di bawah.
 */
export const Palette = {
  sage50: '#F1F7F1',
  sage100: '#E6F0E7',
  sage200: '#C7DECA',
  sage500: '#8FB996',
  sage700: '#406749',
  sage900: '#1F3B27',
  canvas: '#FBF9F6',
  white: '#FFFFFF',
  black: '#000000',
  ink: '#1B1C1A',
  inkBody: '#424942',
  inkMuted: '#426657',
  placeholder: '#6B726A',
  line: '#E4E2DF',
  pink: '#F1A4B0',
  peach: '#FFE2C7',
  peachText: '#5C3A00',
  red: '#93000A',
  redSoft: '#FFDAD6',
} as const;

/**
 * Lapis 2 — peran warna. Semua halaman (pasien dan dokter) memakai peran yang
 * sama supaya setiap layar terasa "Blume": pita sage di atas, sheet off-white,
 * kartu putih, aksen sage tua. Fitur tidak punya warna sendiri.
 *
 * Aturan pemakaian:
 * 1. Satu tombol utama (`primary`) per area pandang; aksi lain `secondary`,
 *    `outline`, atau teks `link`. Berlaku untuk layar baru.
 * 2. Status selalu warna + teks/ikon (mis. titik online + kata "Online").
 * 3. Pink hanya `brandAccent` (dekorasi), tidak untuk aksi atau status.
 * 4. Layar memakai `Colors`, bukan `Palette`.
 * 5. Di atas pita (`band`) hanya `textOnBand`; kontras dijaga
 *    `__tests__/colorContrast.test.ts` (≥ 4,5:1).
 */
export const Colors = {
  // Brand & permukaan
  band: Palette.sage500,
  brand: Palette.sage500,
  textOnBand: Palette.ink,
  canvas: Palette.canvas,
  card: Palette.white,
  surfaceMuted: Palette.sage50,

  // Aksi
  primary: Palette.sage700,
  primaryPressed: Palette.sage900,
  primaryDisabled: Palette.sage200,
  textOnPrimary: Palette.white,
  secondary: Palette.sage100,
  secondaryPressed: Palette.sage200,
  textOnSecondary: Palette.sage700,
  selected: Palette.sage700,
  textOnSelected: Palette.white,
  tabActive: Palette.sage700,
  tabInactive: Palette.inkMuted,
  accentSoft: Palette.sage100,
  textOnAccentSoft: Palette.sage700,
  hero: Palette.sage900,
  textOnHero: Palette.white,
  textOnHeroMuted: Palette.sage200,
  link: Palette.sage700,

  // Teks
  text: Palette.ink,
  textBody: Palette.inkBody,
  textSecondary: Palette.inkMuted,
  textPlaceholder: Palette.placeholder,

  // Garis
  border: Palette.line,
  divider: Palette.line,
  inputBorder: Palette.sage200,

  // Status
  warningBg: Palette.peach,
  warningText: Palette.peachText,
  error: Palette.red,
  errorLight: Palette.redSoft,
  severityMildBg: Palette.sage100,
  severityMildText: Palette.sage700,
  severityModerateBg: Palette.peach,
  severityModerateText: Palette.peachText,
  severitySevereBg: Palette.redSoft,
  severitySevereText: Palette.red,
  brandAccent: Palette.pink,
  dotOnline: Palette.sage700,
  dotOffline: Palette.inkMuted,

  // Utilitas
  overlay: 'rgba(0, 0, 0, 0.45)',
  overlayLight: 'rgba(255, 255, 255, 0.2)',
  white: Palette.white,
  black: Palette.black,

  // LEGACY — dihapus di Task 4
  base: '#A8DB95',
  baseLight: '#C2F9AD',
  baseDark: '#679656',
  offWhite: '#EAE5E5',
  teal: '#6FA39C',
  tealDark: '#3F6E68',
  peach: '#FFCFAD',
  pink: '#F1A4B0',
  pinkLight: '#FDAFBB',
  rose: '#A65F6A',
  background: '#A8DB95',
  backgroundTint: '#EAE5E5',
  heroBackground: '#A8DB95',
  sheet: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceSoft: '#EFEEEB',
  primaryLight: '#C2F9AD',
  tertiary: '#FDAFBB',
  actionDark: '#406749',
  accent: '#6FA39C',
  accentPressed: '#5E8C86',
  accentLight: '#C1E8D6',
  textMeta: '#426657',
  textOnAccent: 'rgba(0, 0, 0, 0.8)',
  textOnDark: '#FFFFFF',
  textLink: '#3F6E68',
  borderInput: '#A65F6A',
  borderDivider: '#E4E2DF',
  borderOnHero: 'transparent',
  statusCard: '#FFCFAD',
  success: '#A8DB95',
  successLight: '#C4EBD9',
  successText: '#002116',
  availableChipBg: '#C1E8D6',
  availableChipText: '#466A5B',
  activePillBg: '#8FB996',
  activePillText: '#244A2F',
} as const;

/** Shadow design system — tidak pernah hitam (kehijauan). */
export const Shadows = {
  card: {
    shadowColor: Palette.sage700,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 3,
  },
  soft: {
    shadowColor: Palette.sage700,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
} as const;

/** Skala spacing (px). */
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

/** Skala ukuran font (px). */
export const FontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

/** Radius sudut (px). */
export const BorderRadius = {
  sm: 6,
  md: 12,
  lg: 20,
  /** Radius sheet putih yang menumpuk latar hijau. */
  sheet: 32,
  pill: 999,
} as const;

/** Keluarga font dari design system Figma (Plus Jakarta Sans). */
export const FontFamily = {
  regular: 'PlusJakartaSans-Regular',
  medium: 'PlusJakartaSans-Medium',
  semiBold: 'PlusJakartaSans-SemiBold',
  bold: 'PlusJakartaSans-Bold',
  extraBold: 'PlusJakartaSans-ExtraBold',
} as const;

/**
 * Aktifkan setelah backend punya endpoint POST /auth/verify-otp.
 * Selama false, register langsung login otomatis.
 */
export const ENABLE_OTP = false;

/** Versi app yang ditampilkan di Profil dan Tentang Blume. */
export const APP_VERSION = '0.0.1';
