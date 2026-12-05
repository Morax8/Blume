/**
 * Endpoint portal dokter (/api/doctor/*): jadwal, scan terlampir, room, status.
 *
 * @format
 */

import api from './api';
import { buildImageFormData } from '../utils/imageFormData';
import type {
  ChatRoom,
  ConsultationNote,
  Doctor,
  DoctorAppointment,
  DoctorRoom,
  NoteFields,
  PracticeSchedule,
} from '../types/user';
import type { DetectionResult } from '../types/detection';

export type DoctorMePayload = Partial<{
  isOnline: boolean;
  price: number;
  hospital: string;
  bio: string;
}>;

export const doctorPortalService = {
  /** GET /doctor/appointments[?date=YYYY-MM-DD WIB] */
  async listAppointments(dateKey?: string): Promise<DoctorAppointment[]> {
    const { data } = await api.get<DoctorAppointment[]>('/doctor/appointments', {
      params: dateKey ? { date: dateKey } : {},
    });
    return data;
  },

  /** GET /doctor/appointments/:id */
  async getAppointment(id: string): Promise<DoctorAppointment> {
    const { data } = await api.get<DoctorAppointment>(`/doctor/appointments/${id}`);
    return data;
  },

  /** GET /doctor/appointments/:id/detection -> scan yang dilampirkan pasien. */
  async getDetection(appointmentId: string): Promise<DetectionResult> {
    const { data } = await api.get<DetectionResult>(
      `/doctor/appointments/${appointmentId}/detection`,
    );
    return data;
  },

  /** GET /doctor/appointments/:id/history -> booking lain pasien ini ke dokter ini. */
  async getHistory(appointmentId: string): Promise<DoctorAppointment[]> {
    const { data } = await api.get<DoctorAppointment[]>(
      `/doctor/appointments/${appointmentId}/history`,
    );
    return data;
  },

  /** GET /doctor/appointments/:id/note (404 bila belum ada). */
  async getNote(appointmentId: string): Promise<ConsultationNote> {
    const { data } = await api.get<ConsultationNote>(`/doctor/appointments/${appointmentId}/note`);
    return data;
  },

  /** PUT /doctor/appointments/:id/note -> simpan (draf, atau perubahan catatan terkirim). */
  async saveNote(appointmentId: string, fields: NoteFields): Promise<ConsultationNote> {
    const { data } = await api.put<ConsultationNote>(
      `/doctor/appointments/${appointmentId}/note`,
      fields,
    );
    return data;
  },

  /** POST /doctor/appointments/:id/note/publish -> kirim catatan ke pasien. */
  async publishNote(appointmentId: string): Promise<ConsultationNote> {
    const { data } = await api.post<ConsultationNote>(
      `/doctor/appointments/${appointmentId}/note/publish`,
    );
    return data;
  },

  /** POST /doctor/appointments/:id/room -> room chat (dibuat bila belum ada). */
  async openRoom(appointmentId: string): Promise<ChatRoom> {
    const { data } = await api.post<ChatRoom>(`/doctor/appointments/${appointmentId}/room`);
    return data;
  },

  /** GET /doctor/rooms -> percakapan dokter + booking acuan. */
  async listRooms(): Promise<DoctorRoom[]> {
    const { data } = await api.get<DoctorRoom[]>('/doctor/rooms');
    return data;
  },

  /** PATCH /doctor/me: hanya field yang dikirim yang diubah. */
  async updateMe(payload: DoctorMePayload): Promise<Doctor> {
    const { data } = await api.patch<Doctor>('/doctor/me', payload);
    return data;
  },

  /** PATCH /doctor/me {isOnline} */
  setOnline(isOnline: boolean): Promise<Doctor> {
    return doctorPortalService.updateMe({ isOnline });
  },

  /** GET /doctor/schedule -> jam praktik mingguan + tanggal tutup. */
  async getSchedule(): Promise<PracticeSchedule> {
    const { data } = await api.get<PracticeSchedule>('/doctor/schedule');
    return data;
  },

  /** PUT /doctor/schedule: ganti seluruh jadwal (booking yang ada tidak berubah). */
  async saveSchedule(schedule: PracticeSchedule): Promise<PracticeSchedule> {
    const { data } = await api.put<PracticeSchedule>('/doctor/schedule', schedule);
    return data;
  },

  /** POST /doctor/me/avatar (multipart `image`) -> profil dokter dengan foto baru. */
  async uploadAvatar(imageUri: string): Promise<Doctor> {
    const { data } = await api.post<Doctor>('/doctor/me/avatar', buildImageFormData(imageUri), {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
};
