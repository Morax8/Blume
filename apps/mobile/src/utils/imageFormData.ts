/**
 * Bangun FormData untuk upload satu gambar (field `image`).
 * React Native menerima objek { uri, name, type } sebagai bagian file.
 *
 * @format
 */

export function buildImageFormData(imageUri: string): FormData {
  const filename = imageUri.split('/').pop() ?? 'photo.jpg';
  const match = /\.(\w+)$/.exec(filename);
  const type = match ? `image/${match[1].toLowerCase()}` : 'image/jpeg';

  const formData = new FormData();
  formData.append(
    'image',
    { uri: imageUri, name: filename, type } as unknown as Blob,
  );
  return formData;
}
