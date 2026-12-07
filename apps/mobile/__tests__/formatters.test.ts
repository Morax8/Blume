/**
 * @format
 */

import { formatDayLabel, formatRupiah } from '../src/utils/formatters';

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
