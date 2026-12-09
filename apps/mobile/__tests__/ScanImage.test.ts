/**
 * @format
 */

import ImageResizer from '@bam.tech/react-native-image-resizer';
import { optimizeScanImage } from '../src/utils/optimizeScanImage';

const resize = jest.mocked(ImageResizer.createResizedImage);

beforeEach(() => resize.mockReset());

test('foto scan dikecilkan ke JPEG sebelum upload', async () => {
  resize.mockResolvedValue({
    uri: 'file://scan-small.jpg',
    path: '/scan-small.jpg',
    name: 'scan-small.jpg',
    size: 80 * 1024,
    width: 768,
    height: 512,
  });
  await expect(optimizeScanImage('file://scan-original.jpg')).resolves.toBe(
    'file://scan-small.jpg',
  );
  expect(resize).toHaveBeenCalledWith(
    'file://scan-original.jpg',
    768,
    768,
    'JPEG',
    70,
    0,
    null,
    false,
    { mode: 'contain', onlyScaleDown: true },
  );
});

test('fallback ke foto asli bila native resizer gagal', async () => {
  resize.mockRejectedValue(new Error('codec tidak tersedia'));
  await expect(optimizeScanImage('file://scan-original.jpg')).resolves.toBe(
    'file://scan-original.jpg',
  );
});
