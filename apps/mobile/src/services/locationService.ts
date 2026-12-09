/**
 * Lokasi perangkat (GPS) untuk fitur Faskes Terdekat.
 *
 * @format
 */

import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

export interface Coords {
  lat: number;
  lng: number;
}

export type LocationErrorCode = 'denied' | 'unavailable';

export class LocationError extends Error {
  code: LocationErrorCode;

  constructor(code: LocationErrorCode, message: string) {
    super(message);
    this.name = 'LocationError';
    this.code = code;
  }
}

async function ensurePermission(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  );
  if (result !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new LocationError('denied', 'Izin lokasi ditolak');
  }
}

/** Minta izin (bila perlu) lalu ambil posisi sekarang. */
export async function getCurrentLocation(): Promise<Coords> {
  await ensurePermission();
  return new Promise<Coords>((resolve, reject) => {
    Geolocation.getCurrentPosition(
      position =>
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }),
      error =>
        reject(
          new LocationError(
            error.code === 1 ? 'denied' : 'unavailable',
            error.message,
          ),
        ),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 },
    );
  });
}
