/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NotificationsScreen } from '../src/screens/profile/NotificationsScreen';
import { loadNotificationPrefs } from '../src/store/notificationPrefs';
import { render, screenText } from '../test-utils/rendererUtils';

beforeEach(async () => {
  await AsyncStorage.clear();
});

test('toggle mengubah dan menyimpan preferensi, plus info push belum aktif', async () => {
  const props = {
    navigation: { goBack: jest.fn() },
    route: {},
  } as unknown as React.ComponentProps<typeof NotificationsScreen>;
  const renderer = await render(<NotificationsScreen {...props} />);

  expect(screenText(renderer)).toContain('Notifikasi push belum aktif');

  const tips = renderer.root.find(
    (n) => n.props.testID === 'switch-skinTips' && typeof n.props.onValueChange === 'function',
  );
  expect(tips.props.value).toBe(true);
  await ReactTestRenderer.act(async () => {
    tips.props.onValueChange(false);
  });

  expect((await loadNotificationPrefs()).skinTips).toBe(false);
});
