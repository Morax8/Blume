/**
 * Jumlah notifikasi belum dibaca (badge lonceng). Diisi dari polling
 * /notifications/unread-count dan event socket `notification`.
 *
 * @format
 */

import { create } from 'zustand';
import { notificationService } from '../services/notificationService';

interface NotificationState {
  unread: number;
  setUnread: (count: number) => void;
  /** Ambil ulang jumlah dari server; gagal -> angka lama dipertahankan. */
  refresh: () => Promise<void>;
}

export const useNotificationStore = create<NotificationState>()((set) => ({
  unread: 0,
  setUnread: (count) => set({ unread: Math.max(0, count) }),
  refresh: async () => {
    try {
      const count = await notificationService.unreadCount();
      set({ unread: Math.max(0, count) });
    } catch {
      // jaringan putus: biarkan angka lama
    }
  },
}));
