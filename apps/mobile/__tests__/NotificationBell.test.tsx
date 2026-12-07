/**
 * @format
 */

import React from 'react';
import { NotificationBell } from '../src/components/common/NotificationBell';
import { useNotificationStore } from '../src/store/useNotificationStore';
import { render, screenText } from '../test-utils/rendererUtils';
import ReactTestRenderer from 'react-test-renderer';

const bell = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.find((n) => n.props.testID === 'notification-bell' && typeof n.props.onPress === 'function');

test('badge angka belum dibaca dan label aksesibilitas', async () => {
  useNotificationStore.setState({ unread: 3 });
  const onPress = jest.fn();
  const r = await render(<NotificationBell onPress={onPress} />);
  expect(screenText(r)).toContain('3');
  expect(bell(r).props.accessibilityLabel).toBe('Notifikasi, 3 belum dibaca');
  await ReactTestRenderer.act(async () => {
    bell(r).props.onPress();
  });
  expect(onPress).toHaveBeenCalled();
});

test('tanpa notifikasi belum dibaca: tanpa badge', async () => {
  useNotificationStore.setState({ unread: 0 });
  const r = await render(<NotificationBell onPress={() => {}} />);
  expect(r.root.findAll((n) => n.props.testID === 'notification-badge')).toHaveLength(0);
  expect(bell(r).props.accessibilityLabel).toBe('Notifikasi');
});

test('lebih dari 9 ditampilkan 9+', async () => {
  useNotificationStore.setState({ unread: 12 });
  const r = await render(<NotificationBell onPress={() => {}} />);
  expect(screenText(r)).toContain('9+');
});
