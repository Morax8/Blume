/**
 * Kecilkan foto scan sebelum upload agar hemat kuota dan tidak lama di jaringan.
 * Model memakai input 320px; batas 768px masih menyediakan detail yang cukup.
 *
 * @format
 */

import ImageResizer from '@bam.tech/react-native-image-resizer';

export async function optimizeScanImage(imageUri: string): Promise<string> {
  try {
    const resized = await ImageResizer.createResizedImage(
      imageUri,
      768,
      768,
      'JPEG',
      70,
      0,
      null,
      false,
      { mode: 'contain', onlyScaleDown: true },
    );
    if (__DEV__) {
      console.log(
        `Foto scan: ${resized.width}x${resized.height}, ${Math.round(resized.size / 1024)} KB`,
      );
    }
    return resized.uri;
  } catch (error) {
    // Jika codec/perangkat gagal resize, tetap coba file aslinya.
    if (__DEV__) console.warn('Kompresi foto gagal, memakai file asli', error);
    return imageUri;
  }
}
