/**
 * Hitung ulang fase booking di perangkat dari jam server saat data dimuat,
 * supaya tombol Masuk Chat/Batalkan berubah tanpa memuat ulang.
 *
 * @format
 */

import type { Appointment, AppointmentPhase } from '../types/user';

/**
 * @param loadedAtMs `Date.now()` saat data dimuat (padanan `serverNow`).
 * @param nowMs `Date.now()` sekarang.
 */
export function currentPhase(
  appointment: Pick<Appointment, 'status' | 'serverNow' | 'startsAt' | 'endsAt'>,
  loadedAtMs: number,
  nowMs: number,
): AppointmentPhase {
  if (appointment.status === 'cancelled') {
    return 'cancelled';
  }
  const serverNow = Date.parse(appointment.serverNow) + (nowMs - loadedAtMs);
  if (serverNow < Date.parse(appointment.startsAt)) {
    return 'upcoming';
  }
  if (serverNow < Date.parse(appointment.endsAt)) {
    return 'active';
  }
  return 'finished';
}
