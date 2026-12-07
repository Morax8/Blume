/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Alert } from 'react-native';
import { DoctorProfileScreen } from '../src/screens/doctor/DoctorProfileScreen';
import { doctorPortalService } from '../src/services/doctorPortalService';
import { doctorService } from '../src/services/doctorService';
import { useAuthStore } from '../src/store/useAuthStore';
import { press, render, screenText } from '../test-utils/rendererUtils';

const navigate = jest.fn();
const renderProfile = () =>
  render(
    <DoctorProfileScreen
      {...({
        navigation: { navigate },
        route: {},
      } as unknown as React.ComponentProps<typeof DoctorProfileScreen>)}
    />,
  );

jest.mock('../src/services/doctorPortalService', () => ({
  doctorPortalService: { setOnline: jest.fn() },
}));
jest.mock('../src/services/doctorService', () => ({
  doctorService: { getDoctorById: jest.fn() },
}));

const setOnline = doctorPortalService.setOnline as jest.Mock;
const getDoctorById = doctorService.getDoctorById as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({
    token: 't',
    isAuthenticated: true,
    user: {
      id: 'u1',
      name: 'dr. Anindya',
      email: 'anindya@blume.id',
      role: 'doctor',
      doctorId: 'dr1',
    },
  });
  getDoctorById.mockResolvedValue({
    id: 'dr1',
    name: 'dr. Anindya',
    specialization: 'Spesialis Kulit dan Kelamin',
    hospital: 'RS Cipto',
    isOnline: true,
  });
  setOnline.mockResolvedValue({ id: 'dr1', isOnline: false });
});

test('menampilkan profil dokter dari data dokter', async () => {
  const renderer = await renderProfile();
  expect(getDoctorById).toHaveBeenCalledWith('dr1');
  const text = screenText(renderer);
  expect(text).toContain('dr. Anindya');
  expect(text).toContain('Spesialis Kulit dan Kelamin');
  expect(text).toContain('RS Cipto');
});

test('saklar online memanggil setOnline(false)', async () => {
  const renderer = await renderProfile();
  const sw = renderer.root.find(
    n => n.props.testID === 'switch-online' && n.props.onValueChange,
  );
  expect(sw.props.value).toBe(true);
  await ReactTestRenderer.act(async () => {
    sw.props.onValueChange(false);
  });
  expect(setOnline).toHaveBeenCalledWith(false);
});

test('Keluar meminta konfirmasi lalu logout', async () => {
  const alert = jest
    .spyOn(Alert, 'alert')
    .mockImplementation((_t, _m, buttons) => {
      buttons?.find(b => b.style === 'destructive')?.onPress?.();
    });
  const renderer = await renderProfile();
  await press(renderer, 'Keluar');
  expect(alert).toHaveBeenCalled();
  expect(useAuthStore.getState().isAuthenticated).toBe(false);
  alert.mockRestore();
});

test('menu Profil: Edit profil, Privasi, Bantuan, Tentang membuka layarnya', async () => {
  const renderer = await renderProfile();
  const text = screenText(renderer);
  for (const label of [
    'Edit profil',
    'Privasi & Keamanan',
    'Bantuan',
    'Tentang Blume',
  ]) {
    expect(text).toContain(label);
  }
  // Ganti password pindah ke dalam Privasi & Keamanan.
  expect(text).not.toContain('Ganti password');
  await press(renderer, 'Edit profil');
  expect(navigate).toHaveBeenCalledWith('DoctorEditProfile');
  await press(renderer, 'Privasi & Keamanan');
  expect(navigate).toHaveBeenCalledWith('DoctorPrivacy');
  await press(renderer, 'Bantuan');
  expect(navigate).toHaveBeenCalledWith('DoctorHelp');
  await press(renderer, 'Tentang Blume');
  expect(navigate).toHaveBeenCalledWith('DoctorAbout');
});

test('Jam praktik tidak lagi di menu Profil (pindah ke tab Jadwal)', async () => {
  const renderer = await renderProfile();
  expect(screenText(renderer)).not.toContain('Jam praktik');
});
