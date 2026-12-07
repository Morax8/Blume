/**
 * Kontras warna peran (WCAG 2.x AA, teks normal ≥ 4,5:1).
 *
 * @format
 */

import { Colors } from '../src/utils/constants';

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) {
    throw new Error(`Bukan #RRGGBB: ${hex}`);
  }
  const [r, g, b] = [m[1], m[2], m[3]].map(x => channel(parseInt(x, 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(fg: string, bg: string): number {
  const a = luminance(fg);
  const b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

type Role = keyof typeof Colors;

const PAIRS: [string, Role, Role][] = [
  ['teks di pita', 'textOnBand', 'band'],
  ['teks di canvas', 'text', 'canvas'],
  ['isi di canvas', 'textBody', 'canvas'],
  ['sekunder di canvas', 'textSecondary', 'canvas'],
  ['link di canvas', 'link', 'canvas'],
  ['teks di kartu', 'text', 'card'],
  ['sekunder di kartu', 'textSecondary', 'card'],
  ['link di kartu', 'link', 'card'],
  ['placeholder di kartu', 'textPlaceholder', 'card'],
  ['placeholder di redup', 'textPlaceholder', 'surfaceMuted'],
  ['teks di redup', 'text', 'surfaceMuted'],
  ['sekunder di redup', 'textSecondary', 'surfaceMuted'],
  ['tombol utama', 'textOnPrimary', 'primary'],
  ['jam di gelembung sendiri', 'textOnPrimaryMuted', 'primary'],
  ['tombol nonaktif', 'textSecondary', 'primaryDisabled'],
  ['tombol kedua', 'textOnSecondary', 'secondary'],
  ['terpilih', 'textOnSelected', 'selected'],
  ['aksen lembut', 'textOnAccentSoft', 'accentSoft'],
  ['hero', 'textOnHero', 'hero'],
  ['hero redup', 'textOnHeroMuted', 'hero'],
  ['perhatian', 'warningText', 'warningBg'],
  ['error', 'error', 'errorLight'],
  ['error di kartu', 'error', 'card'],
  ['ringan', 'severityMildText', 'severityMildBg'],
  ['sedang', 'severityModerateText', 'severityModerateBg'],
  ['berat', 'severitySevereText', 'severitySevereBg'],
  ['tab aktif', 'tabActive', 'card'],
  ['tab nonaktif', 'tabInactive', 'card'],
];

test.each(PAIRS)('%s ≥ 4.5:1', (_, fg, bg) => {
  expect(contrast(Colors[fg], Colors[bg])).toBeGreaterThanOrEqual(4.5);
});

// Elemen non-teks (garis input, bentuk tombol) minimal 3:1 (WCAG 1.4.11).
const NON_TEXT: [string, Role, Role][] = [
  ['garis input di kartu', 'inputBorder', 'card'],
  ['garis input di canvas', 'inputBorder', 'canvas'],
  ['tombol di kartu hero', 'secondary', 'hero'],
];

test.each(NON_TEXT)('%s ≥ 3:1', (_, fg, bg) => {
  expect(contrast(Colors[fg], Colors[bg])).toBeGreaterThanOrEqual(3);
});

test('hanya textOnBand yang boleh di atas pita', () => {
  expect(contrast(Colors.textBody, Colors.band)).toBeLessThan(4.5);
  expect(contrast(Colors.textSecondary, Colors.band)).toBeLessThan(4.5);
});

test('contrast() cocok dengan nilai acuan', () => {
  expect(contrast('#FFFFFF', '#406749')).toBeCloseTo(6.45, 1);
  expect(contrast('#1B1C1A', '#8FB996')).toBeCloseTo(7.78, 1);
});
