/**
 * @format
 */

import React from 'react';
import { DoctorChatListScreen } from '../src/screens/doctor/DoctorChatListScreen';
import { doctorPortalService } from '../src/services/doctorPortalService';
import {
  changeText,
  press,
  render,
  screenText,
} from '../test-utils/rendererUtils';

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
  const props = {
    navigation: { navigate },
    route: {},
  } as unknown as React.ComponentProps<typeof DoctorChatListScreen>;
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
  // Sesi aktif ditandai lewat judul grup + titik status, bukan chip per baris.
  expect(text).toContain('Sesi berlangsung');
});

test('tap percakapan membuka chat dengan booking acuan', async () => {
  listRooms.mockResolvedValue([
    {
      roomId: 'r1',
      patient: { id: 'p1', name: 'Budi' },
      appointmentId: 'a1',
      phase: 'upcoming',
    },
  ]);
  const { renderer, navigate } = await renderList();
  await press(renderer, 'Budi');
  expect(navigate).toHaveBeenCalledWith('DoctorChatRoom', {
    appointmentId: 'a1',
    patientName: 'Budi',
  });
});

test('percakapan tanpa booking acuan tidak bisa dibuka', async () => {
  listRooms.mockResolvedValue([
    {
      roomId: 'r2',
      patient: { id: 'p2', name: 'Sari' },
      appointmentId: null,
      phase: null,
    },
  ]);
  const { renderer, navigate } = await renderList();
  const nodes = renderer.root.findAll(
    n => n.props.testID === 'room-r2' && typeof n.props.onPress === 'function',
  );
  expect(
    nodes.length === 0 || nodes[nodes.length - 1].props.disabled === true,
  ).toBe(true);
  expect(navigate).not.toHaveBeenCalled();
});

test('kosong menampilkan pesan', async () => {
  listRooms.mockResolvedValue([]);
  const { renderer } = await renderList();
  expect(screenText(renderer)).toContain('Belum ada percakapan');
});

const ROOMS = [
  {
    roomId: 'r1',
    patient: { id: 'p1', name: 'Budi Santoso' },
    lastMessage: 'ok dok makasih',
    lastMessageAt: '2030-01-01T02:10:00Z',
    appointmentId: 'a1',
    phase: 'finished',
  },
  {
    roomId: 'r3',
    patient: { id: 'p3', name: 'Citra Ayu' },
    lastMessage: 'dok, sudah saya oles',
    lastMessageAt: '2030-01-01T03:10:00Z',
    appointmentId: 'a3',
    phase: 'active',
  },
];

test('sesi berlangsung dikelompokkan di atas, lengkap dengan inisial', async () => {
  listRooms.mockResolvedValue(ROOMS);
  const { renderer } = await renderList();
  const text = screenText(renderer);
  expect(text).toContain('Sesi berlangsung');
  expect(text).toContain('Percakapan lain');
  expect(text.indexOf('Citra Ayu')).toBeLessThan(text.indexOf('Budi Santoso'));
  expect(text).toContain('CA');
  expect(text).toContain('BS');
});

test('kolom cari menyaring pasien berdasarkan nama', async () => {
  listRooms.mockResolvedValue(ROOMS);
  const { renderer } = await renderList();
  await changeText(renderer, 'chat-search', 'citra');
  const text = screenText(renderer);
  expect(text).toContain('Citra Ayu');
  expect(text).not.toContain('Budi Santoso');
  await changeText(renderer, 'chat-search', 'zzz');
  expect(screenText(renderer)).toContain('Tidak ada pasien bernama "zzz"');
});

test('percakapan tanpa pesan diurutkan paling bawah', async () => {
  listRooms.mockResolvedValue([
    {
      roomId: 'r9',
      patient: { id: 'p9', name: 'Kosong' },
      lastMessage: null,
      lastMessageAt: null,
      appointmentId: 'a9',
      phase: 'upcoming',
    },
    ...ROOMS.map(r => ({ ...r, phase: 'finished' })),
  ]);
  const { renderer } = await renderList();
  const text = screenText(renderer);
  expect(text.indexOf('Kosong')).toBeGreaterThan(text.indexOf('Budi Santoso'));
  expect(text.indexOf('Budi Santoso')).toBeGreaterThan(
    text.indexOf('Citra Ayu'),
  );
});

describe('arsip otomatis', () => {
  const daysAgo = (d: number): string =>
    new Date(Date.now() - d * 86400000).toISOString();
  const room = (
    id: string,
    name: string,
    phase: string | null,
    lastMessageAt: string | null,
  ) => ({
    roomId: id,
    patient: { id: `p-${id}`, name },
    lastMessage: lastMessageAt ? `pesan ${name}` : null,
    lastMessageAt,
    appointmentId: `a-${id}`,
    phase,
  });

  test('sepi lebih dari 7 hari masuk Arsip yang tertutup, bisa dibuka', async () => {
    listRooms.mockResolvedValue([
      room('r1', 'Baru', 'finished', daysAgo(2)),
      room('r2', 'Lawas', 'finished', daysAgo(9)),
    ]);
    const { renderer } = await renderList();
    let text = screenText(renderer);
    expect(text).toContain('Baru');
    expect(text).not.toContain('Lawas');
    expect(text).toContain('Arsip');
    await press(renderer, 'Arsip');
    text = screenText(renderer);
    expect(text).toContain('Lawas');
    expect(text.indexOf('Lawas')).toBeGreaterThan(text.indexOf('Baru'));
  });

  test('ruang tanpa pesan diarsipkan, kecuali sesi belum mulai atau berlangsung', async () => {
    listRooms.mockResolvedValue([
      room('r1', 'KosongSelesai', 'finished', null),
      room('r2', 'KosongAkan', 'upcoming', null),
      room('r3', 'LawasAktif', 'active', daysAgo(30)),
    ]);
    const { renderer } = await renderList();
    const text = screenText(renderer);
    expect(text).not.toContain('KosongSelesai');
    expect(text).toContain('KosongAkan');
    expect(text).toContain('LawasAktif');
  });

  test('tanpa arsip, baris Arsip tidak tampil', async () => {
    listRooms.mockResolvedValue([room('r1', 'Baru', 'finished', daysAgo(1))]);
    const { renderer } = await renderList();
    expect(screenText(renderer)).not.toContain('Arsip');
  });

  test('pencarian ikut menampilkan hasil dari arsip', async () => {
    listRooms.mockResolvedValue([
      room('r1', 'Baru', 'finished', daysAgo(1)),
      room('r2', 'Lawas', 'finished', daysAgo(20)),
    ]);
    const { renderer } = await renderList();
    await changeText(renderer, 'chat-search', 'lawas');
    expect(screenText(renderer)).toContain('Lawas');
  });
});
