/**
 * Preferensi notifikasi, disimpan lokal di AsyncStorage.
 * Belum terhubung ke push notification (FCM) — hanya preferensi di perangkat.
 *
 * @format
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export interface NotificationPrefs {
  scanReminder: boolean;
  consultationInfo: boolean;
  skinTips: boolean;
}

export const DEFAULT_PREFS: NotificationPrefs = {
  scanReminder: true,
  consultationInfo: true,
  skinTips: true,
};

const STORAGE_KEY = 'blume_notification_prefs_v1';

/** Baca preferensi; nilai rusak atau hilang jatuh ke default per field. */
export async function loadNotificationPrefs(): Promise<NotificationPrefs> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_PREFS };
    }
    const parsed: unknown = JSON.parse(raw);
    const source = (typeof parsed === 'object' && parsed !== null ? parsed : {}) as Record<
      string,
      unknown
    >;
    const result = { ...DEFAULT_PREFS };
    (Object.keys(DEFAULT_PREFS) as Array<keyof NotificationPrefs>).forEach((key) => {
      if (typeof source[key] === 'boolean') {
        result[key] = source[key] as boolean;
      }
    });
    return result;
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function saveNotificationPrefs(prefs: NotificationPrefs): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
}
