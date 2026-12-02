/**
 * Endpoint portal dokter (/api/doctor/*): jadwal, scan terlampir, room, status.
 *
 * @format
 */

import api from './api';
import type { ChatRoom, Doctor, DoctorAppointment, DoctorRoom } from '../types/user';
import type { DetectionResult } from '../types/detection';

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

  /** PATCH /doctor/me {isOnline} */
  async setOnline(isOnline: boolean): Promise<Doctor> {
    const { data } = await api.patch<Doctor>('/doctor/me', { isOnline });
    return data;
  },
};
