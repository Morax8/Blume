/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AxiosError } from 'axios';
import { DoctorPracticeScheduleScreen } from '../src/screens/doctor/DoctorPracticeScheduleScreen';
import { doctorPortalService } from '../src/services/doctorPortalService';
import { nextDays } from '../src/utils/wib';
import { isDisabled, press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/doctorPortalService', () => ({
  doctorPortalService: { getSchedule: jest.fn(), saveSchedule: jest.fn() },
}));

const getSchedule = doctorPortalService.getSchedule as jest.Mock;
const saveSchedule = doctorPortalService.saveSchedule as jest.Mock;

const DEFAULT = {
  weekly: Array.from({ length: 7 }, (_, weekday) => ({ weekday, start: '09:00', end: '17:00' })),
  closures: [],
  isDefault: true,
};

async function renderScreen() {
  const props = { navigation: { goBack: jest.fn() }, route: {} } as unknown as React.ComponentProps<
    typeof DoctorPracticeScheduleScreen
  >;
  return render(<DoctorPracticeScheduleScreen {...props} />);
}

async function pressId(renderer: ReactTestRenderer.ReactTestRenderer, testID: string, times = 1) {
  for (let i = 0; i < times; i += 1) {
    const node = renderer.root.find(
      (n) => n.props.testID === testID && typeof n.props.onPress === 'function',
    );
    await ReactTestRenderer.act(async () => {
      node.props.onPress();
    });
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  getSchedule.mockResolvedValue(DEFAULT);
  saveSchedule.mockImplementation(async (s) => ({ ...s, isDefault: false }));
});

test('jadwal default: tujuh hari aktif 09:00–17:00', async () => {
  const renderer = await renderScreen();
  const switches = renderer.root.findAll(
    (n) => /^day-switch-\d$/.test(n.props.testID ?? '') && n.props.onValueChange,
  );
  expect(switches).toHaveLength(7);
  expect(switches.every((s) => s.props.value === true)).toBe(true);
  expect(screenText(renderer)).toContain('09:00–17:00');
  expect(screenText(renderer)).toContain('Booking yang sudah ada tidak berubah.');
});

test('Minggu dinonaktifkan lalu Simpan: weekly tanpa weekday 6', async () => {
  const renderer = await renderScreen();
  const sunday = renderer.root.find((n) => n.props.testID === 'day-switch-6' && n.props.onValueChange);
  await ReactTestRenderer.act(async () => {
    sunday.props.onValueChange(false);
  });
  await press(renderer, 'Simpan');
  const sent = saveSchedule.mock.calls[0][0];
  expect(sent.weekly.map((w: { weekday: number }) => w.weekday)).toEqual([0, 1, 2, 3, 4, 5]);
  expect(screenText(renderer)).toContain('Jam praktik disimpan');
});

test('jam berubah per 30 menit', async () => {
  const renderer = await renderScreen();
  await pressId(renderer, 'start-plus-0');
  await pressId(renderer, 'end-minus-0', 2);
  await press(renderer, 'Simpan');
  expect(saveSchedule.mock.calls[0][0].weekly[0]).toEqual({ weekday: 0, start: '09:30', end: '16:00' });
});

test('jam selesai <= jam mulai: pesan tampil dan Simpan nonaktif', async () => {
  const renderer = await renderScreen();
  await pressId(renderer, 'end-minus-0', 16);
  expect(screenText(renderer)).toContain('Jam selesai harus setelah jam mulai');
  expect(isDisabled(renderer, 'Simpan')).toBe(true);
});

test('tanggal tutup dipilih dan ikut tersimpan', async () => {
  const renderer = await renderScreen();
  const target = nextDays(new Date(), 31)[3].key;
  await pressId(renderer, `closure-${target}`);
  await press(renderer, 'Simpan');
  expect(saveSchedule.mock.calls[0][0].closures).toEqual([target]);
});

test('tombol 24 Jam mengatur jadwal menjadi 00:00–24:00 dan bisa dimatikan kembali', async () => {
  const renderer = await renderScreen();
  await pressId(renderer, 'full-day-0');
  await press(renderer, 'Simpan');
  expect(saveSchedule.mock.calls[0][0].weekly[0]).toEqual({
    weekday: 0,
    start: '00:00',
    end: '24:00',
  });
  await pressId(renderer, 'full-day-0');
  await press(renderer, 'Simpan');
  expect(saveSchedule.mock.calls[1][0].weekly[0]).toEqual({
    weekday: 0,
    start: '09:00',
    end: '17:00',
  });
});

test('error server ditampilkan', async () => {
  saveSchedule.mockRejectedValue(
    new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 400,
      data: { detail: 'Jam praktik harus antara 07:00 dan 21:00' },
    } as never),
  );
  const renderer = await renderScreen();
  await press(renderer, 'Simpan');
  expect(screenText(renderer)).toContain('Jam praktik harus antara 07:00 dan 21:00');
});
