/**
 * @format
 */

import { formatRupiah } from '../src/utils/formatters';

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
