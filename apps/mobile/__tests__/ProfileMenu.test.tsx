/**
 * @format
 */

import React from 'react';
import { AboutScreen } from '../src/screens/profile/AboutScreen';
import { HelpScreen } from '../src/screens/profile/HelpScreen';
import { ProfileScreen } from '../src/screens/profile/ProfileScreen';
import { APP_VERSION } from '../src/utils/constants';
import ReactTestRenderer from 'react-test-renderer';
import { Alert } from 'react-native';
import { detectionService } from '../src/services/detectionService';
import { saveNotificationPrefs } from '../src/store/notificationPrefs';
import { useAuthStore } from '../src/store/useAuthStore';
import { press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('@react-navigation/native', () => {
  const ReactActual = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useFocusEffect: (cb: () => void) => ReactActual.useEffect(cb, [cb]),
  };
});
jest.mock('../src/services/detectionService', () => ({
  detectionService: { getHistory: jest.fn() },
}));
jest.mock('../src/store/notificationPrefs', () => ({
  ...jest.requireActual('../src/store/notificationPrefs'),
  loadNotificationPrefs: jest.fn().mockResolvedValue({
    scanReminder: true,
    consultationInfo: true,
    skinTips: true,
  }),
  saveNotificationPrefs: jest.fn(),
}));

const getHistory = detectionService.getHistory as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  getHistory.mockResolvedValue([]);
  useAuthStore.setState({
    user: { id: 'u1', name: 'Alex Morgan', email: 'alex@blume.id' },
  } as never);
});

/** Props navigasi palsu: screen hanya memakai navigate/goBack. */
function propsFor<T>(navigation: object): T {
  return { navigation, route: {} } as unknown as T;
}

describe('menu Profil', () => {
  const cases: Array<[string, string]> = [
    ['Edit Profil', 'EditProfile'],
    ['Notifikasi', 'Notifications'],
    ['Privasi & Keamanan', 'PrivacySecurity'],
    ['Bantuan', 'Help'],
    ['Tentang Blume', 'About'],
  ];

  test.each(cases)('menekan "%s" membuka route %s', async (label, route) => {
    const navigate = jest.fn();
    const renderer = await render(<ProfileScreen {...propsFor<React.ComponentProps<typeof ProfileScreen>>({ navigate })} />);
    await press(renderer, label);
    expect(navigate).toHaveBeenCalledWith(route);
  });
});

describe('layout Profil', () => {
  function profileProps(navigate = jest.fn()) {
    return propsFor<React.ComponentProps<typeof ProfileScreen>>({ navigate });
  }

  test('menampilkan identitas, judul grup, dan versi', async () => {
    const renderer = await render(<ProfileScreen {...profileProps()} />);
    const text = screenText(renderer);
    expect(text).toContain('Alex Morgan');
    expect(text).toContain('alex@blume.id');
    ['AKUN', 'PENGINGAT', 'DUKUNGAN & PRIVASI'].forEach((title) =>
      expect(text).toContain(title),
    );
    expect(text).toContain(`Blume v${APP_VERSION}`);
  });

  test('statistik dihitung dari riwayat', async () => {
    const today = new Date().toISOString();
    getHistory.mockResolvedValue([
      { id: 'a', imageUrl: '', diseaseName: 'x', confidence: 1, isHealthy: true, scannedAt: today },
      { id: 'b', imageUrl: '', diseaseName: 'x', confidence: 1, isHealthy: true, scannedAt: today },
    ]);
    const text = screenText(await render(<ProfileScreen {...profileProps()} />));
    expect(text).toContain('Total Scan');
    expect(text).toContain('2');
    expect(text).toContain('7 Hari Terakhir');
    expect(text).toContain('Streak');
  });

  test('riwayat gagal dimuat → statistik "-", menu tetap tampil', async () => {
    getHistory.mockRejectedValue(new Error('offline'));
    const text = screenText(await render(<ProfileScreen {...profileProps()} />));
    expect(text).toContain('-');
    expect(text).toContain('Privasi & Keamanan');
  });

  test('"Dokter Konsultasi" membuka daftar dokter di tab Konsultasi', async () => {
    const navigate = jest.fn();
    const renderer = await render(<ProfileScreen {...profileProps(navigate)} />);
    await press(renderer, 'Dokter Konsultasi');
    expect(navigate).toHaveBeenCalledWith('ConsultationTab', { screen: 'DoctorList' });
  });

  test('saklar pengingat menyimpan preferensi tanpa membuka layar', async () => {
    const navigate = jest.fn();
    const renderer = await render(<ProfileScreen {...profileProps(navigate)} />);
    const sw = renderer.root.findAll(
      (n) => n.props.testID === 'switch-scanReminder' && typeof n.props.onValueChange === 'function',
    );
    await ReactTestRenderer.act(async () => {
      sw[sw.length - 1].props.onValueChange(false);
    });
    expect(saveNotificationPrefs).toHaveBeenCalledWith(
      expect.objectContaining({ scanReminder: false }),
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  test('"Keluar" meminta konfirmasi', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const renderer = await render(<ProfileScreen {...profileProps()} />);
    await press(renderer, 'Keluar');
    expect(alert).toHaveBeenCalledWith('Keluar', expect.any(String), expect.any(Array));
    alert.mockRestore();
  });
});

describe('AboutScreen', () => {
  test('menampilkan versi, info model, dan disclaimer', async () => {
    const renderer = await render(
      <AboutScreen {...propsFor<React.ComponentProps<typeof AboutScreen>>({ goBack: jest.fn() })} />,
    );
    const text = screenText(renderer);
    expect(text).toContain(`Versi ${APP_VERSION}`);
    expect(text).toContain('22 kelas');
    expect(text).toContain('89,57%');
    expect(text).toContain('Bukan diagnosis medis');
  });
});

describe('HelpScreen', () => {
  const question = 'Bagaimana cara scan kulit?';
  const answer = 'Buka tab Scan, arahkan kamera';

  test('FAQ membuka dan menutup jawaban saat ditekan', async () => {
    const renderer = await render(
      <HelpScreen {...propsFor<React.ComponentProps<typeof HelpScreen>>({ goBack: jest.fn() })} />,
    );
    expect(screenText(renderer)).toContain(question);
    expect(screenText(renderer)).not.toContain(answer);

    await press(renderer, question);
    expect(screenText(renderer)).toContain(answer);

    await press(renderer, question);
    expect(screenText(renderer)).not.toContain(answer);
  });
});
