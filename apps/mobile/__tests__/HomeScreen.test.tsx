/**
 * @format
 */

import React from 'react';
import { ScrollView } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { HomeScreen } from '../src/screens/home/HomeScreen';
import { detectionService } from '../src/services/detectionService';
import { doctorService } from '../src/services/doctorService';
import type { Doctor } from '../src/types/user';
import type { DetectionHistoryItem } from '../src/types/detection';
import { press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('@react-navigation/native', () => {
  const ReactActual = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useFocusEffect: (cb: () => void) => ReactActual.useEffect(cb, [cb]),
  };
});
jest.mock('../src/services/detectionService', () => ({
  detectionService: { getHistory: jest.fn() },
}));
jest.mock('../src/services/doctorService', () => ({
  doctorService: { getDoctors: jest.fn() },
}));

const history = detectionService.getHistory as jest.Mock;
const doctors = doctorService.getDoctors as jest.Mock;

const scan: DetectionHistoryItem = {
  id: 'd1',
  imageUrl: '',
  diseaseName: 'Jerawat Vulgaris',
  confidence: 0.94,
  isHealthy: false,
  scannedAt: '2026-12-01T07:20:00Z',
};
const doctor: Doctor = {
  id: 'dr1',
  name: 'dr. Sarah Jensen, Sp.KK',
  specialization: 'Dermatologi',
  rating: 4.9,
  isOnline: true,
  price: 150000,
};

async function renderHome() {
  const navigate = jest.fn();
  const props = { navigation: { navigate }, route: {} } as unknown as React.ComponentProps<
    typeof HomeScreen
  >;
  const renderer = await render(<HomeScreen {...props} />);
  return { renderer, navigate };
}

beforeEach(() => {
  jest.clearAllMocks();
  history.mockResolvedValue([scan]);
  doctors.mockResolvedValue([doctor]);
});

describe('hero dan aksi cepat', () => {
  test('hero Scan membuka tab Scan', async () => {
    const { renderer, navigate } = await renderHome();
    expect(screenText(renderer)).toContain('Cek kondisi kulitmu dengan AI');
    await press(renderer, 'Scan Sekarang');
    expect(navigate).toHaveBeenCalledWith('ScanTab');
  });

  test('Konsultasi membuka daftar dokter dan Faskes Terdekat membuka daftar faskes', async () => {
    const { renderer, navigate } = await renderHome();
    await press(renderer, 'Konsultasi');
    expect(navigate).toHaveBeenCalledWith('ConsultationTab', { screen: 'DoctorList' });
    await press(renderer, 'Faskes Terdekat');
    expect(navigate).toHaveBeenCalledWith('Facilities');
  });

  test('Jadwal Saya membuka tab Jadwal', async () => {
    const { renderer, navigate } = await renderHome();
    await press(renderer, 'Jadwal Saya');
    expect(navigate).toHaveBeenCalledWith('ScheduleTab', { screen: 'MyAppointments' });
  });

  test('aksi cepat 2x2 berurutan: Konsultasi, Jadwal Saya, Riwayat, Faskes Terdekat', async () => {
    const { renderer } = await renderHome();
    const text = screenText(renderer);
    const order = ['Konsultasi', 'Jadwal Saya', 'Riwayat', 'Faskes Terdekat'].map((l) => text.indexOf(l));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
  });

  test('Riwayat men-scroll ke bagian Riwayat Deteksi', async () => {
    // Mock ScrollView bawaan RN menaruh scrollTo sebagai jest.fn di prototype-nya.
    const scrollTo = (ScrollView as unknown as { prototype: { scrollTo: jest.Mock } })
      .prototype.scrollTo;
    const { renderer } = await renderHome();
    await press(renderer, 'Riwayat');
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ animated: true }));
  });

  test('riwayat kosong: pesan kosong tampil dan tap Riwayat tidak melempar', async () => {
    history.mockResolvedValue([]);
    const { renderer } = await renderHome();
    expect(screenText(renderer)).toContain('Belum ada riwayat');
    await expect(press(renderer, 'Riwayat')).resolves.toBeUndefined();
  });
});

describe('carousel dokter', () => {
  test('menampilkan dokter dengan harga rupiah dan membuka booking', async () => {
    const { renderer, navigate } = await renderHome();
    const text = screenText(renderer);
    expect(text).toContain('dr. Sarah Jensen, Sp.KK');
    expect(text).toContain('Rp150.000');

    await press(renderer, 'Booking');
    expect(navigate).toHaveBeenCalledWith('ConsultationTab', {
      screen: 'Booking',
      params: { doctorId: 'dr1', doctorName: 'dr. Sarah Jensen, Sp.KK' },
    });
    await press(renderer, 'Lihat semua');
    expect(navigate).toHaveBeenCalledWith('ConsultationTab', { screen: 'DoctorList' });
  });

  test('gagal memuat dokter: bagian disembunyikan, riwayat tetap tampil', async () => {
    doctors.mockRejectedValue(new Error('gagal'));
    const { renderer } = await renderHome();
    const text = screenText(renderer);
    expect(text).not.toContain('Konsultasi dengan dokter');
    expect(text).toContain('Jerawat Vulgaris');
  });

  test('dokter tanpa harga, rating, dan avatar tetap rapi', async () => {
    doctors.mockResolvedValue([{ id: 'dr2', name: 'dr. Budi', specialization: 'Umum' }]);
    const { renderer } = await renderHome();
    const text = screenText(renderer);
    expect(text).toContain('dr. Budi');
    expect(text).not.toContain('Rp');
    expect(text).not.toContain('undefined');
    expect(text).not.toContain('NaN');
  });

  test('riwayat gagal tetapi dokter berhasil: error riwayat dan dokter sama-sama tampil', async () => {
    history.mockRejectedValue(new Error('gagal'));
    const { renderer } = await renderHome();
    const text = screenText(renderer);
    expect(text).toContain('dr. Sarah Jensen, Sp.KK');
    expect(text).toContain('Konsultasi dengan dokter');
    expect(text).not.toContain('Belum ada riwayat');
  });
});

test('lonceng notifikasi di header membuka pusat notifikasi', async () => {
  const navigate = jest.fn();
  const props = { navigation: { navigate }, route: {} } as unknown as React.ComponentProps<
    typeof HomeScreen
  >;
  const renderer = await render(<HomeScreen {...props} />);
  const bell = renderer.root.find(
    (n) => n.props.testID === 'notification-bell' && typeof n.props.onPress === 'function',
  );
  expect(bell.props.accessibilityLabel).toContain('Notifikasi');
  await ReactTestRenderer.act(async () => {
    bell.props.onPress();
  });
  expect(navigate).toHaveBeenCalledWith('NotificationCenter');
});
