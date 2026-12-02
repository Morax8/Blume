/**
 * @format
 */

import { formatWibDate, formatWibTime, nextSevenDays, wibDateKey } from '../src/utils/wib';

describe('util WIB', () => {
  test('wibDateKey memakai tanggal WIB, bukan UTC', () => {
    // 17:30Z tanggal 10 = 00:30 WIB tanggal 11
    expect(wibDateKey(new Date('2026-12-10T17:30:00Z'))).toBe('2026-12-11');
    expect(wibDateKey(new Date('2026-12-10T16:59:00Z'))).toBe('2026-12-10');
  });

  test('formatWibTime menampilkan jam WIB', () => {
    expect(formatWibTime('2026-12-10T02:00:00Z')).toBe('09:00');
    expect(formatWibTime('2026-12-10T09:30:00Z')).toBe('16:30');
  });

  test('formatWibDate menampilkan hari, tanggal, bulan, tahun WIB', () => {
    expect(formatWibDate('2026-12-10T17:30:00Z')).toBe('Jum, 11 Des 2026');
  });

  test('nextSevenDays: hari ini + 6 hari berikutnya berlabel Indonesia', () => {
    const days = nextSevenDays(new Date('2026-12-10T17:30:00Z'));
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({ key: '2026-12-11', weekday: 'Jum', day: 11, month: 'Des' });
    expect(days[6].key).toBe('2026-12-17');
    expect(days[1].weekday).toBe('Sab');
  });
});
