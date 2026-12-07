/**
 * Pita sage hanya dibuat oleh BandScreen/Header (kecuali layar sambutan & kamera).
 *
 * @format
 */

import { sourceFiles } from '../test-utils/sourceFiles';

const ALLOWED = [
  'components/common/BandScreen.tsx',
  'components/common/Header.tsx',
  'screens/auth/LoginScreen.tsx',
  'screens/auth/RegisterScreen.tsx',
  'screens/auth/OtpScreen.tsx',
  'screens/scan/CameraScanScreen.tsx',
];

test('pita hanya dibuat BandScreen (kecuali auth & kamera)', () => {
  const offenders = sourceFiles()
    .filter(f => /Colors\.band\b/.test(f.text) && !ALLOWED.includes(f.rel))
    .map(f => f.rel)
    .sort();
  expect(offenders).toEqual([]);
});
