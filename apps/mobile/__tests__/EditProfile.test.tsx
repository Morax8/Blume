/**
 * @format
 */

import React from 'react';
import { launchImageLibrary } from 'react-native-image-picker';
import { EditProfileScreen } from '../src/screens/profile/EditProfileScreen';
import { authService } from '../src/services/authService';
import { useAuthStore } from '../src/store/useAuthStore';
import { pesanError } from '../src/utils/apiError';
import type { User } from '../src/types/user';
import {
  changeText,
  isDisabled,
  press,
  render,
  screenText,
} from '../test-utils/rendererUtils';

jest.mock('../src/services/authService', () => ({
  authService: { updateProfile: jest.fn(), uploadAvatar: jest.fn() },
}));

const mockedAuth = authService as jest.Mocked<typeof authService>;
const mockedPicker = launchImageLibrary as jest.Mock;

const user: User = { id: 'u1', name: 'Joel', email: 'joel@blume.id', phone: '0812' };

async function renderScreen() {
  const goBack = jest.fn();
  const props = { navigation: { goBack }, route: {} } as unknown as React.ComponentProps<
    typeof EditProfileScreen
  >;
  const renderer = await render(<EditProfileScreen {...props} />);
  return { renderer, goBack };
}

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ user, token: 't', isAuthenticated: true });
});

describe('EditProfileScreen', () => {
  test('tombol Simpan nonaktif selama belum ada perubahan', async () => {
    const { renderer } = await renderScreen();
    expect(isDisabled(renderer, 'Simpan')).toBe(true);
  });

  test('nama kosong menampilkan error dan tidak memanggil API', async () => {
    const { renderer } = await renderScreen();
    await changeText(renderer, 'edit-name', '  ');
    await press(renderer, 'Simpan');
    expect(screenText(renderer)).toContain('Nama tidak boleh kosong');
    expect(mockedAuth.updateProfile).not.toHaveBeenCalled();
  });

  test('mengosongkan telepon dikirim sebagai string kosong dan tersimpan', async () => {
    mockedAuth.updateProfile.mockResolvedValue({ ...user, phone: '' });
    const { renderer, goBack } = await renderScreen();
    await changeText(renderer, 'edit-phone', '');
    await press(renderer, 'Simpan');
    expect(mockedAuth.updateProfile).toHaveBeenCalledWith({ name: 'Joel', phone: '' });
    expect(useAuthStore.getState().user?.phone).toBe('');
    expect(goBack).toHaveBeenCalled();
  });

  test('foto baru diunggah dan user di store diperbarui', async () => {
    const withAvatar = { ...user, avatarUrl: 'http://x/uploads/avatars/a.jpg' };
    mockedPicker.mockResolvedValueOnce({ assets: [{ uri: 'file:///foto.jpg' }] });
    mockedAuth.uploadAvatar.mockResolvedValue(withAvatar);
    const { renderer } = await renderScreen();
    await press(renderer, 'Ganti foto');
    await press(renderer, 'Simpan');
    expect(mockedAuth.uploadAvatar).toHaveBeenCalledWith('file:///foto.jpg');
    expect(mockedAuth.updateProfile).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user).toEqual(withAvatar);
  });

  test('gagal simpan menampilkan pesan error dan store tidak berubah', async () => {
    const err = new Error('boom');
    mockedAuth.updateProfile.mockRejectedValue(err);
    const { renderer, goBack } = await renderScreen();
    await changeText(renderer, 'edit-name', 'Nama Baru');
    await press(renderer, 'Simpan');
    expect(screenText(renderer)).toContain(pesanError(err));
    expect(useAuthStore.getState().user).toEqual(user);
    expect(goBack).not.toHaveBeenCalled();
  });
});
