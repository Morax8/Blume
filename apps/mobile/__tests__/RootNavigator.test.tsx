/**
 * @format
 */

import React from 'react';
import { RootNavigator } from '../src/navigation/RootNavigator';
import { useAuthStore } from '../src/store/useAuthStore';
import { render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/detectionService', () => ({
  detectionService: { getHistory: jest.fn().mockResolvedValue([]) },
}));
jest.mock('../src/services/doctorService', () => ({
  doctorService: {
    getDoctors: jest.fn().mockResolvedValue([]),
    getDoctorById: jest.fn().mockResolvedValue({ id: 'dr1', name: 'dr. A', specialization: 'Kulit' }),
  },
}));
jest.mock('../src/services/doctorPortalService', () => ({
  doctorPortalService: {
    listAppointments: jest.fn().mockResolvedValue([]),
    listRooms: jest.fn().mockResolvedValue([]),
  },
}));

afterEach(() => {
  useAuthStore.setState({ token: null, user: null, isAuthenticated: false });
});

test('akun dokter mendapat tab Jadwal, Chat, Profil tanpa tombol Scan', async () => {
  useAuthStore.setState({
    token: 't',
    isAuthenticated: true,
    user: { id: 'u1', name: 'dr. A', email: 'a@blume.id', role: 'doctor', doctorId: 'dr1' },
  });
  const renderer = await render(<RootNavigator />);
  const text = screenText(renderer);
  expect(text).toContain('Jadwal');
  expect(text).toContain('Chat');
  expect(text).toContain('Profil');
  expect(text).not.toContain('Scan');
  expect(text).not.toContain('Home');
});

test('[RF 5] sesi lama tanpa role tetap memakai navigasi pasien', async () => {
  useAuthStore.setState({
    token: 't',
    isAuthenticated: true,
    user: { id: 'u2', name: 'Demo', email: 'demo@blume.id' },
  });
  const renderer = await render(<RootNavigator />);
  const text = screenText(renderer);
  expect(text).toContain('Scan');
  expect(text).toContain('Home');
});
