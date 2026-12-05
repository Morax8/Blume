/**
 * Semua warna lewat `Colors` di src/utils/constants.ts.
 *
 * @format
 */

import { sourceFiles } from '../test-utils/sourceFiles';

const files = sourceFiles().filter(f => f.rel !== 'utils/constants.ts');

const HEX = /#[0-9A-Fa-f]{3,8}\b/;
const RGB = /\brgba?\(/;

test('memindai file sumber', () => {
  expect(files.length).toBeGreaterThan(20);
});

test('tidak ada warna hardcoded di luar constants.ts', () => {
  const offenders = files.filter(f => HEX.test(f.text) || RGB.test(f.text)).map(f => f.rel);
  expect(offenders).toEqual([]);
});

test('Palette tidak dipakai di luar constants.ts', () => {
  const offenders = files.filter(f => /\bPalette\b/.test(f.text)).map(f => f.rel);
  expect(offenders).toEqual([]);
});
