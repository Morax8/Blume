/**
 * Bangun FormData untuk upload satu gambar (field `image`).
 * React Native menerima objek { uri, name, type } sebagai bagian file.
 *
 * @format
 */

export function buildImageFormData(imageUri: string): FormData {
  const rawName = imageUri.split('/').pop()?.split(/[?#]/)[0] || 'photo.jpg';
  const match = /\.(\w+)$/.exec(rawName);
  const extension = match?.[1].toLowerCase();
  const filename = extension ? rawName : `${rawName}.jpg`;
  const type = !extension || extension === 'jpg' || extension === 'jpeg'
    ? 'image/jpeg'
    : `image/${extension}`;

  const formData = new FormData();
  formData.append(
    'image',
    { uri: imageUri, name: filename, type } as unknown as Blob,
  );
  return formData;
}
