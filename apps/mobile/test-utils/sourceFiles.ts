/**
 * Pemindai file sumber `src/` untuk tes struktur (warna, pita).
 *
 * @format
 */

// Proyek tidak memasang @types/node; cukup tipe minimal yang dipakai di sini.
declare const __dirname: string;
type Dirent = { name: string; isDirectory(): boolean };
const fs: {
  readdirSync(dir: string, opts: { withFileTypes: true }): Dirent[];
  readFileSync(file: string, enc: 'utf8'): string;
} = require('fs');
const path: {
  join(...parts: string[]): string;
  relative(from: string, to: string): string;
  sep: string;
} = require('path');

export const SRC = path.join(__dirname, '..', 'src');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return walk(full);
    }
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

export interface SourceFile {
  /** Path relatif dari `src/`, dengan pemisah `/`. */
  rel: string;
  text: string;
}

/** Semua file .ts/.tsx di bawah `src/`. */
export function sourceFiles(): SourceFile[] {
  return walk(SRC).map(full => ({
    rel: path.relative(SRC, full).split(path.sep).join('/'),
    text: fs.readFileSync(full, 'utf8'),
  }));
}
