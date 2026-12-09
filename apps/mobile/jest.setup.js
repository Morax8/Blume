/**
 * Jest setup: mock modul native yang tidak tersedia di lingkungan test.
 * Di-load oleh jest.config.js via setupFiles.
 *
 * @format
 */

/* eslint-env jest */

// Ikon vector-icons -> host component dummy.
jest.mock('react-native-vector-icons/Ionicons', () => 'Ionicons');

// Vision camera -> komponen & hooks dummy.
jest.mock('react-native-vision-camera', () => ({
  Camera: 'Camera',
  useCameraDevice: () => undefined,
  useCameraFormat: () => undefined,
  useCameraPermission: () => ({
    hasPermission: true,
    requestPermission: jest.fn().mockResolvedValue(true),
  }),
}));

// AsyncStorage -> mock resmi dari package (dipakai zustand persist).
jest.mock(
  '@react-native-async-storage/async-storage',
  () =>
    require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Safe area context -> mock resmi dari package (default export berisi
// actual module + override; mencakup context internal yang dipakai
// @react-navigation/elements).
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// react-native-screens -> biarkan JS fallback aktif di test.
jest.mock('react-native-screens', () => {
  const actual = jest.requireActual('react-native-screens');
  return {
    ...actual,
    enableScreens: jest.fn(),
    screensEnabled: () => false,
  };
});

// Keychain -> in-memory (modul native tidak ada di Jest). getGenericPassword
// mengembalikan false = belum ada kredensial, sama seperti install baru.
jest.mock('react-native-keychain', () => {
  let stored = false;
  return {
    setGenericPassword: jest.fn(async (username, password) => {
      stored = { username, password };
      return { service: 'mock', storage: 'mock' };
    }),
    getGenericPassword: jest.fn(async () => stored),
    resetGenericPassword: jest.fn(async () => {
      stored = false;
      return true;
    }),
  };
});

// Image picker -> dummy (paket shipping ESM + modul native).
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn().mockResolvedValue({ didCancel: true }),
  launchCamera: jest.fn().mockResolvedValue({ didCancel: true }),
}));

// Geolocation -> mock (tes layar memakai locationService yang di-mock).
jest.mock('@react-native-community/geolocation', () => ({
  __esModule: true,
  default: { getCurrentPosition: jest.fn(), setRNConfiguration: jest.fn() },
}));

// Image resizer -> tidak memanggil modul native di Jest.
jest.mock('@bam.tech/react-native-image-resizer', () => ({
  __esModule: true,
  default: { createResizedImage: jest.fn() },
}));
