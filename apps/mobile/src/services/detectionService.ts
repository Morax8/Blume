/**
 * Endpoint deteksi AI: upload foto kulit, riwayat, dan detail hasil.
 *
 * @format
 */

import api from './api';
import { buildImageFormData } from '../utils/imageFormData';
import { optimizeScanImage } from '../utils/optimizeScanImage';
import type { DetectionHistoryItem, DetectionResult } from '../types/detection';

export const detectionService = {
  /** POST /detection (multipart) -> hasil diagnosa AI */
  async uploadPhoto(imageUri: string): Promise<DetectionResult> {
    const optimizedUri = await optimizeScanImage(imageUri);
    const formData = buildImageFormData(optimizedUri);
    const { data } = await api.post<DetectionResult>('/detection', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      // Upload dari jaringan seluler bisa jauh lebih lambat daripada request JSON.
      // Foto sudah dikecilkan di kamera/picker; ini hanya pengaman tambahan.
      timeout: 180000,
    });
    return data;
  },

  /** GET /detection/history -> daftar riwayat scan milik user */
  async getHistory(): Promise<DetectionHistoryItem[]> {
    const { data } = await api.get<DetectionHistoryItem[]>('/detection/history');
    return data;
  },

  /** GET /detection/:id -> detail satu hasil deteksi */
  async getDetectionById(detectionId: string): Promise<DetectionResult> {
    const { data } = await api.get<DetectionResult>(`/detection/${detectionId}`);
    return data;
  },

  /** DELETE /detection -> hapus seluruh riwayat scan milik user */
  async deleteAll(): Promise<void> {
    await api.delete('/detection');
  },

  /** DELETE /detection/:id -> hapus item riwayat */
  async deleteDetection(detectionId: string): Promise<void> {
    await api.delete(`/detection/${detectionId}`);
  },
};
