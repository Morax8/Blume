/**
 * Notifikasi selama login: buka socket sekali (ruang pribadi user:<id>),
 * perbarui badge dari event `notification`, dan ambil ulang jumlah belum dibaca
 * saat app kembali aktif serta tiap 60 detik (server membuat pengingat sesi
 * saat jumlah itu diminta). Saat logout socket ditutup.
 *
 * @format
 */

import { useEffect } from 'react';
import { AppState } from 'react-native';
import { socketService } from '../services/socketService';
import { useNotificationStore } from '../store/useNotificationStore';

export const POLL_MS = 60 * 1000;

export function useLiveNotifications(token: string | null): void {
  useEffect(() => {
    const { refresh, setUnread } = useNotificationStore.getState();
    if (!token) {
      setUnread(0);
      return;
    }
    socketService.connect();
    socketService.onNotification(payload => setUnread(payload.unreadCount));
    refresh();

    const timer = setInterval(refresh, POLL_MS);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refresh();
      }
    });
    return () => {
      clearInterval(timer);
      sub.remove();
      socketService.offNotification();
      socketService.disconnect();
    };
  }, [token]);
}
