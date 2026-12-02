/**
 * @format
 */

import React from 'react';
import { DoctorListScreen } from '../src/screens/consultation/DoctorListScreen';
import { doctorService } from '../src/services/doctorService';
import type { Doctor } from '../src/types/user';
import { changeText, press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/doctorService', () => ({
  doctorService: { getDoctors: jest.fn() },
}));

const getDoctors = doctorService.getDoctors as jest.Mock;

const sarah: Doctor = {
  id: 'dr1',
  name: 'dr. Sarah Jensen, Sp.KK',
  specialization: 'Dermatologi',
  rating: 4.9,
  isOnline: true,
  price: 150000,
};
const budi: Doctor = { id: 'dr2', name: 'dr. Budi', specialization: 'Umum' };

async function renderList(params?: Record<string, unknown>) {
  const navigate = jest.fn();
  const setParams = jest.fn();
  const props = { navigation: { navigate, setParams }, route: { params } } as unknown as React.ComponentProps<
    typeof DoctorListScreen
  >;
  const renderer = await render(<DoctorListScreen {...props} />);
  return { renderer, navigate, setParams };
}

beforeEach(() => {
  jest.clearAllMocks();
  getDoctors.mockResolvedValue([sarah]);
});

describe('DoctorListScreen', () => {
  test('menampilkan dokter dengan harga rupiah', async () => {
    const { renderer } = await renderList();
    const text = screenText(renderer);
    expect(text).toContain('dr. Sarah Jensen, Sp.KK');
    expect(text).toContain('Rp150.000');
  });

  test('tombol Booking membuka layar Booking dengan dokter itu', async () => {
    const { renderer, navigate } = await renderList();
    await press(renderer, 'Booking');
    expect(navigate).toHaveBeenCalledWith('Booking', {
      doctorId: 'dr1',
      doctorName: 'dr. Sarah Jensen, Sp.KK',
    });
  });

  test('scan yang dibawa dari detail riwayat diteruskan ke Booking', async () => {
    const { renderer, navigate } = await renderList({ detectionId: 'd1' });
    await press(renderer, 'Booking');
    expect(navigate).toHaveBeenCalledWith('Booking', {
      doctorId: 'dr1',
      doctorName: 'dr. Sarah Jensen, Sp.KK',
      detectionId: 'd1',
    });
  });

  test('[final] scan bawaan dipakai sekali lalu dihapus dari param', async () => {
    const { renderer, setParams } = await renderList({ detectionId: 'd1' });
    await press(renderer, 'Booking');
    expect(setParams).toHaveBeenCalledWith({ detectionId: undefined });
  });

  test('"Jadwal Saya" membuka daftar booking', async () => {
    const { renderer, navigate } = await renderList();
    await press(renderer, 'Jadwal Saya');
    expect(navigate).toHaveBeenCalledWith('ScheduleTab', { screen: 'MyAppointments' });
  });

  test('dokter tanpa harga/rating tidak menampilkan Rp atau undefined', async () => {
    getDoctors.mockResolvedValue([budi]);
    const { renderer } = await renderList();
    const text = screenText(renderer);
    expect(text).toContain('dr. Budi');
    expect(text).not.toContain('Rp');
    expect(text).not.toContain('undefined');
  });

  test('pencarian menyaring dokter berdasarkan nama atau spesialisasi', async () => {
    getDoctors.mockResolvedValue([sarah, budi]);
    const { renderer } = await renderList();
    await changeText(renderer, 'doctor-search', 'umum');
    const text = screenText(renderer);
    expect(text).toContain('dr. Budi');
    expect(text).not.toContain('dr. Sarah Jensen');
  });
});
