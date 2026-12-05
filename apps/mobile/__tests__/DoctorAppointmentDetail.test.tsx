/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AxiosError } from 'axios';
import { DoctorAppointmentDetailScreen } from '../src/screens/doctor/DoctorAppointmentDetailScreen';
import { doctorPortalService } from '../src/services/doctorPortalService';
import type { AppointmentPhase, DoctorAppointment } from '../src/types/user';
import { changeText, press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/doctorPortalService', () => ({
  doctorPortalService: {
    getAppointment: jest.fn(),
    getNote: jest.fn(),
    saveNote: jest.fn(),
    publishNote: jest.fn(),
    getHistory: jest.fn(),
  },
}));

const svc = doctorPortalService as unknown as Record<string, jest.Mock>;

function appt(id: string, phase: AppointmentPhase, overrides: Partial<DoctorAppointment> = {}): DoctorAppointment {
  return {
    id,
    startsAt: '2030-01-01T02:00:00Z',
    endsAt: '2030-01-01T02:30:00Z',
    phase,
    status: phase === 'cancelled' ? 'cancelled' : 'booked',
    note: 'gatal di lengan',
    serverNow: phase === 'upcoming' ? '2030-01-01T01:00:00Z' : '2030-01-01T02:05:00Z',
    patient: { id: 'p1', name: 'Budi' },
    roomId: null,
    detection: null,
    noteStatus: 'none',
    ...overrides,
  };
}

const notFound = () =>
  new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 404,
    data: { detail: 'Catatan belum ada' },
  } as never);

const noteOut = (status: 'draft' | 'published', extra = {}) => ({
  subjective: 'gatal',
  objective: null,
  assessment: null,
  plan: null,
  advice: null,
  status,
  publishedAt: status === 'published' ? '2030-01-01T02:10:00Z' : null,
  updatedAt: '2030-01-01T02:10:00Z',
  editableUntil: '2030-01-08T02:30:00Z',
  ...extra,
});

async function renderScreen() {
  const navigate = jest.fn();
  const push = jest.fn();
  const props = {
    navigation: { navigate, push, goBack: jest.fn() },
    route: { params: { appointmentId: 'a1' } },
  } as unknown as React.ComponentProps<typeof DoctorAppointmentDetailScreen>;
  const renderer = await render(<DoctorAppointmentDetailScreen {...props} />);
  return { renderer, navigate, push };
}

beforeEach(() => {
  jest.clearAllMocks();
  svc.getAppointment.mockResolvedValue(appt('a1', 'active'));
  svc.getNote.mockRejectedValue(notFound());
  svc.getHistory.mockResolvedValue([]);
  svc.saveNote.mockImplementation(async (_id, body) => noteOut('draft', body));
  svc.publishNote.mockResolvedValue(noteOut('published'));
});

test('belum ada catatan: editor kosong dengan status draf', async () => {
  const { renderer } = await renderScreen();
  const text = screenText(renderer);
  expect(text).toContain('Budi');
  expect(text).toContain('Draf — belum terlihat pasien');
  for (const label of ['Keluhan (S)', 'Temuan (O)', 'Penilaian (A)', 'Rencana (P)', 'Saran pengobatan']) {
    expect(text).toContain(label);
  }
});

test('Simpan draf memanggil saveNote tanpa publishNote', async () => {
  const { renderer } = await renderScreen();
  await changeText(renderer, 'note-subjective', 'gatal');
  await press(renderer, 'Simpan draf');
  expect(svc.saveNote).toHaveBeenCalledWith('a1', expect.objectContaining({ subjective: 'gatal' }));
  expect(svc.publishNote).not.toHaveBeenCalled();
  expect(screenText(renderer)).toContain('Draf — belum terlihat pasien');
});

test('Kirim ke pasien menyimpan lalu mengirim', async () => {
  const { renderer } = await renderScreen();
  await changeText(renderer, 'note-subjective', 'gatal');
  await press(renderer, 'Kirim ke pasien');
  expect(svc.saveNote).toHaveBeenCalled();
  expect(svc.publishNote).toHaveBeenCalledWith('a1');
  const text = screenText(renderer);
  expect(text).toContain('Terkirim ke pasien');
  expect(text).toContain('Simpan perubahan');
  expect(text).not.toContain('Kirim ke pasien');
});

test('error server ditampilkan', async () => {
  svc.saveNote.mockRejectedValue(
    new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 400,
      data: { detail: 'Batas edit catatan 7 hari setelah sesi' },
    } as never),
  );
  const { renderer } = await renderScreen();
  await changeText(renderer, 'note-subjective', 'gatal');
  await press(renderer, 'Simpan draf');
  expect(screenText(renderer)).toContain('Batas edit catatan 7 hari setelah sesi');
});

test('sebelum sesi: editor terkunci dengan pesan', async () => {
  svc.getAppointment.mockResolvedValue(appt('a1', 'upcoming'));
  const { renderer } = await renderScreen();
  expect(screenText(renderer)).toContain('Catatan bisa ditulis sejak sesi dimulai');
  const input = renderer.root.find((n) => n.props.testID === 'note-subjective' && n.props.onChangeText);
  expect(input.props.editable).toBe(false);
});

test('catatan terkirim dimuat dengan status terkirim', async () => {
  svc.getNote.mockResolvedValue(noteOut('published', { advice: 'Salep X' }));
  const { renderer } = await renderScreen();
  expect(screenText(renderer)).toContain('Terkirim ke pasien');
  const advice = renderer.root.find((n) => n.props.testID === 'note-advice' && n.props.onChangeText);
  expect(advice.props.value).toBe('Salep X');
});

test('riwayat dengan pasien ini tampil dan bisa dibuka', async () => {
  svc.getHistory.mockResolvedValue([
    appt('a0', 'finished', { startsAt: '2029-12-01T02:00:00Z', endsAt: '2029-12-01T02:30:00Z', noteStatus: 'published' }),
    appt('a9', 'upcoming', { startsAt: '2030-02-01T02:00:00Z', endsAt: '2030-02-01T02:30:00Z' }),
  ]);
  const { renderer, push } = await renderScreen();
  const text = screenText(renderer);
  expect(text).toContain('Riwayat dengan pasien ini');
  expect(text).toContain('Catatan terkirim');
  const item = renderer.root.find(
    (n) => n.props.testID === 'history-a0' && typeof n.props.onPress === 'function',
  );
  await ReactTestRenderer.act(async () => {
    item.props.onPress();
  });
  expect(push).toHaveBeenCalledWith('DoctorAppointmentDetail', { appointmentId: 'a0' });
});
