/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { DoctorScheduleScreen } from '../src/screens/doctor/DoctorScheduleScreen';
import { doctorPortalService } from '../src/services/doctorPortalService';
import type { AppointmentPhase, DoctorAppointment } from '../src/types/user';
import { nextSevenDays, wibDateKey } from '../src/utils/wib';
import { press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('@react-navigation/native', () => {
  const ReactActual = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useFocusEffect: (cb: () => void) => ReactActual.useEffect(cb, [cb]),
  };
});
jest.mock('../src/services/doctorPortalService', () => ({
  doctorPortalService: { listAppointments: jest.fn() },
}));

const listAppointments = doctorPortalService.listAppointments as jest.Mock;

function appt(
  id: string,
  phase: AppointmentPhase,
  startsAt: string,
  overrides: Partial<DoctorAppointment> = {},
): DoctorAppointment {
  return {
    id,
    startsAt,
    endsAt: new Date(Date.parse(startsAt) + 30 * 60 * 1000).toISOString(),
    phase,
    status: phase === 'cancelled' ? 'cancelled' : 'booked',
    note: null,
    serverNow: '2030-01-01T02:05:00Z',
    patient: { id: `p-${id}`, name: `Pasien ${id}` },
    roomId: null,
    detection: null,
    ...overrides,
  };
}

const DATA = [
  appt('a1', 'active', '2030-01-01T02:00:00Z', {
    note: 'gatal di lengan',
    detection: {
      id: 'd1',
      diseaseName: 'Herpes Zoster',
      confidence: 0.167,
      imageUrl: 'http://x/a.jpg',
    },
  }),
  appt('a2', 'upcoming', '2030-01-01T03:00:00Z'),
  appt('a3', 'cancelled', '2030-01-01T04:00:00Z'),
];

async function renderScreen() {
  const navigate = jest.fn();
  const props = {
    navigation: { navigate },
    route: {},
  } as unknown as React.ComponentProps<typeof DoctorScheduleScreen>;
  const renderer = await render(<DoctorScheduleScreen {...props} />);
  return { renderer, navigate };
}

beforeEach(() => {
  jest.clearAllMocks();
  listAppointments.mockResolvedValue(DATA);
});

describe('DoctorScheduleScreen', () => {
  test('tombol Jam praktik membuka pengaturan jam praktik', async () => {
    const { renderer, navigate } = await renderScreen();
    expect(screenText(renderer)).toContain('Jam praktik');
    await press(renderer, 'Jam praktik');
    expect(navigate).toHaveBeenCalledWith('DoctorPracticeSchedule');
  });

  test('memuat jadwal hari ini dan menampilkan pasien, jam, catatan, fase', async () => {
    const { renderer } = await renderScreen();
    expect(listAppointments).toHaveBeenCalledWith(wibDateKey(new Date()));
    const text = screenText(renderer);
    expect(text).toContain('Pasien a1');
    expect(text).toContain('09:00-09:30 WIB');
    expect(text).toContain('gatal di lengan');
    expect(text).toContain('Sedang berlangsung');
    expect(text).toContain('Akan datang');
    expect(text).toContain('Dibatalkan');
    expect(text).toContain('Herpes Zoster');
  });

  test('Masuk Chat hanya di sesi aktif dan membuka chat booking itu', async () => {
    const { renderer, navigate } = await renderScreen();
    expect(screenText(renderer).split('Masuk Chat').length - 1).toBe(1);
    await press(renderer, 'Masuk Chat');
    expect(navigate).toHaveBeenCalledWith('DoctorChatRoom', {
      appointmentId: 'a1',
      patientName: 'Pasien a1',
    });
  });

  test('tap scan terlampir membuka detail scan', async () => {
    const { renderer, navigate } = await renderScreen();
    const node = renderer.root.find(
      n =>
        n.props.testID === 'scan-a1' && typeof n.props.onPress === 'function',
    );
    await ReactTestRenderer.act(async () => {
      node.props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith('DoctorScanDetail', {
      appointmentId: 'a1',
    });
  });

  test('ganti hari memuat jadwal hari itu', async () => {
    const day = nextSevenDays(new Date())[2];
    const { renderer } = await renderScreen();
    await press(renderer, `${day.weekday}${day.day}`);
    expect(listAppointments).toHaveBeenLastCalledWith(day.key);
  });

  test('jadwal kosong menampilkan pesan', async () => {
    listAppointments.mockResolvedValue([]);
    const { renderer } = await renderScreen();
    expect(screenText(renderer)).toContain('Belum ada jadwal');
  });
});

test('menekan kartu booking membuka detail booking', async () => {
  const { renderer, navigate } = await renderScreen();
  const card = renderer.root.find(
    n => n.props.testID === 'appt-a2' && typeof n.props.onPress === 'function',
  );
  await ReactTestRenderer.act(async () => {
    card.props.onPress();
  });
  expect(navigate).toHaveBeenCalledWith('DoctorAppointmentDetail', {
    appointmentId: 'a2',
  });
});
