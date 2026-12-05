/**
 * Util tanggal/jam WIB (UTC+7, tetap). Semua fungsi memakai getter UTC pada
 * waktu yang digeser +7 jam, jadi hasilnya sama di perangkat dengan zona apa pun.
 *
 * @format
 */

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Date yang getter UTC-nya menunjukkan waktu dinding WIB. */
function toWall(input: Date | string): Date {
  const date = typeof input === 'string' ? new Date(input) : input;
  return new Date(date.getTime() + WIB_OFFSET_MS);
}

/** 'YYYY-MM-DD' menurut tanggal WIB. */
export function wibDateKey(date: Date): string {
  const w = toWall(date);
  return `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}`;
}

export interface WibDay {
  key: string;
  weekday: string;
  day: number;
  month: string;
}

/** Hari ini (WIB) dan 6 hari berikutnya. */
export function nextSevenDays(now: Date): WibDay[] {
  return nextDays(now, 7);
}

/** Hari ini (WIB) dan `count - 1` hari berikutnya. */
export function nextDays(now: Date, count: number): WibDay[] {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(now.getTime() + i * DAY_MS);
    const w = toWall(date);
    return {
      key: wibDateKey(date),
      weekday: WEEKDAYS[w.getUTCDay()],
      day: w.getUTCDate(),
      month: MONTHS[w.getUTCMonth()],
    };
  });
}

/** '09:00' (WIB) dari ISO. */
export function formatWibTime(iso: string): string {
  const w = toWall(iso);
  return `${pad(w.getUTCHours())}:${pad(w.getUTCMinutes())}`;
}

/** 'Jum, 11 Des 2026' (WIB) dari ISO. */
export function formatWibDate(iso: string): string {
  const w = toWall(iso);
  return `${WEEKDAYS[w.getUTCDay()]}, ${w.getUTCDate()} ${MONTHS[w.getUTCMonth()]} ${w.getUTCFullYear()}`;
}
