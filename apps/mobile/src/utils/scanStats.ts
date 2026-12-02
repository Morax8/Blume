/**
 * Statistik scan untuk layar Profil, dihitung dari riwayat deteksi.
 *
 * @format
 */

import type { DetectionHistoryItem } from '../types/detection';

export interface ScanStats {
  total: number;
  /** Scan dalam 7 hari kalender terakhir (hari ini + 6 hari sebelumnya). */
  last7Days: number;
  /** Hari berturut-turut yang punya scan, berakhir hari ini atau kemarin. */
  streak: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Nomor hari lokal (tanpa jam) supaya selisih hari tidak terpengaruh DST. */
function dayNumber(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

export function computeScanStats(
  history: DetectionHistoryItem[],
  now: Date = new Date(),
): ScanStats {
  const today = dayNumber(now);
  const days = new Set<number>();
  history.forEach((item) => {
    const date = new Date(item.scannedAt);
    if (!Number.isNaN(date.getTime())) {
      days.add(dayNumber(date));
    }
  });

  let last7Days = 0;
  history.forEach((item) => {
    const date = new Date(item.scannedAt);
    if (!Number.isNaN(date.getTime())) {
      const diff = today - dayNumber(date);
      if (diff >= 0 && diff <= 6) {
        last7Days += 1;
      }
    }
  });

  let cursor = days.has(today) ? today : today - 1;
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }

  return { total: history.length, last7Days, streak };
}
