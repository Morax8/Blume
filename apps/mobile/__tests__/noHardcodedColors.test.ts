/**
 * Semua warna lewat `Colors` di src/utils/constants.ts.
 *
 * @format
 */

// Proyek tidak memasang @types/node; cukup tipe minimal yang dipakai tes ini.
declare const __dirname: string;
type Dirent = { name: string; isDirectory(): boolean };
const fs: {
  readdirSync(dir: string, opts: { withFileTypes: true }): Dirent[];
  readFileSync(file: string, enc: 'utf8'): string;
} = require('fs');
const path: {
  join(...parts: string[]): string;
  relative(from: string, to: string): string;
} = require('path');

const SRC = path.join(__dirname, '..', 'src');
const CONSTANTS = path.join(SRC, 'utils', 'constants.ts');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return walk(full);
    }
    return /\.tsx?$/.test(entry.name) && full !== CONSTANTS ? [full] : [];
  });
}

const files = walk(SRC);
const read = (f: string) => fs.readFileSync(f, 'utf8');
const rel = (f: string) => path.relative(SRC, f);

const HEX = /#[0-9A-Fa-f]{3,8}\b/;
const RGB = /\brgba?\(/;

test('memindai file sumber', () => {
  expect(files.length).toBeGreaterThan(20);
});

test('tidak ada warna hardcoded di luar constants.ts', () => {
  const offenders = files.filter(f => HEX.test(read(f)) || RGB.test(read(f))).map(rel);
  expect(offenders).toEqual([]);
});

test('Palette tidak dipakai di luar constants.ts', () => {
  const offenders = files.filter(f => /\bPalette\b/.test(read(f))).map(rel);
  expect(offenders).toEqual([]);
});
