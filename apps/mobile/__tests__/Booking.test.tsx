/**
 * @format
 */

import React from 'react';
import { AxiosError } from 'axios';
import { BookingScreen } from '../src/screens/consultation/BookingScreen';
import { appointmentService } from '../src/services/appointmentService';
import { doctorService } from '../src/services/doctorService';
import { detectionService } from '../src/services/detectionService';
import ReactTestRenderer from 'react-test-renderer';
import { nextSevenDays, wibDateKey } from '../src/utils/wib';
import { changeText, isDisabled, press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/appointmentService', () => ({
  appointmentService: { getSlots: jest.fn(), create: jest.fn() },
}));
jest.mock('../src/services/doctorService', () => ({
  doctorService: { getDoctorById: jest.fn() },
}));
jest.mock('../src/services/detectionService', () => ({
  detectionService: { getHistory: jest.fn() },
}));
const getHistory = detectionService.getHistory as jest.Mock;
const HISTORY = [
  {
    id: 'd1',
    imageUrl: 'http://x/uploads/a.jpg',
    diseaseName: 'Herpes Zoster',
    confidence: 0.167,
    isHealthy: false,
    scannedAt: '2029-12-30T13:57:00Z',
  },
];

const getSlots = appointmentService.getSlots as jest.Mock;
const create = appointmentService.create as jest.Mock;
const getDoctorById = doctorService.getDoctorById as jest.Mock;

const SLOTS = [
  { startsAt: '2030-01-01T02:00:00Z', available: true }, // 09:00
  { startsAt: '2030-01-01T02:30:00Z', available: false }, // 09:30
  { startsAt: '2030-01-01T03:00:00Z', available: true }, // 10:00
];

async function renderBooking(extraParams: Record<string, unknown> = {}) {
  const navigate = jest.fn();
  const popToTop = jest.fn();
  const props = {
    navigation: { navigate, popToTop, goBack: jest.fn() },
    route: { params: { doctorId: 'dr1', doctorName: 'dr. Sarah', ...extraParams } },
  } as unknown as React.ComponentProps<typeof BookingScreen>;
  const renderer = await render(<BookingScreen {...props} />);
  return { renderer, navigate, popToTop };
}

function conflict(): AxiosError {
  return new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 409,
    data: { detail: 'Slot sudah dipesan' },
  } as never);
}

async function pressTestId(
  renderer: Awaited<ReturnType<typeof render>>,
  testID: string,
): Promise<void> {
  const node = renderer.root.find(
    (n) => n.props.testID === testID && typeof n.props.onPress === 'function',
  );
  await ReactTestRenderer.act(async () => {
    node.props.onPress();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  getHistory.mockResolvedValue(HISTORY);
  getSlots.mockResolvedValue(SLOTS);
  getDoctorById.mockResolvedValue({
    id: 'dr1',
    name: 'dr. Sarah',
    specialization: 'Dermatologi',
    price: 150000,
  });
});

describe('BookingScreen', () => {
  test('memuat slot hari ini dan menampilkan jam serta harga', async () => {
    const { renderer } = await renderBooking();
    expect(getSlots).toHaveBeenCalledWith('dr1', wibDateKey(new Date()));
    const text = screenText(renderer);
    expect(text).toContain('dr. Sarah');
    expect(text).toContain('09:00');
    expect(text).toContain('10:00');
    expect(text).toContain('Rp150.000');
  });

  test('Konfirmasi nonaktif sampai slot tersedia dipilih; slot penuh tidak bisa dipilih', async () => {
    const { renderer } = await renderBooking();
    expect(isDisabled(renderer, 'Konfirmasi Booking')).toBe(true);
    await press(renderer, '09:30');
    expect(isDisabled(renderer, 'Konfirmasi Booking')).toBe(true);
    await press(renderer, '09:00');
    expect(isDisabled(renderer, 'Konfirmasi Booking')).toBe(false);
  });

  test('konfirmasi membuat booking dengan catatan lalu membuka Jadwal Saya', async () => {
    create.mockResolvedValue({ id: 'a1' });
    const { renderer, navigate, popToTop } = await renderBooking();
    await press(renderer, '10:00');
    await changeText(renderer, 'booking-note', 'jerawat di dahi');
    await press(renderer, 'Konfirmasi Booking');
    expect(create).toHaveBeenCalledWith({
      doctorId: 'dr1',
      startsAt: '2030-01-01T03:00:00Z',
      note: 'jerawat di dahi',
    });
    expect(popToTop).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('ScheduleTab', { screen: 'MyAppointments' });
  });

  test('[RF 1] slot sudah dipesan (409): pesan tampil, slot dimuat ulang, pilihan dikosongkan', async () => {
    create.mockRejectedValue(conflict());
    const { renderer, navigate } = await renderBooking();
    await press(renderer, '09:00');
    await press(renderer, 'Konfirmasi Booking');
    expect(screenText(renderer)).toContain('Slot sudah dipesan');
    expect(getSlots).toHaveBeenCalledTimes(2);
    expect(isDisabled(renderer, 'Konfirmasi Booking')).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });

  test('ganti tanggal memuat slot tanggal itu', async () => {
    const day = nextSevenDays(new Date())[1];
    const { renderer } = await renderBooking();
    await press(renderer, `${day.weekday}${day.day}`);
    expect(getSlots).toHaveBeenLastCalledWith('dr1', day.key);
  });

  test('scan dari detail riwayat sudah terpilih dan ikut dikirim', async () => {
    create.mockResolvedValue({ id: 'a1' });
    const { renderer } = await renderBooking({ detectionId: 'd1' });
    expect(screenText(renderer)).toContain('Lampirkan hasil scan (opsional)');
    expect(screenText(renderer)).toContain('Herpes Zoster');
    await press(renderer, '10:00');
    await press(renderer, 'Konfirmasi Booking');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ doctorId: 'dr1', detectionId: 'd1' }),
    );
  });

  test('tap scan terpilih lagi menghapus lampiran', async () => {
    create.mockResolvedValue({ id: 'a1' });
    const { renderer } = await renderBooking({ detectionId: 'd1' });
    await pressTestId(renderer, 'scan-option-d1');
    await press(renderer, '10:00');
    await press(renderer, 'Konfirmasi Booking');
    expect(create.mock.calls[0][0].detectionId).toBeUndefined();
  });

  test('pilih scan dari daftar lalu konfirmasi', async () => {
    create.mockResolvedValue({ id: 'a1' });
    const { renderer } = await renderBooking();
    await pressTestId(renderer, 'scan-option-d1');
    await press(renderer, '10:00');
    await press(renderer, 'Konfirmasi Booking');
    expect(create.mock.calls[0][0].detectionId).toBe('d1');
  });

  test('[final] scan bawaan yang sudah dihapus tidak ikut dikirim', async () => {
    create.mockResolvedValue({ id: 'a1' });
    const { renderer } = await renderBooking({ detectionId: 'sudah-dihapus' });
    await press(renderer, '10:00');
    await press(renderer, 'Konfirmasi Booking');
    expect(create.mock.calls[0][0].detectionId).toBeUndefined();
  });

  test('riwayat scan kosong: tampil "Belum ada hasil scan"', async () => {
    getHistory.mockResolvedValue([]);
    const { renderer } = await renderBooking();
    expect(screenText(renderer)).toContain('Belum ada hasil scan');
  });

  test('gagal memuat slot: pesan error tanpa crash', async () => {
    getSlots.mockRejectedValue(new Error('offline'));
    const { renderer } = await renderBooking();
    expect(screenText(renderer)).toContain('Gagal memuat jadwal');
    expect(isDisabled(renderer, 'Konfirmasi Booking')).toBe(true);
  });
});

test('bio dokter tampil di bawah nama bila ada', async () => {
  getDoctorById.mockResolvedValue({ id: 'dr1', name: 'dr. Sarah', specialization: 'Kulit', bio: 'Fokus jerawat' });
  getSlots.mockResolvedValue(SLOTS);
  const { renderer } = await renderBooking();
  expect(screenText(renderer)).toContain('Fokus jerawat');
});

test('tanggal tanpa slot (tutup/libur) menampilkan alasan', async () => {
  getSlots.mockResolvedValue([]);
  const { renderer } = await renderBooking();
  expect(screenText(renderer)).toContain('Dokter tidak praktik pada tanggal ini');
});
