/**
 * @format
 */

import React from 'react';
import { Alert, type AlertButton } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { PrivacySecurityScreen } from '../src/screens/profile/PrivacySecurityScreen';
import { authService } from '../src/services/authService';
import { detectionService } from '../src/services/detectionService';
import { useAuthStore } from '../src/store/useAuthStore';
import { pesanError } from '../src/utils/apiError';
import { changeText, press, render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/authService', () => ({
  authService: { changePassword: jest.fn(), deleteAccount: jest.fn() },
}));
jest.mock('../src/services/detectionService', () => ({
  detectionService: { deleteAll: jest.fn() },
}));

const auth = authService as jest.Mocked<typeof authService>;
const detection = detectionService as jest.Mocked<typeof detectionService>;
const logout = jest.fn();
let alertSpy: jest.SpyInstance;

/** Tekan tombol bernama `text` pada Alert.alert terakhir. */
async function pressAlert(text: string): Promise<void> {
  const buttons = alertSpy.mock.calls[alertSpy.mock.calls.length - 1][2] as AlertButton[];
  const button = buttons.find((b) => b.text === text);
  if (!button?.onPress) {
    throw new Error(`Tombol alert "${text}" tidak ada`);
  }
  await ReactTestRenderer.act(async () => {
    await button.onPress?.();
  });
}

async function renderScreen() {
  const props = { navigation: { goBack: jest.fn() }, route: {} } as unknown as React.ComponentProps<
    typeof PrivacySecurityScreen
  >;
  return render(<PrivacySecurityScreen {...props} />);
}

beforeEach(() => {
  jest.clearAllMocks();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  useAuthStore.setState({
    user: { id: 'u1', name: 'Joel', email: 'joel@blume.id' },
    token: 't',
    isAuthenticated: true,
    logout,
  });
});

afterEach(() => {
  alertSpy.mockRestore();
});

describe('ganti password', () => {
  test('input tidak valid menampilkan pesan dan tidak memanggil API', async () => {
    const renderer = await renderScreen();
    await changeText(renderer, 'pw-current', 'lama123');
    await changeText(renderer, 'pw-new', 'baru1234');
    await changeText(renderer, 'pw-confirm', 'beda1234');
    await press(renderer, 'Ganti password');
    expect(screenText(renderer)).toContain('Konfirmasi password tidak sama');
    expect(auth.changePassword).not.toHaveBeenCalled();
  });

  test('sukses memanggil API, mengosongkan field, dan tidak logout', async () => {
    auth.changePassword.mockResolvedValue(undefined);
    const renderer = await renderScreen();
    await changeText(renderer, 'pw-current', 'lama123');
    await changeText(renderer, 'pw-new', 'baru1234');
    await changeText(renderer, 'pw-confirm', 'baru1234');
    await press(renderer, 'Ganti password');
    expect(auth.changePassword).toHaveBeenCalledWith('lama123', 'baru1234');
    expect(screenText(renderer)).toContain('Password berhasil diganti');
    const field = renderer.root.find(
      (n) => n.props.testID === 'pw-current' && typeof n.props.onChangeText === 'function',
    );
    expect(field.props.value).toBe('');
    expect(logout).not.toHaveBeenCalled();
  });
});

describe('hapus riwayat scan', () => {
  test('baru menghapus setelah konfirmasi', async () => {
    detection.deleteAll.mockResolvedValue(undefined);
    const renderer = await renderScreen();
    await press(renderer, 'Hapus riwayat scan');
    expect(alertSpy).toHaveBeenCalled();
    expect(detection.deleteAll).not.toHaveBeenCalled();

    await pressAlert('Hapus');
    expect(detection.deleteAll).toHaveBeenCalledTimes(1);
    expect(screenText(renderer)).toContain('Riwayat scan dihapus');
  });
});

describe('hapus akun', () => {
  test('password kosong tidak memanggil API', async () => {
    const renderer = await renderScreen();
    await press(renderer, 'Hapus akun');
    await pressAlert('Lanjutkan');
    await press(renderer, 'Hapus akun permanen');
    expect(auth.deleteAccount).not.toHaveBeenCalled();
    expect(screenText(renderer)).toContain('Password wajib diisi');
  });

  test('sukses memanggil API lalu logout', async () => {
    auth.deleteAccount.mockResolvedValue(undefined);
    const renderer = await renderScreen();
    await press(renderer, 'Hapus akun');
    await pressAlert('Lanjutkan');
    await changeText(renderer, 'delete-password', 'rahasia123');
    await press(renderer, 'Hapus akun permanen');
    expect(auth.deleteAccount).toHaveBeenCalledWith('rahasia123');
    expect(logout).toHaveBeenCalledTimes(1);
  });

  test('password salah menampilkan pesan dan tidak logout', async () => {
    const err = new Error('salah');
    auth.deleteAccount.mockRejectedValue(err);
    const renderer = await renderScreen();
    await press(renderer, 'Hapus akun');
    await pressAlert('Lanjutkan');
    await changeText(renderer, 'delete-password', 'salahbanget');
    await press(renderer, 'Hapus akun permanen');
    expect(screenText(renderer)).toContain(pesanError(err));
    expect(logout).not.toHaveBeenCalled();
  });
});
