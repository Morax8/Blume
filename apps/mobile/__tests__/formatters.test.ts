/**
 * @format
 */

import { formatDayLabel, formatKm, formatRupiah } from '../src/utils/formatters';

describe('formatRupiah', () => {
  test('memakai titik sebagai pemisah ribuan', () => {
    expect(formatRupiah(150000)).toBe('Rp150.000');
    expect(formatRupiah(1234567)).toBe('Rp1.234.567');
  });

  test('nol dan angka di bawah seribu tanpa pemisah', () => {
    expect(formatRupiah(0)).toBe('Rp0');
    expect(formatRupiah(750)).toBe('Rp750');
  });
});

describe('formatDayLabel', () => {
  const now = new Date(2030, 0, 10, 15, 0);
  test('hari ini dan kemarin', () => {
    expect(formatDayLabel(new Date(2030, 0, 10, 8, 0), now)).toBe('Hari ini');
    expect(formatDayLabel(new Date(2030, 0, 9, 23, 59), now)).toBe('Kemarin');
  });
  test('lebih lama memakai nama hari dan tanggal', () => {
    expect(formatDayLabel(new Date(2030, 0, 7, 9, 0), now)).toBe(
      'Senin, 7 Jan 2030',
    );
  });
});

describe('formatKm', () => {
  test('koma desimal Indonesia dan satuan km', () => {
    expect(formatKm(2.3)).toBe('2,3 km');
    expect(formatKm(12)).toBe('12 km');
  });

  test('di bawah 1 km dalam meter', () => {
    expect(formatKm(0.8)).toBe('800 m');
    expect(formatKm(0)).toBe('0 m');
  });
});
