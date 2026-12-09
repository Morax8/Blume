/**
 * @format
 */

import React from 'react';
import { Linking } from 'react-native';
import { FacilitiesScreen } from '../src/screens/home/FacilitiesScreen';
import { facilityService } from '../src/services/facilityService';
import {
  LocationError,
  getCurrentLocation,
} from '../src/services/locationService';
import { press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/facilityService', () => ({
  facilityService: { nearby: jest.fn() },
}));
jest.mock('../src/services/locationService', () => {
  const actual = jest.requireActual('../src/services/locationService');
  return { ...actual, getCurrentLocation: jest.fn() };
});

const nearby = facilityService.nearby as jest.Mock;
const locate = getCurrentLocation as jest.Mock;

const FACILITIES = [
  {
    id: 'f1',
    name: 'RSUPN Dr. Cipto Mangunkusumo',
    city: 'Jakarta Pusat',
    address: 'Jl. Diponegoro No. 71',
    lat: -6.1966,
    lng: 106.8465,
    distanceKm: 2.3,
  },
  {
    id: 'f2',
    name: 'RS Husada',
    city: 'Jakarta Pusat',
    address: 'Jl. Raya Mangga Besar',
    lat: -6.1496,
    lng: 106.8277,
    distanceKm: 0.8,
  },
];

async function renderScreen() {
  const props = {
    navigation: { goBack: jest.fn() },
    route: {},
  } as unknown as React.ComponentProps<typeof FacilitiesScreen>;
  return render(<FacilitiesScreen {...props} />);
}

beforeEach(() => {
  jest.clearAllMocks();
  locate.mockResolvedValue({ lat: -6.1754, lng: 106.8272 });
  nearby.mockResolvedValue(FACILITIES);
});

test('mengambil lokasi lalu menampilkan faskes dengan jarak, radius awal 10 km', async () => {
  const renderer = await renderScreen();
  expect(nearby).toHaveBeenCalledWith(-6.1754, 106.8272, 10);
  const text = screenText(renderer);
  expect(text).toContain('RSUPN Dr. Cipto Mangunkusumo');
  expect(text).toContain('2,3 km');
  expect(text).toContain('800 m');
  expect(text).toContain('Data contoh');
});

test('mengganti radius memuat ulang tanpa meminta lokasi lagi', async () => {
  const renderer = await renderScreen();
  await press(renderer, '20 km');
  expect(nearby).toHaveBeenLastCalledWith(-6.1754, 106.8272, 20);
  expect(locate).toHaveBeenCalledTimes(1);
});

test('izin lokasi ditolak: pesan, dan Coba lagi meminta lokasi ulang', async () => {
  locate.mockRejectedValueOnce(new LocationError('denied', 'ditolak'));
  const renderer = await renderScreen();
  expect(screenText(renderer)).toContain('Izin lokasi ditolak');
  expect(nearby).not.toHaveBeenCalled();
  await press(renderer, 'Coba lagi');
  expect(locate).toHaveBeenCalledTimes(2);
  expect(screenText(renderer)).toContain('RS Husada');
});

test('GPS tidak tersedia: pesan menyuruh mengaktifkan GPS', async () => {
  locate.mockRejectedValueOnce(new LocationError('unavailable', 'x'));
  const renderer = await renderScreen();
  expect(screenText(renderer)).toContain('GPS');
});

test('tidak ada faskes di radius: pesan dengan radius, saran perbesar', async () => {
  nearby.mockResolvedValue([]);
  const renderer = await renderScreen();
  const text = screenText(renderer);
  expect(text).toContain('Tidak ada faskes dalam 10 km');
  expect(text).toContain('Jakarta dan Tangerang');
});

test('gagal memuat dari server: pesan error', async () => {
  nearby.mockRejectedValue(new Error('Network Error'));
  const renderer = await renderScreen();
  expect(screenText(renderer)).toContain('Gagal memuat faskes');
});

test('ketuk faskes membuka rute di Google Maps', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const renderer = await renderScreen();
  await press(renderer, 'RS Husada');
  expect(open).toHaveBeenCalledWith(
    'https://www.google.com/maps/dir/?api=1&destination=-6.1496,106.8277',
  );
  open.mockRestore();
});
