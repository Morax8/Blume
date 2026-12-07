/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Alert } from 'react-native';
import { MyAppointmentsScreen } from '../src/screens/consultation/MyAppointmentsScreen';
import { appointmentService } from '../src/services/appointmentService';
import type { Appointment, AppointmentPhase } from '../src/types/user';
import { press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('@react-navigation/native', () => {
  const ReactActual = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useFocusEffect: (cb: () => void) => ReactActual.useEffect(cb, [cb]),
  };
});
jest.mock('../src/services/appointmentService', () => ({
  appointmentService: { list: jest.fn(), cancel: jest.fn() },
}));

const list = appointmentService.list as jest.Mock;
const cancel = appointmentService.cancel as jest.Mock;

function appt(id: string, phase: AppointmentPhase, overrides: Partial<Appointment> = {}): Appointment {
  return {
    id,
    doctorId: 'dr1',
    doctor: { id: 'dr1', name: `dr. ${id}`, specialization: 'Dermatologi' },
    startsAt: '2030-01-01T02:00:00Z',
    endsAt: '2030-01-01T02:30:00Z',
    note: null,
    status: phase === 'cancelled' ? 'cancelled' : 'booked',
    phase,
    serverNow: '2029-12-31T00:00:00Z',
    ...overrides,
  };
}

async function renderScreen() {
  const navigate = jest.fn();
  const props = {
    navigation: { navigate, goBack: jest.fn() },
    route: {},
  } as unknown as React.ComponentProps<typeof MyAppointmentsScreen>;
  const renderer = await render(<MyAppointmentsScreen {...props} />);
  return { renderer, navigate };
}

beforeEach(() => {
  jest.clearAllMocks();
  list.mockResolvedValue([]);
});

describe('MyAppointmentsScreen', () => {
  test('booking dengan scan terlampir menampilkan nama penyakit dan persen', async () => {
    list.mockResolvedValue([
      appt('a1', 'upcoming', {
        detection: {
          id: 'd1',
          diseaseName: 'Herpes Zoster',
          confidence: 0.167,
          imageUrl: 'http://x/uploads/a.jpg',
        },
      }),
    ]);
    const { renderer } = await renderScreen();
    const text = screenText(renderer);
    expect(text).toContain('Herpes Zoster');
    expect(text).toContain('16.7%');
  });

  test('tiap fase menampilkan chip dan aksi yang benar', async () => {
    list.mockResolvedValue([
      appt('upcoming', 'upcoming'),
      appt('active', 'active', { serverNow: '2030-01-01T02:05:00Z' }),
      appt('finished', 'finished', { serverNow: '2030-01-01T03:00:00Z' }),
      appt('cancelled', 'cancelled'),
    ]);
    const { renderer } = await renderScreen();
    const text = screenText(renderer);
    ['Akan datang', 'Sedang berlangsung', 'Selesai', 'Dibatalkan'].forEach((chip) =>
      expect(text).toContain(chip),
    );
    expect(text.match(/Masuk Chat/g)).toHaveLength(1);
    expect(text.match(/Batalkan/g)).toHaveLength(1);
    expect(text.match(/Lihat Riwayat/g)).toHaveLength(1);
  });

  test('Masuk Chat membuka ChatRoom dengan appointmentId', async () => {
    list.mockResolvedValue([appt('a1', 'active', { serverNow: '2030-01-01T02:05:00Z' })]);
    const { renderer, navigate } = await renderScreen();
    await press(renderer, 'Masuk Chat');
    expect(navigate).toHaveBeenCalledWith('ChatRoom', {
      doctorId: 'dr1',
      doctorName: 'dr. a1',
      appointmentId: 'a1',
    });
  });

  test('Batalkan meminta konfirmasi, membatalkan, lalu memuat ulang', async () => {
    list.mockResolvedValue([appt('a1', 'upcoming')]);
    cancel.mockResolvedValue(undefined);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    const { renderer } = await renderScreen();
    await press(renderer, 'Batalkan');
    expect(alert).toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledWith('a1');
    expect(list).toHaveBeenCalledTimes(2);
    alert.mockRestore();
  });

  test('daftar kosong menampilkan pesan dan tombol ke daftar dokter', async () => {
    const { renderer, navigate } = await renderScreen();
    expect(screenText(renderer)).toContain('Belum ada jadwal');
    await press(renderer, 'Lihat Dokter');
    expect(navigate).toHaveBeenCalledWith('ConsultationTab', { screen: 'DoctorList' });
  });

  test('jadi root tab Jadwal: tanpa tombol back', async () => {
    const { renderer } = await renderScreen();
    expect(renderer.root.findAll((n) => n.props.name === 'chevron-back')).toHaveLength(0);
  });

  test('gagal memuat: pesan error tampil', async () => {
    list.mockRejectedValue(new Error('offline'));
    const { renderer } = await renderScreen();
    expect(screenText(renderer)).toContain('Gagal memuat jadwal');
  });

  test('[RF 5] waktu ditampilkan dalam WIB (tanggal berikutnya bila lewat tengah malam WIB)', async () => {
    list.mockResolvedValue([
      appt('a1', 'upcoming', {
        startsAt: '2026-12-10T17:30:00Z',
        endsAt: '2026-12-10T18:00:00Z',
      }),
    ]);
    const { renderer } = await renderScreen();
    const text = screenText(renderer);
    expect(text).toContain('Jum, 11 Des 2026');
    expect(text).toContain('00:30-01:00 WIB');
  });

  test('fase dihitung ulang seiring waktu: Akan datang berubah jadi Sedang berlangsung', async () => {
    jest.useFakeTimers();
    try {
      list.mockResolvedValue([
        appt('a1', 'upcoming', { serverNow: new Date(Date.now()).toISOString(), startsAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(), endsAt: new Date(Date.now() + 35 * 60 * 1000).toISOString() }),
      ]);
      const { renderer } = await renderScreen();
      expect(screenText(renderer)).toContain('Akan datang');
      await ReactTestRenderer.act(async () => {
        jest.advanceTimersByTime(6 * 60 * 1000);
      });
      expect(screenText(renderer)).toContain('Sedang berlangsung');
      expect(screenText(renderer)).toContain('Masuk Chat');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('MyAppointmentsScreen — catatan dokter', () => {
  test('booking selesai dengan catatan menampilkan Lihat catatan', async () => {
    list.mockResolvedValue([
      appt('a1', 'finished', { hasNote: true, serverNow: '2030-01-01T03:00:00Z' }),
      appt('a2', 'finished', { hasNote: false, serverNow: '2030-01-01T03:00:00Z' }),
    ]);
    const { renderer, navigate } = await renderScreen();
    expect(screenText(renderer).split('Lihat catatan')).toHaveLength(2);
    await press(renderer, 'Lihat catatan');
    expect(navigate).toHaveBeenCalledWith('AppointmentDetail', { appointmentId: 'a1' });
  });
});
