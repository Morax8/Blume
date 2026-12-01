/**
 * Endpoint autentikasi: login, register, profile.
 *
 * @format
 */

import api from './api';
import { buildImageFormData } from '../utils/imageFormData';
import type { AuthResponse, LoginPayload, RegisterPayload, User } from '../types/user';

export const authService = {
  /** POST /auth/login -> { token, user } */
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>('/auth/login', payload);
    return data;
  },

  /** POST /auth/register -> { token, user } */
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>('/auth/register', payload);
    return data;
  },

  /** POST /auth/verify-otp -> { token, user } */
  async verifyOtp(payload: { email: string; code: string }): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>('/auth/verify-otp', payload);
    return data;
  },

  /** GET /auth/profile -> data user yang sedang login */
  async getProfile(): Promise<User> {
    const { data } = await api.get<User>('/auth/profile');
    return data;
  },

  /** PATCH /auth/profile -> update data user */
  async updateProfile(payload: Partial<User>): Promise<User> {
    const { data } = await api.patch<User>('/auth/profile', payload);
    return data;
  },

  /** POST /auth/change-password */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await api.post('/auth/change-password', { currentPassword, newPassword });
  },

  /** DELETE /auth/account (body: password) -> hapus akun beserta semua datanya */
  async deleteAccount(password: string): Promise<void> {
    await api.delete('/auth/account', { data: { password } });
  },

  /** POST /auth/avatar (multipart) -> user dengan avatarUrl baru */
  async uploadAvatar(imageUri: string): Promise<User> {
    const { data } = await api.post<User>('/auth/avatar', buildImageFormData(imageUri), {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
};
