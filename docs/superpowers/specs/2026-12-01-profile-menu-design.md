# Menu Profil — desain (pendekatan A)

Tanggal: 2026-12-01 · Status: menunggu persetujuan

## Intent dan alasan

Lima item menu di `ProfileScreen` (Edit Profil, Notifikasi, Privasi & Keamanan, Bantuan, Tentang Blume) sekarang cuma tampilan: tidak ada `onPress`, ada TODO di kode. Tujuannya semua item bisa di-tap dan berfungsi, supaya tidak ada menu mati saat demo atau penilaian dosen.

## Goals

- Tiap item membuka screen sendiri di `ProfileStack`.
- Edit nama, telepon, dan foto profil tersimpan di backend.
- Ganti password, hapus riwayat scan, dan hapus akun bisa dilakukan dari app.
- Bantuan dan Tentang memuat konten yang jujur soal batas model dan disclaimer bukan diagnosis.

## Non-goals

- Push notification asli (FCM/Firebase). Toggle Notifikasi hanya preferensi lokal.
- Mekanisme revoke token. JWT stateless, token lama tetap valid sampai kedaluwarsa setelah ganti password.
- Ganti email, verifikasi email, OTP.
- Sisi dokter dan item Fase 4/6.

## Anti-goals

- Menu yang kelihatan jalan padahal tidak berefek. Toggle Notifikasi harus tertulis jelas sebagai preferensi di dalam app.
- Hapus akun yang meninggalkan file gambar yatim di disk atau data chat yang tertinggal.

## Constraints

- Tanpa library baru: `react-native-image-picker` dan `react-native-keychain` sudah terpasang.
- Backend: FastAPI, ikut pola `services/api/app/routers/auth.py`. Foto disimpan di `settings.UPLOAD_DIR`, disajikan lewat `/uploads` (sama seperti foto scan).
- Palette, font, dan komponen `Card`, `Button`, `Input`, `Header` yang ada dipakai ulang.

## Approaches

- **A. Lima screen, semuanya jalan** (dipilih): butuh 3 endpoint baru yang kecil.
- **B. Versi ringan:** hanya Edit Profil (nama/telepon), Bantuan, Tentang, sisanya "Segera hadir". Cepat tapi menu terlihat setengah jadi.
- **C. Seperti A tanpa endpoint baru:** foto profil, ganti password, dan hapus akun dibuang. Privasi jadi hampir kosong.

Dipilih A karena endpoint barunya kecil dan hasilnya tidak ada menu mati.

## Desain

### Backend (`services/api/app/routers/auth.py`, `schemas.py`)

| Endpoint | Perilaku |
|---|---|
| `POST /api/auth/avatar` (multipart `image`) | Validasi tipe dan ukuran (`MAX_UPLOAD_MB`), simpan dengan nama acak di `UPLOAD_DIR/avatars/`, hapus avatar lama, set `avatar_url`, kembalikan `UserOut`. |
| `POST /api/auth/change-password` `{currentPassword, newPassword}` | Cek password lama dengan `verify_password`. Salah → 400 "Password lama salah". Password baru minimal 6 karakter dan harus beda dari yang lama. Simpan hash baru. |
| `DELETE /api/auth/account` `{password}` | Minta password. Salah → 400. Hapus file gambar semua scan dan avatar, lalu hapus ChatRoom beserta Message milik user, lalu user. |
| `DELETE /api/detection` (semua milik user) | Hapus semua scan user beserta file gambarnya. Akun tetap. Dipasang di router detection. |

`avatarUrl` yang dikembalikan berupa URL absolut seperti pada `imageUrl` di detection.

### Mobile (`apps/mobile/src`)

- `ProfileStackParamList` ditambah: `EditProfile`, `Notifications`, `PrivacySecurity`, `Help`, `About`.
- `ProfileScreen`: `MENU_ITEMS` dapat field `route`, baris dibungkus `Pressable`, TODO dihapus.
- Screen baru di `screens/profile/`:
  - **EditProfileScreen:** nama, telepon, ganti foto (image-picker lalu upload). Setelah simpan, `useAuthStore.user` diperbarui.
  - **NotificationsScreen:** toggle pengingat scan, info konsultasi, tips kulit, disimpan di AsyncStorage. Ada teks "Pengaturan ini tersimpan di perangkat. Notifikasi push belum aktif."
  - **PrivacySecurityScreen:** form ganti password, tombol hapus riwayat scan, tombol hapus akun, ringkasan data apa yang disimpan. Dua aksi hapus memakai dialog konfirmasi, hapus akun minta password.
  - **HelpScreen:** FAQ accordion statis (cara scan, tips foto, arti hasil, kapan ke dokter), kontak.
  - **AboutScreen:** versi, info model (22 kelas, val acc 89,57%), disclaimer bukan diagnosis, kredit.
- `authService`: tambah `uploadAvatar`, `changePassword`, `deleteAccount`. `detectionService`: tambah `deleteAll`.
- Error ditampilkan lewat `utils/apiError.ts`. Setelah hapus akun, `logout()` dipanggil.
- Setelah ganti password, user tetap login.

## Diserahkan ke builder

- Teks FAQ dan kredit (Bahasa Indonesia, nada sama dengan app).
- Tata letak detail tiap screen, mengikuti gaya screen yang ada.
- Test: tambah ke `smoke_test.py` untuk 4 endpoint baru, plus test Jest ringan untuk navigasi menu.

## Catatan teknis

- Di model, `User` hanya punya relasi cascade ke `detections`. `ChatRoom` dan `Message` hanya bergantung pada `ondelete="CASCADE"` di level DB, yang tidak jalan di SQLite tanpa `PRAGMA foreign_keys`. Karena itu hapus akun menghapus chat secara eksplisit di kode.
- Ganti password tidak mencabut token lama (non-goal di atas).
