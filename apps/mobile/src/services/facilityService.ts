/**
 * Endpoint faskes terdekat (rumah sakit dengan poli kulit).
 *
 * @format
 */

import api from './api';
import type { Facility } from '../types/user';

export const facilityService = {
  /** GET /facilities/nearby -> faskes dalam radius (km), terdekat dulu. */
  async nearby(
    lat: number,
    lng: number,
    radiusKm: number,
  ): Promise<Facility[]> {
    const { data } = await api.get<Facility[]>('/facilities/nearby', {
      params: { lat, lng, radiusKm },
    });
    return data;
  },
};
