/**
 * @format
 */

import {
  validateChangePassword,
  validateName,
  validatePhone,
} from '../src/utils/validators';

describe('validateName', () => {
  test('nama kosong atau hanya spasi ditolak', () => {
    expect(validateName('')).toBe('Nama tidak boleh kosong');
    expect(validateName('   ')).toBe('Nama tidak boleh kosong');
  });

  test('nama wajar diterima', () => {
    expect(validateName('Joel')).toBeNull();
  });

  test('nama lebih dari 120 karakter ditolak', () => {
    expect(validateName('a'.repeat(121))).toBe('Nama maksimal 120 karakter');
    expect(validateName('a'.repeat(120))).toBeNull();
  });
});

describe('validatePhone', () => {
  test('boleh kosong', () => {
    expect(validatePhone('')).toBeNull();
  });

  test('format telepon umum diterima', () => {
    expect(validatePhone('+62 812-3456-7890')).toBeNull();
    expect(validatePhone('0812345678')).toBeNull();
  });

  test('huruf ditolak', () => {
    expect(validatePhone('abc')).toBe('Nomor telepon tidak valid');
  });

  test('lebih dari 30 karakter ditolak', () => {
    expect(validatePhone('1'.repeat(31))).toBe('Nomor telepon maksimal 30 karakter');
  });
});

describe('validateChangePassword', () => {
  test('password lama wajib diisi', () => {
    expect(validateChangePassword('', 'abcdef', 'abcdef')).toBe('Password lama wajib diisi');
  });

  test('password baru minimal 6 karakter', () => {
    expect(validateChangePassword('lama123', 'abcde', 'abcde')).toBe(
      'Password baru minimal 6 karakter',
    );
  });

  test('password baru sama dengan lama ditolak', () => {
    expect(validateChangePassword('abcdef', 'abcdef', 'abcdef')).toBe(
      'Password baru harus berbeda dari password lama',
    );
  });

  test('konfirmasi tidak cocok ditolak', () => {
    expect(validateChangePassword('lama123', 'baru1234', 'beda1234')).toBe(
      'Konfirmasi password tidak sama',
    );
  });

  test('input valid -> null', () => {
    expect(validateChangePassword('lama123', 'baru1234', 'baru1234')).toBeNull();
  });
});
