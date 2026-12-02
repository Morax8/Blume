/**
 * @format
 */

import React from 'react';
import { DoctorChatListScreen } from '../src/screens/doctor/DoctorChatListScreen';
import { doctorPortalService } from '../src/services/doctorPortalService';
import { press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('@react-navigation/native', () => {
  const ReactActual = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useFocusEffect: (cb: () => void) => ReactActual.useEffect(cb, [cb]),
  };
});
jest.mock('../src/services/doctorPortalService', () => ({
  doctorPortalService: { listRooms: jest.fn() },
}));

const listRooms = doctorPortalService.listRooms as jest.Mock;

async function renderList() {
  const navigate = jest.fn();
  const props = { navigation: { navigate }, route: {} } as unknown as React.ComponentProps<
    typeof DoctorChatListScreen
  >;
  const renderer = await render(<DoctorChatListScreen {...props} />);
  return { renderer, navigate };
}

beforeEach(() => {
  jest.clearAllMocks();
});

test('menampilkan pasien, pesan terakhir, dan fase', async () => {
  listRooms.mockResolvedValue([
    {
      roomId: 'r1',
      patient: { id: 'p1', name: 'Budi' },
      lastMessage: 'ok dok makasih',
      lastMessageAt: '2030-01-01T02:10:00Z',
      appointmentId: 'a1',
      phase: 'active',
    },
  ]);
  const { renderer } = await renderList();
  const text = screenText(renderer);
  expect(text).toContain('Budi');
  expect(text).toContain('ok dok makasih');
  expect(text).toContain('Sedang berlangsung');
});

test('tap percakapan membuka chat dengan booking acuan', async () => {
  listRooms.mockResolvedValue([
    { roomId: 'r1', patient: { id: 'p1', name: 'Budi' }, appointmentId: 'a1', phase: 'upcoming' },
  ]);
  const { renderer, navigate } = await renderList();
  await press(renderer, 'Budi');
  expect(navigate).toHaveBeenCalledWith('DoctorChatRoom', { appointmentId: 'a1', patientName: 'Budi' });
});

test('percakapan tanpa booking acuan tidak bisa dibuka', async () => {
  listRooms.mockResolvedValue([
    { roomId: 'r2', patient: { id: 'p2', name: 'Sari' }, appointmentId: null, phase: null },
  ]);
  const { renderer, navigate } = await renderList();
  const nodes = renderer.root.findAll(
    (n) => n.props.testID === 'room-r2' && typeof n.props.onPress === 'function',
  );
  expect(nodes.length === 0 || nodes[nodes.length - 1].props.disabled === true).toBe(true);
  expect(navigate).not.toHaveBeenCalled();
});

test('kosong menampilkan pesan', async () => {
  listRooms.mockResolvedValue([]);
  const { renderer } = await renderList();
  expect(screenText(renderer)).toContain('Belum ada percakapan');
});
