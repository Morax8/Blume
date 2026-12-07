/**
 * @format
 */

import React from 'react';
import { DoctorAboutScreen } from '../src/screens/doctor/DoctorAboutScreen';
import { DoctorHelpScreen } from '../src/screens/doctor/DoctorHelpScreen';
import { DoctorPrivacyScreen } from '../src/screens/doctor/DoctorPrivacyScreen';
import { APP_VERSION } from '../src/utils/constants';
import { press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/authService', () => ({
  authService: { changePassword: jest.fn() },
}));

function propsFor<T>(): T {
  return { navigation: { goBack: jest.fn() }, route: {} } as unknown as T;
}

test('Privasi dokter: ganti password, data pasien, tanpa hapus akun', async () => {
  const renderer = await render(
    <DoctorPrivacyScreen
      {...propsFor<React.ComponentProps<typeof DoctorPrivacyScreen>>()}
    />,
  );
  const text = screenText(renderer);
  expect(text).toContain('Ganti password');
  expect(text).toContain('Data pasien');
  expect(text).toContain('admin');
  expect(text).not.toContain('Hapus riwayat scan');
  expect(text).not.toContain('Hapus akun permanen');
});

test('Bantuan dokter: FAQ sisi dokter, jawaban terbuka saat diketuk', async () => {
  const renderer = await render(
    <DoctorHelpScreen
      {...propsFor<React.ComponentProps<typeof DoctorHelpScreen>>()}
    />,
  );
  const q = 'Bagaimana mengatur jam praktik?';
  expect(screenText(renderer)).toContain(q);
  expect(screenText(renderer)).not.toContain('tab Jadwal');
  await press(renderer, q);
  expect(screenText(renderer)).toContain('tab Jadwal');
  expect(screenText(renderer)).toContain('support@blume.id');
});

test('Tentang dokter: versi dan disclaimer AI', async () => {
  const renderer = await render(
    <DoctorAboutScreen
      {...propsFor<React.ComponentProps<typeof DoctorAboutScreen>>()}
    />,
  );
  const text = screenText(renderer);
  expect(text).toContain(`Versi ${APP_VERSION}`);
  expect(text).toContain('Bukan diagnosis medis');
  expect(text).not.toContain('ConvNeXt');
});
