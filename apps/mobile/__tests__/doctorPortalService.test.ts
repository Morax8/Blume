/**
 * @format
 */

import api from '../src/services/api';
import { doctorPortalService } from '../src/services/doctorPortalService';
import { isDoctor } from '../src/types/user';

jest.mock('../src/services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), put: jest.fn() },
}));

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;
const patch = api.patch as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  get.mockResolvedValue({ data: [] });
  post.mockResolvedValue({ data: { id: 'room1' } });
  patch.mockResolvedValue({ data: { id: 'dr1', isOnline: false } });
});

test('listAppointments tanpa tanggal tidak mengirim params date', async () => {
  await doctorPortalService.listAppointments();
  expect(get).toHaveBeenCalledWith('/doctor/appointments', { params: {} });
});

test('listAppointments dengan tanggal mengirim params date', async () => {
  await doctorPortalService.listAppointments('2026-12-11');
  expect(get).toHaveBeenCalledWith('/doctor/appointments', { params: { date: '2026-12-11' } });
});

test('getAppointment dan getDetection memakai id booking', async () => {
  await doctorPortalService.getAppointment('a1');
  await doctorPortalService.getDetection('a1');
  expect(get).toHaveBeenCalledWith('/doctor/appointments/a1');
  expect(get).toHaveBeenCalledWith('/doctor/appointments/a1/detection');
});

test('openRoom POST ke room booking dan mengembalikan room', async () => {
  const room = await doctorPortalService.openRoom('a1');
  expect(post).toHaveBeenCalledWith('/doctor/appointments/a1/room');
  expect(room).toEqual({ id: 'room1' });
});

test('listRooms GET /doctor/rooms', async () => {
  await doctorPortalService.listRooms();
  expect(get).toHaveBeenCalledWith('/doctor/rooms');
});

test('setOnline PATCH /doctor/me {isOnline}', async () => {
  await doctorPortalService.setOnline(false);
  expect(patch).toHaveBeenCalledWith('/doctor/me', { isOnline: false });
});

test('isDoctor hanya true untuk role doctor', () => {
  expect(isDoctor({ id: '1', name: 'a', email: 'a', role: 'doctor' })).toBe(true);
  expect(isDoctor({ id: '1', name: 'a', email: 'a' })).toBe(false);
  expect(isDoctor(null)).toBe(false);
});

test('updateMe PATCH /doctor/me hanya field yang dikirim', async () => {
  await doctorPortalService.updateMe({ bio: 'x' });
  expect(patch).toHaveBeenCalledWith('/doctor/me', { bio: 'x' });
});

test('uploadAvatar POST multipart ke /doctor/me/avatar', async () => {
  await doctorPortalService.uploadAvatar('file:///a.jpg');
  expect(post).toHaveBeenCalledWith('/doctor/me/avatar', expect.anything(), {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
});

test('getSchedule GET dan saveSchedule PUT /doctor/schedule', async () => {
  const put = (api as unknown as { put: jest.Mock }).put;
  put.mockResolvedValue({ data: { weekly: [], closures: [] } });
  await doctorPortalService.getSchedule();
  expect(get).toHaveBeenCalledWith('/doctor/schedule');
  await doctorPortalService.saveSchedule({ weekly: [], closures: ['2026-12-14'] });
  expect(put).toHaveBeenCalledWith('/doctor/schedule', { weekly: [], closures: ['2026-12-14'] });
});
