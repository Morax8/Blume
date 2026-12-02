/**
 * Validasi form (murni, tanpa dependensi React Native).
 * Mengembalikan pesan error Bahasa Indonesia, atau null bila valid.
 *
 * @format
 */

const NAME_MAX = 120;
const PHONE_MAX = 30;
const PASSWORD_MIN = 6;
const PHONE_PATTERN = /^[+\d][\d\s\-()]*$/;

export function validateName(name: string): string | null {
  const value = name.trim();
  if (value.length === 0) {
    return 'Nama tidak boleh kosong';
  }
  if (value.length > NAME_MAX) {
    return `Nama maksimal ${NAME_MAX} karakter`;
  }
  return null;
}

/** Telepon opsional: string kosong dianggap valid. */
export function validatePhone(phone: string): string | null {
  const value = phone.trim();
  if (value.length === 0) {
    return null;
  }
  if (value.length > PHONE_MAX) {
    return `Nomor telepon maksimal ${PHONE_MAX} karakter`;
  }
  if (!PHONE_PATTERN.test(value)) {
    return 'Nomor telepon tidak valid';
  }
  return null;
}

export function validateChangePassword(
  current: string,
  next: string,
  confirm: string,
): string | null {
  if (current.length === 0) {
    return 'Password lama wajib diisi';
  }
  if (next.length < PASSWORD_MIN) {
    return `Password baru minimal ${PASSWORD_MIN} karakter`;
  }
  if (next === current) {
    return 'Password baru harus berbeda dari password lama';
  }
  if (confirm !== next) {
    return 'Konfirmasi password tidak sama';
  }
  return null;
}
