/**
 * @format
 */

import React from 'react';
import { launchImageLibrary } from 'react-native-image-picker';
import { DoctorEditProfileScreen } from '../src/screens/doctor/DoctorEditProfileScreen';
import { doctorPortalService } from '../src/services/doctorPortalService';
import { doctorService } from '../src/services/doctorService';
import { useAuthStore } from '../src/store/useAuthStore';
import { changeText, isDisabled, press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/doctorPortalService', () => ({
  doctorPortalService: { updateMe: jest.fn(), uploadAvatar: jest.fn() },
}));
jest.mock('../src/services/doctorService', () => ({
  doctorService: { getDoctorById: jest.fn() },
}));

const updateMe = doctorPortalService.updateMe as jest.Mock;
const uploadAvatar = doctorPortalService.uploadAvatar as jest.Mock;
const getDoctorById = doctorService.getDoctorById as jest.Mock;
const picker = launchImageLibrary as jest.Mock;

async function renderScreen() {
  const goBack = jest.fn();
  const props = { navigation: { goBack }, route: {} } as unknown as React.ComponentProps<
    typeof DoctorEditProfileScreen
  >;
  const renderer = await render(<DoctorEditProfileScreen {...props} />);
  return { renderer, goBack };
}

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({
    token: 't',
    isAuthenticated: true,
    user: { id: 'u1', name: 'dr. Anindya', email: 'anindya@blume.id', role: 'doctor', doctorId: 'dr1' },
  });
  getDoctorById.mockResolvedValue({
    id: 'dr1',
    name: 'dr. Anindya',
    specialization: 'Kulit',
    hospital: 'RS Cipto',
    price: 150000,
    bio: 'Fokus jerawat',
  });
  updateMe.mockResolvedValue({ id: 'dr1' });
  uploadAvatar.mockResolvedValue({ id: 'dr1', avatarUrl: 'http://x/a.jpg' });
});

test('nilai awal diisi dari profil dokter', async () => {
  const { renderer } = await renderScreen();
  expect(getDoctorById).toHaveBeenCalledWith('dr1');
  const value = (id: string) =>
    renderer.root.find((n) => n.props.testID === id && n.props.onChangeText).props.value;
  expect(value('doctor-price')).toBe('150000');
  expect(value('doctor-hospital')).toBe('RS Cipto');
  expect(value('doctor-bio')).toBe('Fokus jerawat');
  expect(screenText(renderer)).toContain('13/300');
});

test('bio lebih dari 300 karakter: pesan tampil dan Simpan nonaktif', async () => {
  const { renderer } = await renderScreen();
  await changeText(renderer, 'doctor-bio', 'x'.repeat(301));
  expect(screenText(renderer)).toContain('Bio maksimal 300 karakter');
  expect(isDisabled(renderer, 'Simpan')).toBe(true);
});

test('Simpan mengirim field yang berubah, tarif sebagai angka', async () => {
  const { renderer, goBack } = await renderScreen();
  await changeText(renderer, 'doctor-price', '120000');
  await changeText(renderer, 'doctor-bio', 'Fokus eksim');
  await press(renderer, 'Simpan');
  expect(updateMe).toHaveBeenCalledWith({ price: 120000, bio: 'Fokus eksim' });
  expect(uploadAvatar).not.toHaveBeenCalled();
  expect(goBack).toHaveBeenCalled();
});

test('tarif bukan angka: pesan tampil dan API tidak dipanggil', async () => {
  const { renderer } = await renderScreen();
  await changeText(renderer, 'doctor-price', '12a');
  await press(renderer, 'Simpan');
  expect(screenText(renderer)).toContain('Tarif harus berupa angka');
  expect(updateMe).not.toHaveBeenCalled();
});

test('foto baru diunggah lewat uploadAvatar', async () => {
  picker.mockResolvedValue({ assets: [{ uri: 'file:///foto.jpg' }] });
  const { renderer } = await renderScreen();
  await press(renderer, 'Ganti foto');
  await press(renderer, 'Simpan');
  expect(uploadAvatar).toHaveBeenCalledWith('file:///foto.jpg');
  expect(updateMe).not.toHaveBeenCalled();
});
