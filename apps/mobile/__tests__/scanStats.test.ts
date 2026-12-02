/**
 * @format
 */

import { computeScanStats } from '../src/utils/scanStats';
import type { DetectionHistoryItem } from '../src/types/detection';

const NOW = new Date(2026, 11, 10, 12, 0, 0); // 10 Des 2026, lokal

function scanOn(day: number, hour = 9): DetectionHistoryItem {
  return {
    id: `d${day}-${hour}`,
    imageUrl: '',
    diseaseName: 'x',
    confidence: 0.9,
    isHealthy: true,
    scannedAt: new Date(2026, 11, day, hour).toISOString(),
  };
}

describe('computeScanStats', () => {
  test('riwayat kosong → semua nol', () => {
    expect(computeScanStats([], NOW)).toEqual({ total: 0, last7Days: 0, streak: 0 });
  });

  test('menghitung total dan scan 7 hari terakhir (hari ini + 6 hari)', () => {
    const items = [scanOn(10), scanOn(4), scanOn(3), scanOn(1)];
    expect(computeScanStats(items, NOW)).toMatchObject({ total: 4, last7Days: 2 });
  });

  test('streak: hari berturut-turut sampai hari ini; beberapa scan sehari dihitung sekali', () => {
    const items = [scanOn(10, 8), scanOn(10, 20), scanOn(9), scanOn(8), scanOn(5)];
    expect(computeScanStats(items, NOW).streak).toBe(3);
  });

  test('streak tetap jalan bila hari ini belum scan tapi kemarin sudah', () => {
    expect(computeScanStats([scanOn(9), scanOn(8)], NOW).streak).toBe(2);
  });

  test('streak putus bila terakhir scan lebih dari kemarin', () => {
    expect(computeScanStats([scanOn(7), scanOn(6)], NOW).streak).toBe(0);
  });

  test('tanggal rusak diabaikan tanpa melempar', () => {
    const bad = { ...scanOn(10), scannedAt: 'bukan-tanggal' };
    expect(computeScanStats([bad, scanOn(10)], NOW)).toMatchObject({ total: 2, streak: 1 });
  });
});
