/**
 * Client Socket.io untuk fitur chat konsultasi.
 * Singleton: satu koneksi per aplikasi, dipakai ulang antar screen.
 *
 * Nama event sesuai backend (services/api/app/sockets.py):
 *   joinRoom, leaveRoom, sendMessage -> emit
 *   receiveMessage, connect_error    -> listen
 *   notification                     -> listen (ruang pribadi user:<id>, selama login)
 *
 * Autentikasi: JWT dikirim lewat `auth: { token }` saat handshake. Backend
 * tidak memakai query roomId, jadi tidak dikirim.
 *
 * @format
 */

import { io, type Socket } from 'socket.io-client';
import { SOCKET_URL } from '../utils/constants';
import { useAuthStore } from '../store/useAuthStore';
import type { AppNotification, ChatMessage } from '../types/user';

let socket: Socket | null = null;
/** Token yang dipakai saat socket terakhir dibuat, untuk deteksi pergantian sesi. */
let lastToken: string | null = null;

export const socketService = {
  /**
   * Buka koneksi (atau pakai ulang yang sudah ada).
   * - Token sama -> kembalikan socket yang ada (connected / sedang connect).
   * - Token beda (setelah logout/login) -> putuskan dulu, lalu buat koneksi baru
   *   agar auth handshake memakai token terbaru.
   */
  connect(): Socket {
    const token = useAuthStore.getState().token;

    if (socket && lastToken === token) {
      return socket;
    }

    // Token berubah atau belum ada koneksi: mulai dari awal.
    if (socket) {
      socket.disconnect();
      socket = null;
    }

    lastToken = token;
    socket = io(SOCKET_URL, {
      transports: ['websocket'],
      autoConnect: true,
      auth: { token },
    });
    return socket;
  },

  disconnect(): void {
    socket?.disconnect();
    socket = null;
    lastToken = null;
  },

  getSocket(): Socket | null {
    return socket;
  },

  /** Masuk ke room chat tertentu. */
  joinRoom(roomId: string): void {
    socket?.emit('joinRoom', { roomId });
  },

  /** Keluar dari room chat. */
  leaveRoom(roomId: string): void {
    socket?.emit('leaveRoom', { roomId });
  },

  /**
   * Kirim pesan teks ke room dan tunggu ack server ({ok} / {ok:false, error}).
   * Tanpa koneksi -> {ok:false, error:'offline'}; tanpa ack 8 dtk -> 'timeout'.
   */
  sendMessage(payload: {
    roomId: string;
    content: string;
  }): Promise<{ ok: boolean; error?: string }> {
    return new Promise(resolve => {
      if (!socket || !socket.connected) {
        resolve({ ok: false, error: 'offline' });
        return;
      }
      socket
        .timeout(8000)
        .emit(
          'sendMessage',
          payload,
          (err: Error | null, res?: { ok: boolean; error?: string }) => {
            resolve(err || !res ? { ok: false, error: 'timeout' } : res);
          },
        );
    });
  },

  /** Pasang listener pesan masuk. Panggil offMessage() saat unmount. */
  onMessage(handler: (message: ChatMessage) => void): void {
    socket?.on('receiveMessage', handler);
  },

  /** Lepas listener pesan masuk (hindari double-listener). */
  offMessage(): void {
    socket?.off('receiveMessage');
  },

  /**
   * Pasang listener kegagalan koneksi (connect_error) supaya UI bisa
   * menampilkan "koneksi gagal" alih-alih diam saja.
   */
  onConnectError(handler: (error: Error) => void): void {
    socket?.on('connect_error', handler);
  },

  /** Pasang listener (re)connect, mis. untuk memuat ulang riwayat. */
  onConnect(handler: () => void): void {
    socket?.on('connect', handler);
  },

  /** Lepas listener connect. */
  offConnect(): void {
    socket?.off('connect');
  },

  /** Pasang listener notifikasi baru ({unreadCount, item}). */
  onNotification(
    handler: (payload: { unreadCount: number; item: AppNotification }) => void,
  ): void {
    socket?.on('notification', handler);
  },

  /** Lepas listener notifikasi. */
  offNotification(): void {
    socket?.off('notification');
  },

  /** Lepas listener kegagalan koneksi. */
  offConnectError(): void {
    socket?.off('connect_error');
  },
};
