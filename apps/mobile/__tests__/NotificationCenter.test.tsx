/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { NotificationCenterScreen } from '../src/screens/common/NotificationCenterScreen';
import { doctorPortalService } from '../src/services/doctorPortalService';
import { notificationService } from '../src/services/notificationService';
import { useAuthStore } from '../src/store/useAuthStore';
import { useNotificationStore } from '../src/store/useNotificationStore';
import { press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/notificationService', () => ({
  notificationService: {
    list: jest.fn(),
    markRead: jest.fn(),
    markAllRead: jest.fn(),
    unreadCount: jest.fn(),
  },
}));
jest.mock('../src/services/doctorPortalService', () => ({
  doctorPortalService: { listRooms: jest.fn() },
}));

const svc = notificationService as unknown as Record<string, jest.Mock>;
const listRooms = doctorPortalService.listRooms as jest.Mock;

const ITEMS = [
  {
    id: 'n1',
    kind: 'note_published',
    title: 'Catatan dokter tersedia',
    body: 'dr. Anindya mengirim catatan konsultasi.',
    targetType: 'appointment',
    targetId: 'a1',
    read: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'n2',
    kind: 'message',
    title: 'Budi',
    body: 'halo dok',
    targetType: 'room',
    targetId: 'room1',
    read: true,
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  },
];

async function renderScreen(role: 'patient' | 'doctor') {
  useAuthStore.setState({
    token: 't',
    isAuthenticated: true,
    user: { id: 'u1', name: 'X', email: 'x@blume.id', role, doctorId: role === 'doctor' ? 'dr1' : undefined },
  });
  const popTo = jest.fn();
  const props = { navigation: { popTo, goBack: jest.fn() }, route: {} } as unknown as React.ComponentProps<
    typeof NotificationCenterScreen
  >;
  const renderer = await render(<NotificationCenterScreen {...props} />);
  return { renderer, popTo };
}

const item = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  r.root.find((n) => n.props.testID === `notif-${id}` && typeof n.props.onPress === 'function');

beforeEach(() => {
  jest.clearAllMocks();
  svc.list.mockResolvedValue(ITEMS);
  svc.markRead.mockResolvedValue({});
  svc.markAllRead.mockResolvedValue({});
  svc.unreadCount.mockResolvedValue(0);
  useNotificationStore.setState({ unread: 1 });
});

test('daftar tampil; item belum dibaca bertanda titik', async () => {
  const { renderer } = await renderScreen('patient');
  const text = screenText(renderer);
  expect(text).toContain('Catatan dokter tersedia');
  expect(text).toContain('halo dok');
  expect(renderer.root.findAll((n) => n.props.testID === 'unread-dot-n1' && typeof n.type === 'string')).toHaveLength(1);
  expect(renderer.root.findAll((n) => n.props.testID === 'unread-dot-n2')).toHaveLength(0);
});

test('pasien: item booking menandai dibaca lalu membuka detail konsultasi', async () => {
  const { renderer, popTo } = await renderScreen('patient');
  await ReactTestRenderer.act(async () => {
    item(renderer, 'n1').props.onPress();
  });
  expect(svc.markRead).toHaveBeenCalledWith('n1');
  expect(popTo).toHaveBeenCalledWith('Main', {
    screen: 'ScheduleTab',
    params: { screen: 'AppointmentDetail', params: { appointmentId: 'a1' } },
  });
});

test('pasien: item pesan membuka Jadwal Saya', async () => {
  const { renderer, popTo } = await renderScreen('patient');
  await ReactTestRenderer.act(async () => {
    item(renderer, 'n2').props.onPress();
  });
  expect(popTo).toHaveBeenCalledWith('Main', { screen: 'ScheduleTab', params: { screen: 'MyAppointments' } });
});

test('dokter: item booking membuka detail booking dokter', async () => {
  const { renderer, popTo } = await renderScreen('doctor');
  await ReactTestRenderer.act(async () => {
    item(renderer, 'n1').props.onPress();
  });
  expect(popTo).toHaveBeenCalledWith('Doctor', {
    screen: 'DoctorScheduleTab',
    params: { screen: 'DoctorAppointmentDetail', params: { appointmentId: 'a1' } },
  });
});

test('dokter: item pesan membuka room lewat booking acuan', async () => {
  listRooms.mockResolvedValue([
    { roomId: 'room1', patient: { id: 'p1', name: 'Budi' }, appointmentId: 'a7', phase: 'active' },
  ]);
  const { renderer, popTo } = await renderScreen('doctor');
  await ReactTestRenderer.act(async () => {
    item(renderer, 'n2').props.onPress();
  });
  expect(popTo).toHaveBeenCalledWith('Doctor', {
    screen: 'DoctorChatTab',
    params: { screen: 'DoctorChatRoom', params: { appointmentId: 'a7', patientName: 'Budi' } },
  });
});

test('Tandai semua dibaca: markAllRead dan badge jadi 0', async () => {
  const { renderer } = await renderScreen('patient');
  await press(renderer, 'Tandai semua dibaca');
  expect(svc.markAllRead).toHaveBeenCalled();
  expect(useNotificationStore.getState().unread).toBe(0);
  expect(renderer.root.findAll((n) => n.props.testID === 'unread-dot-n1')).toHaveLength(0);
});

test('daftar kosong', async () => {
  svc.list.mockResolvedValue([]);
  const { renderer } = await renderScreen('patient');
  expect(screenText(renderer)).toContain('Belum ada notifikasi');
});

// v7: navigate('Doctor') dari NotificationCenter mendorong tab navigator kedua
// ke root stack. popTo kembali ke tab yang sudah ada.
test('membuka target lewat popTo, bukan navigate (tidak menumpuk tab kedua)', async () => {
  const { renderer, popTo } = await renderScreen('doctor');
  const n = renderer.root.findAll(
    (x) => typeof x.props.testID === 'string' && x.props.testID.startsWith('notif-') && typeof x.props.onPress === 'function',
  )[0];
  await ReactTestRenderer.act(async () => {
    await n.props.onPress();
  });
  expect(popTo).toHaveBeenCalled();
});
