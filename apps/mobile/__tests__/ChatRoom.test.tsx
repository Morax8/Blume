/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { KeyboardAvoidingView } from 'react-native';
import { BandScreen } from '../src/components/common/BandScreen';
import { ChatRoomScreen } from '../src/screens/consultation/ChatRoomScreen';
import { appointmentService } from '../src/services/appointmentService';
import { chatService } from '../src/services/chatService';
import { doctorPortalService } from '../src/services/doctorPortalService';
import { socketService } from '../src/services/socketService';
import { useAuthStore } from '../src/store/useAuthStore';
import type {
  Appointment,
  AppointmentPhase,
  ChatMessage,
} from '../src/types/user';
import { formatDayLabel } from '../src/utils/formatters';
import { render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/chatService', () => ({
  chatService: { getOrCreateRoom: jest.fn(), getMessages: jest.fn() },
}));
jest.mock('../src/services/appointmentService', () => ({
  appointmentService: { get: jest.fn() },
}));
jest.mock('../src/services/doctorPortalService', () => ({
  doctorPortalService: { getAppointment: jest.fn(), openRoom: jest.fn() },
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
  const serverNow = {
    upcoming: '2029-12-31T00:00:00Z',
    active: '2030-01-01T02:05:00Z',
    finished: '2030-01-01T03:00:00Z',
    cancelled: '2029-12-31T00:00:00Z',
  }[phase];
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
    route: {
      params: { doctorId: 'dr1', doctorName: 'dr. Sarah', appointmentId: 'a1' },
    },
  } as unknown as React.ComponentProps<typeof ChatRoomScreen>;
  return render(<ChatRoomScreen {...props} />);
}

function byTestId(renderer: ReactTestRenderer.ReactTestRenderer, id: string) {
  const nodes = renderer.root.findAll(n => n.props.testID === id);
  return nodes[nodes.length - 1];
}

async function typeAndSend(
  renderer: ReactTestRenderer.ReactTestRenderer,
  text: string,
) {
  await ReactTestRenderer.act(async () => {
    byTestId(renderer, 'chat-input').props.onChangeText(text);
  });
  await ReactTestRenderer.act(async () => {
    const sends = renderer.root.findAll(
      n =>
        n.props.testID === 'chat-send' && typeof n.props.onPress === 'function',
    );
    await sends[sends.length - 1].props.onPress();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({
    user: { id: 'u1', name: 'Alex', email: 'a@b.c' },
  } as never);
  getOrCreateRoom.mockResolvedValue({
    id: 'room1',
    userId: 'u1',
    doctorId: 'dr1',
    createdAt: '',
  });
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
      // Di luar sesi kolom ketik diganti bar terkunci.
      expect(
        renderer.root.findAll(n => n.props.testID === 'chat-input'),
      ).toHaveLength(0);
      expect(byTestId(renderer, 'chat-locked')).toBeDefined();
    },
  );

  test('header: nama lawan bicara dan status sesi', async () => {
    const renderer = await renderChat('active');
    const text = screenText(renderer);
    expect(text).toContain('dr. Sarah');
    expect(text).toContain('Sesi berlangsung · sampai 09:30 WIB');
  });

  test('pesan dipisah per hari dengan label tanggal', async () => {
    const renderer = await renderChat('active');
    expect(screenText(renderer)).toContain(formatDayLabel(history.createdAt));
  });

  test('fase active: kirim sukses memanggil sendMessage dan mengosongkan input', async () => {
    const renderer = await renderChat('active');
    expect(byTestId(renderer, 'chat-input').props.editable).toBe(true);
    await typeAndSend(renderer, 'halo dok');
    expect(sendMessage).toHaveBeenCalledWith({
      roomId: 'room1',
      content: 'halo dok',
    });
    expect(byTestId(renderer, 'chat-input').props.value).toBe('');
  });

  test('[RF 4] ack ditolak: teks tetap di input, pesan error tampil, fase dimuat ulang', async () => {
    sendMessage.mockResolvedValue({
      ok: false,
      error: 'sesi_belum_dibuka_atau_selesai',
    });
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
    const incoming: ChatMessage = {
      ...history,
      id: 'm2',
      senderId: 'dr1',
      content: 'balasan dokter',
    };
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

describe('ChatRoomScreen — akun dokter', () => {
  const doctorAppt = (phase: AppointmentPhase, withScan = true) => ({
    id: 'a1',
    startsAt: '2030-01-01T02:00:00Z',
    endsAt: '2030-01-01T02:30:00Z',
    phase,
    status: 'booked',
    serverNow:
      phase === 'active' ? '2030-01-01T02:05:00Z' : '2030-01-01T03:00:00Z',
    patient: { id: 'p1', name: 'Budi' },
    detection: withScan
      ? {
          id: 'd1',
          diseaseName: 'Herpes Zoster',
          confidence: 0.167,
          imageUrl: 'http://x/a.jpg',
        }
      : null,
  });
  const getDoctorAppt = doctorPortalService.getAppointment as jest.Mock;
  const openRoom = doctorPortalService.openRoom as jest.Mock;

  async function renderDoctorChat(phase: AppointmentPhase, withScan = true) {
    useAuthStore.setState({
      user: {
        id: 'du1',
        name: 'dr. Anindya',
        email: 'anindya@blume.id',
        role: 'doctor',
        doctorId: 'dr1',
      },
    } as never);
    getDoctorAppt.mockResolvedValue(doctorAppt(phase, withScan));
    openRoom.mockResolvedValue({
      id: 'room1',
      userId: 'p1',
      doctorId: 'dr1',
      createdAt: '',
    });
    const navigate = jest.fn();
    const props = {
      navigation: { goBack: jest.fn(), navigate },
      route: { params: { appointmentId: 'a1', patientName: 'Budi' } },
    } as unknown as React.ComponentProps<typeof ChatRoomScreen>;
    const renderer = await render(<ChatRoomScreen {...props} />);
    return { renderer, navigate };
  }

  test('memakai endpoint dokter, bukan endpoint pasien', async () => {
    await renderDoctorChat('active');
    expect(getDoctorAppt).toHaveBeenCalledWith('a1');
    expect(openRoom).toHaveBeenCalledWith('a1');
    expect(getAppointment).not.toHaveBeenCalled();
    expect(getOrCreateRoom).not.toHaveBeenCalled();
    expect(getMessages).toHaveBeenCalledWith('room1');
  });

  test('header nama pasien dan chip Lihat scan membuka detail scan', async () => {
    const { renderer, navigate } = await renderDoctorChat('active');
    expect(screenText(renderer)).toContain('Budi');
    const chip = renderer.root.find(
      n =>
        n.props.testID === 'chat-scan' && typeof n.props.onPress === 'function',
    );
    await ReactTestRenderer.act(async () => {
      chip.props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith('DoctorScanDetail', {
      appointmentId: 'a1',
    });
  });

  test('tanpa scan terlampir: chip tidak tampil', async () => {
    const { renderer } = await renderDoctorChat('active', false);
    expect(
      renderer.root.findAll(n => n.props.testID === 'chat-scan'),
    ).toHaveLength(0);
  });

  test('fase finished: input terkunci dan banner sesi selesai', async () => {
    const { renderer } = await renderDoctorChat('finished');
    expect(screenText(renderer)).toContain('Sesi selesai');
    expect(
      renderer.root.findAll(n => n.props.testID === 'chat-input'),
    ).toHaveLength(0);
  });

  test('pesan realtime dari akun dokter sendiri tampil sebagai milik sendiri', async () => {
    const { renderer } = await renderDoctorChat('active');
    const handler = onMessage.mock.calls[0][0];
    await ReactTestRenderer.act(async () => {
      handler({
        id: 'm9',
        roomId: 'room1',
        senderId: 'du1',
        content: 'halo pasien',
        createdAt: '2030-01-01T02:06:00Z',
      });
    });
    const bubbles = renderer.root.findAll(
      n => n.props.message?.id === 'm9' && n.props.isMine !== undefined,
    );
    expect(bubbles[0].props.isMine).toBe(true);
  });
});

test('keyboard avoiding membungkus seluruh layar (pita ikut), tanpa offset manual', async () => {
  const renderer = await renderChat('active');
  const kav = renderer.root.findByType(KeyboardAvoidingView);
  expect(kav.findAllByType(BandScreen)).toHaveLength(1);
  expect(kav.props.keyboardVerticalOffset ?? 0).toBe(0);
});

describe('ChatRoomScreen — chip scan ikut booking acuan', () => {
  test('booking dibuka tanpa scan, booking acuan punya scan: chip membuka scan acuan', async () => {
    const getDoctorAppt = doctorPortalService.getAppointment as jest.Mock;
    const openRoom = doctorPortalService.openRoom as jest.Mock;
    useAuthStore.setState({
      user: {
        id: 'du1',
        name: 'dr. Anindya',
        email: 'anindya@blume.id',
        role: 'doctor',
        doctorId: 'dr1',
      },
    } as never);
    const base = {
      startsAt: '2030-01-01T02:00:00Z',
      endsAt: '2030-01-01T02:30:00Z',
      phase: 'finished',
      status: 'booked',
      serverNow: '2030-01-01T03:00:00Z',
      patient: { id: 'p1', name: 'Budi' },
    };
    getDoctorAppt.mockImplementation(async (id: string) =>
      id === 'a2'
        ? {
            ...base,
            id: 'a2',
            detection: {
              id: 'd2',
              diseaseName: 'Eksim',
              confidence: 0.5,
              imageUrl: 'http://x/b.jpg',
            },
          }
        : { ...base, id: 'a1', detection: null },
    );
    openRoom.mockResolvedValue({
      id: 'room1',
      userId: 'p1',
      doctorId: 'dr1',
      createdAt: '',
      referenceAppointmentId: 'a2',
    });
    const navigate = jest.fn();
    const props = {
      navigation: { goBack: jest.fn(), navigate },
      route: { params: { appointmentId: 'a1', patientName: 'Budi' } },
    } as unknown as React.ComponentProps<typeof ChatRoomScreen>;
    const renderer = await render(<ChatRoomScreen {...props} />);
    expect(getDoctorAppt).toHaveBeenCalledWith('a2');
    const chip = renderer.root.find(
      n =>
        n.props.testID === 'chat-scan' && typeof n.props.onPress === 'function',
    );
    await ReactTestRenderer.act(async () => {
      chip.props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith('DoctorScanDetail', {
      appointmentId: 'a2',
    });
  });
});

test('keluar dari chat tidak memutus socket (dipakai notifikasi selama login)', async () => {
  const renderer = await renderChat('active');
  await ReactTestRenderer.act(async () => {
    renderer.unmount();
  });
  expect(socketService.disconnect).not.toHaveBeenCalled();
  expect(socketService.leaveRoom).toHaveBeenCalledWith('room1');
});
