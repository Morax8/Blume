/**
 * Endpoint notifikasi di dalam app (/api/notifications), untuk pasien dan dokter.
 *
 * @format
 */

import api from './api';
import type { AppNotification } from '../types/user';

export const notificationService = {
  /** GET /notifications -> 50 terbaru, terbaru dulu. */
  async list(): Promise<AppNotification[]> {
    const { data } = await api.get<AppNotification[]>('/notifications');
    return data;
  },

  /** GET /notifications/unread-count -> jumlah belum dibaca. */
  async unreadCount(): Promise<number> {
    const { data } = await api.get<{ count: number }>('/notifications/unread-count');
    return data.count;
  },

  /** POST /notifications/:id/read */
  async markRead(id: string): Promise<void> {
    await api.post(`/notifications/${id}/read`);
  },

  /** POST /notifications/read-all */
  async markAllRead(): Promise<void> {
    await api.post('/notifications/read-all');
  },
};
