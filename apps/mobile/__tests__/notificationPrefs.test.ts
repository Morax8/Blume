/**
 * @format
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_PREFS,
  loadNotificationPrefs,
  saveNotificationPrefs,
} from '../src/store/notificationPrefs';

const KEY = 'blume_notification_prefs_v1';

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('notificationPrefs', () => {
  test('belum pernah disimpan -> default', async () => {
    expect(await loadNotificationPrefs()).toEqual(DEFAULT_PREFS);
  });

  test('simpan lalu muat mengembalikan nilai yang sama', async () => {
    const prefs = { scanReminder: false, consultationInfo: true, skinTips: false };
    await saveNotificationPrefs(prefs);
    expect(await loadNotificationPrefs()).toEqual(prefs);
  });

  test('JSON rusak -> default tanpa melempar', async () => {
    await AsyncStorage.setItem(KEY, '{bukan json');
    await expect(loadNotificationPrefs()).resolves.toEqual(DEFAULT_PREFS);
  });

  test('sebagian field hilang -> field lain pakai default', async () => {
    await AsyncStorage.setItem(KEY, '{"skinTips":false}');
    expect(await loadNotificationPrefs()).toEqual({ ...DEFAULT_PREFS, skinTips: false });
  });

  test('field bertipe salah diabaikan', async () => {
    await AsyncStorage.setItem(KEY, '{"scanReminder":"ya","skinTips":false}');
    expect(await loadNotificationPrefs()).toEqual({ ...DEFAULT_PREFS, skinTips: false });
  });
});
