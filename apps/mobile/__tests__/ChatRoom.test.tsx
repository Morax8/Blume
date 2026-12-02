/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { ChatRoomScreen } from '../src/screens/consultation/ChatRoomScreen';
import { appointmentService } from '../src/services/appointmentService';
import { chatService } from '../src/services/chatService';
import { socketService } from '../src/services/socketService';
import { useAuthStore } from '../src/store/useAuthStore';
import type { Appointment, AppointmentPhase, ChatMessage } from '../src/types/user';
import { render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/chatService', () => ({
  chatService: { getOrCreateRoom: jest.fn(), getMessages: jest.fn() },
}));
jest.mock('../src/services/appointmentService', () => ({
  appointmentService: { get: jest.fn() },
}));
jest.mock('../src/services/socketService', () => ({
  socketService: {
    connect: jest.fn(),
    disconnect: jest.fn(),
    joinRoom: jest.fn(),
    leaveRoom: jest.fn(),
    sendMessage: jest.fn(),
    onMessage: jest.fn(),
    offMessage: jest.fn(),
    onConnectError: jest.fn(),
    offConnectError: jest.fn(),
    onConnect: jest.fn(),
    offConnect: jest.fn(),
  },
}));

const getOrCreateRoom = chatService.getOrCreateRoom as jest.Mock;
const getMessages = chatService.getMessages as jest.Mock;
const getAppointment = appointmentService.get as jest.Mock;
const sendMessage = socketService.sendMessage as jest.Mock;
const onMessage = socketService.onMessage as jest.Mock;
const onConnectError = socketService.onConnectError as jest.Mock;
const onConnect = socketService.onConnect as jest.Mock;

const history: ChatMessage = {
  id: 'm1',
  roomId: 'room1',
  senderId: 'u1',
  content: 'pesan lama',
  createdAt: '2029-12-31T02:00:00Z',
  isMine: true,
};

function appt(phase: AppointmentPhase): Appointment {
  const serverNow = { upcoming: '2029-12-31T00:00:00Z', active: '2030-01-01T02:05:00Z', finished: '2030-01-01T03:00:00Z', cancelled: '2029-12-31T00:00:00Z' }[phase];
  return {
    id: 'a1',
    doctorId: 'dr1',
    doctor: { id: 'dr1', name: 'dr. Sarah', specialization: 'Dermatologi' },
    startsAt: '2030-01-01T02:00:00Z',
    endsAt: '2030-01-01T02:30:00Z',
    status: phase === 'cancelled' ? 'cancelled' : 'booked',
    phase,
    serverNow,
  };
}

async function renderChat(phase: AppointmentPhase) {
  getAppointment.mockResolvedValue(appt(phase));
  const props = {
    navigation: { goBack: jest.fn() },
    route: { params: { doctorId: 'dr1', doctorName: 'dr. Sarah', appointmentId: 'a1' } },
  } as unknown as React.ComponentProps<typeof ChatRoomScreen>;
  return render(<ChatRoomScreen {...props} />);
}

function byTestId(renderer: ReactTestRenderer.ReactTestRenderer, id: string) {
  const nodes = renderer.root.findAll((n) => n.props.testID === id);
  return nodes[nodes.length - 1];
}

async function typeAndSend(renderer: ReactTestRenderer.ReactTestRenderer, text: string) {
  await ReactTestRenderer.act(async () => {
    byTestId(renderer, 'chat-input').props.onChangeText(text);
  });
  await ReactTestRenderer.act(async () => {
    const sends = renderer.root.findAll(
      (n) => n.props.testID === 'chat-send' && typeof n.props.onPress === 'function',
    );
    await sends[sends.length - 1].props.onPress();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ user: { id: 'u1', name: 'Alex', email: 'a@b.c' } } as never);
  getOrCreateRoom.mockResolvedValue({ id: 'room1', userId: 'u1', doctorId: 'dr1', createdAt: '' });
  getMessages.mockResolvedValue([history]);
  sendMessage.mockResolvedValue({ ok: true });
});

describe('ChatRoomScreen — jendela sesi', () => {
  test.each([
    ['upcoming', 'Sesi dibuka pukul 09:00 WIB'],
    ['finished', 'Sesi selesai'],
    ['cancelled', 'Booking dibatalkan'],
  ] as Array<[AppointmentPhase, string]>)(
    'fase %s: input terkunci, banner tampil, riwayat tetap terbaca',
    async (phase, banner) => {
      const renderer = await renderChat(phase);
      const text = screenText(renderer);
      expect(text).toContain(banner);
      expect(text).toContain('pesan lama');
      expect(byTestId(renderer, 'chat-input').props.editable).toBe(false);
    },
  );

  test('fase active: kirim sukses memanggil sendMessage dan mengosongkan input', async () => {
    const renderer = await renderChat('active');
    expect(byTestId(renderer, 'chat-input').props.editable).toBe(true);
    await typeAndSend(renderer, 'halo dok');
    expect(sendMessage).toHaveBeenCalledWith({ roomId: 'room1', content: 'halo dok' });
    expect(byTestId(renderer, 'chat-input').props.value).toBe('');
  });

  test('[RF 4] ack ditolak: teks tetap di input, pesan error tampil, fase dimuat ulang', async () => {
    sendMessage.mockResolvedValue({ ok: false, error: 'sesi_belum_dibuka_atau_selesai' });
    const renderer = await renderChat('active');
    await typeAndSend(renderer, 'halo dok');
    expect(byTestId(renderer, 'chat-input').props.value).toBe('halo dok');
    expect(screenText(renderer)).toContain('tidak terkirim');
    expect(getAppointment).toHaveBeenCalledTimes(2);
  });

  test('offline: teks tetap di input dan pesan koneksi tampil', async () => {
    sendMessage.mockResolvedValue({ ok: false, error: 'offline' });
    const renderer = await renderChat('active');
    await typeAndSend(renderer, 'halo');
    expect(byTestId(renderer, 'chat-input').props.value).toBe('halo');
    expect(screenText(renderer)).toContain('Koneksi terputus, coba lagi.');
  });
});

describe('ChatRoomScreen — koneksi', () => {
  test('pesan masuk dengan id sama tidak muncul dua kali', async () => {
    const renderer = await renderChat('active');
    const handler = onMessage.mock.calls[0][0] as (m: ChatMessage) => void;
    const incoming: ChatMessage = { ...history, id: 'm2', senderId: 'dr1', content: 'balasan dokter' };
    await ReactTestRenderer.act(async () => {
      handler(incoming);
      handler(incoming);
    });
    expect(screenText(renderer).match(/balasan dokter/g)).toHaveLength(1);
  });

  test('connect_error: strip tampil dan chat tidak hilang', async () => {
    const renderer = await renderChat('active');
    const handler = onConnectError.mock.calls[0][0] as () => void;
    await ReactTestRenderer.act(async () => {
      handler();
    });
    const text = screenText(renderer);
    expect(text).toContain('Menyambung ulang');
    expect(text).toContain('pesan lama');
  });

  test('socket tersambung ulang: riwayat dimuat ulang', async () => {
    await renderChat('active');
    const handler = onConnect.mock.calls[0][0] as () => void;
    await ReactTestRenderer.act(async () => {
      handler();
    });
    expect(getMessages).toHaveBeenCalledTimes(2);
  });
});
