/**
 * @format
 */

import { isTabBarHidden } from '../src/navigation/tabBarVisibility';

const route = (focused: string) =>
  ({
    key: 'tab',
    name: 'DoctorChatTab',
    state: {
      index: 1,
      routes: [{ name: 'DoctorChatList' }, { name: focused }],
    },
  } as never);

test('tab bar disembunyikan saat ruang chat terbuka', () => {
  expect(isTabBarHidden(route('DoctorChatRoom'))).toBe(true);
  expect(isTabBarHidden(route('ChatRoom'))).toBe(true);
});

test('tab bar tampil di layar lain', () => {
  expect(isTabBarHidden(route('DoctorScanDetail'))).toBe(false);
  expect(isTabBarHidden({ key: 'tab', name: 'DoctorChatTab' } as never)).toBe(
    false,
  );
});
