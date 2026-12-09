/**
 * @format
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { LaunchGate, ONBOARDING_SEEN_KEY } from '../src/navigation/LaunchGate';
import { useAuthStore } from '../src/store/useAuthStore';
import { press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/navigation/RootNavigator', () => ({
  RootNavigator: () => {
    const { Text } = require('react-native');
    return <Text>ROOT NAVIGATOR</Text>;
  },
}));

jest.mock('../src/components/common/DisclaimerModal', () => ({
  DisclaimerModal: () => null,
}));

beforeEach(async () => {
  await AsyncStorage.clear();
  useAuthStore.setState({ token: null, user: null, isAuthenticated: false });
});

test('install baru menampilkan Start 4, bukan Start 1-3', async () => {
  const renderer = await render(<LaunchGate splashDurationMs={0} />);
  const text = screenText(renderer);
  expect(text).toContain('Begin your treatment with Blume.');
  expect(text).toContain('Get Started');
  expect(text).not.toContain('Skincare, but make it smarter.');
});

test('Skip menyimpan flag dan masuk ke navigasi auth', async () => {
  const renderer = await render(<LaunchGate splashDurationMs={0} />);
  await press(renderer, 'Skip');
  expect(await AsyncStorage.getItem(ONBOARDING_SEEN_KEY)).toBe('1');
  expect(screenText(renderer)).toContain('ROOT NAVIGATOR');
});

test('Get Started juga menyelesaikan onboarding', async () => {
  const renderer = await render(<LaunchGate splashDurationMs={0} />);
  await press(renderer, 'Get Started');
  expect(await AsyncStorage.getItem(ONBOARDING_SEEN_KEY)).toBe('1');
  expect(screenText(renderer)).toContain('ROOT NAVIGATOR');
});

test('onboarding hanya tampil sekali', async () => {
  await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, '1');
  const renderer = await render(<LaunchGate splashDurationMs={0} />);
  expect(screenText(renderer)).toContain('ROOT NAVIGATOR');
  expect(screenText(renderer)).not.toContain('Begin your treatment');
});

test('sesi login melewati onboarding walaupun flag belum ada', async () => {
  useAuthStore.setState({
    token: 't',
    isAuthenticated: true,
    user: { id: 'u1', name: 'Demo', email: 'demo@blume.id' },
  });
  const renderer = await render(<LaunchGate splashDurationMs={0} />);
  expect(screenText(renderer)).toContain('ROOT NAVIGATOR');
  expect(screenText(renderer)).not.toContain('Begin your treatment');
});
