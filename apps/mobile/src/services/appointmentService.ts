/**
 * Endpoint booking konsultasi: slot dokter, buat/daftar/batal booking.
 *
 * @format
 */

import api from './api';
import type { Appointment, ConsultationNote, Slot } from '../types/user';

export const appointmentService = {
  /** GET /doctors/:id/slots?date=YYYY-MM-DD (tanggal WIB). */
  async getSlots(doctorId: string, dateKey: string): Promise<Slot[]> {
    const { data } = await api.get<Slot[]>(`/doctors/${doctorId}/slots`, {
      params: { date: dateKey },
    });
    return data;
  },

  /** POST /appointments -> booking baru (409 bila slot sudah terisi). */
  async create(payload: {
    doctorId: string;
    startsAt: string;
    note?: string;
    /** Scan milik pasien yang dilampirkan (opsional). */
    detectionId?: string;
  }): Promise<Appointment> {
    const { data } = await api.post<Appointment>('/appointments', payload);
    return data;
  },

  /** GET /appointments -> booking milik user (urut waktu). */
  async list(): Promise<Appointment[]> {
    const { data } = await api.get<Appointment[]>('/appointments');
    return data;
  },

  /** GET /appointments/:id */
  async get(id: string): Promise<Appointment> {
    const { data } = await api.get<Appointment>(`/appointments/${id}`);
    return data;
  },

  /** GET /appointments/:id/note -> catatan dokter yang sudah dikirim (404 bila belum). */
  async getNote(id: string): Promise<ConsultationNote> {
    const { data } = await api.get<ConsultationNote>(`/appointments/${id}/note`);
    return data;
  },

  /** DELETE /appointments/:id -> batalkan booking yang belum mulai. */
  async cancel(id: string): Promise<void> {
    await api.delete(`/appointments/${id}`);
  },
};
