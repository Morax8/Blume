# Menu Profil Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lima item menu di `ProfileScreen` (Edit Profil, Notifikasi, Privasi & Keamanan, Bantuan, Tentang Blume) bisa di-tap dan semuanya berfungsi.

**Architecture:** Backend FastAPI dapat 4 endpoint baru yang mengikuti pola `routers/auth.py` dan `routers/detection.py`. Mobile dapat 5 screen baru di `ProfileStack`; validasi form dipisah ke `utils/validators.ts` supaya bisa dites tanpa render, dan preferensi notifikasi disimpan lewat modul kecil di AsyncStorage.

**Tech Stack:** FastAPI + SQLAlchemy + httpx smoke test (backend), React Native 0.87 + React Navigation 7 + Zustand + Jest (mobile), `react-native-image-picker` yang sudah terpasang. Tanpa library baru.

**Spec:** `docs/superpowers/specs/2026-12-01-profile-menu-design.md`

## Global Constraints

- Tanpa dependency baru di `package.json` maupun `requirements*.txt`.
- Semua teks UI dan pesan error backend dalam Bahasa Indonesia, nada sama dengan app yang ada.
- Pakai `Colors`, `Spacing`, `FontSize`, `FontFamily`, `BorderRadius` dari `src/utils/constants.ts` dan komponen `Header`, `Card`, `Button`, `Input` yang ada. Tidak ada warna hex baru.
- Pesan error dari API ditampilkan lewat `pesanError()` di `src/utils/apiError.ts`.
- Foto avatar disimpan di `settings.UPLOAD_DIR/avatars/` dengan nama acak, disajikan lewat `/uploads/avatars/<nama>`; batas ukuran `settings.MAX_UPLOAD_MB`.
- Password baru minimal 6 karakter (sama dengan `RegisterPayload`) dan harus berbeda dari password lama.
- Toggle Notifikasi hanya preferensi lokal; teks UI wajib menyebut "Notifikasi push belum aktif".
- Hapus akun dan hapus riwayat scan wajib lewat dialog konfirmasi; hapus akun minta password.
- Working tree punya perubahan lama yang tidak terkait (`apps/mobile/src/utils/apiError.ts`, `.vscode/`). Jangan `git add -A`; stage hanya file task ini.
- Commit message diakhiri `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

Input atau kondisi yang tidak disebut spec dan paling mungkin kena pengguna:

1. Upload avatar berupa file non-gambar, kosong, atau lebih besar dari batas → 400 / 413, avatar lama tetap utuh.
2. Hapus akun dengan password salah → 400 dan semua data (scan, chat, file) tetap ada.
3. Hapus riwayat scan saat riwayat kosong → 200 `{success: true}`, tanpa error.
4. Hapus akun / hapus riwayat satu user tidak menyentuh data user lain.
5. Ganti password dengan password baru sama dengan lama, atau konfirmasi tidak cocok → ditolak dengan pesan jelas.
6. Mengosongkan nomor telepon di Edit Profil harus benar-benar tersimpan sebagai kosong, bukan diabaikan.
7. Nilai `AsyncStorage` preferensi notifikasi rusak (JSON tidak valid) → kembali ke default, tidak crash.

Tiap poin punya test di task pemiliknya (lihat langkah bertanda **[RF n]**).

---

## File Structure

| File | Tanggung jawab |
|---|---|
| `services/api/app/deps.py` (ubah) | tambah `public_base_url(request)` (dipindah dari `detection.py`) |
| `services/api/app/schemas.py` (ubah) | `ChangePasswordPayload`, `DeleteAccountPayload` |
| `services/api/app/routers/auth.py` (ubah) | `POST /avatar`, `POST /change-password`, `DELETE /account` |
| `services/api/app/routers/detection.py` (ubah) | `DELETE ""` hapus semua milik user |
| `services/api/scripts/smoke_test.py` (ubah) | test semua endpoint baru |
| `apps/mobile/src/utils/validators.ts` (baru) | validasi form murni |
| `apps/mobile/src/store/notificationPrefs.ts` (baru) | baca/tulis preferensi notifikasi |
| `apps/mobile/src/screens/profile/{About,Help,EditProfile,Notifications,PrivacySecurity}Screen.tsx` (baru) | lima screen |
| `apps/mobile/src/screens/profile/ProfileScreen.tsx` (ubah) | menu bisa di-tap |
| `apps/mobile/src/navigation/MainTabNavigator.tsx`, `src/types/navigation.ts` (ubah) | route baru |
| `apps/mobile/src/services/authService.ts`, `detectionService.ts` (ubah) | method API baru |

---

### Task 1: Backend — ganti password dan upload avatar

**Files:**
- Modify: `services/api/app/deps.py`, `services/api/app/routers/detection.py` (pakai helper baru), `services/api/app/schemas.py`, `services/api/app/routers/auth.py`
- Test: `services/api/scripts/smoke_test.py`

**Interfaces:**
- Produces: `deps.public_base_url(request: Request) -> str`; `schemas.ChangePasswordPayload(currentPassword: str, newPassword: str = Field(min_length=6, max_length=128))`; `POST /api/auth/change-password` → `{"success": true}`; `POST /api/auth/avatar` (multipart `image`) → `UserOut` dengan `avatarUrl` absolut `<base>/uploads/avatars/<nama>`.

- [ ] **Step 1: Tulis test di `smoke_test.py`** — bagian baru `[14]` di dalam blok `with httpx.Client`, sebelum cetak ringkasan. Daftarkan user segar (`test_<uuid>@blume.id`, password `rahasia123`) dan pakai tokennya. Assert:
  - `change-password` dengan `currentPassword` salah → 400, detail `"Password lama salah"`.
  - password baru sama dengan lama → 400, detail `"Password baru harus berbeda dari password lama"`. **[RF 5]**
  - password baru 5 karakter → 422.
  - ganti sukses (`rahasia123` → `rahasia456`) → 200 `success` true; login dengan password lama → 401; login password baru → 200.
  - `POST /api/auth/avatar` dengan `gambar_jpeg()` → 200, `avatarUrl` memuat `/uploads/avatars/`, dan `GET` URL itu → 200.
  - upload avatar kedua → URL berbeda, URL lama → 404 (file lama dihapus).
  - upload `text/plain` → 400 `"File harus berupa gambar"`; body kosong → 400; setelah dua kegagalan ini `GET /api/auth/profile` masih mengembalikan avatar terakhir dan file-nya masih 200. **[RF 1]**
  - upload > `MAX_UPLOAD_MB` → 413 (buat byte `b"0" * (MAX_UPLOAD_MB*1024*1024 + 1)` dengan content-type `image/jpeg`). **[RF 1]**

- [ ] **Step 2: Jalankan, pastikan gagal**
  Run (dari `services/api/`): `.venv/Scripts/python.exe scripts/smoke_test.py`
  Expected: section `[14]` gagal (404/405 untuk endpoint baru).

- [ ] **Step 3: Implementasi.**
  - Pindahkan `_base_url` dari `detection.py` ke `deps.py` sebagai `public_base_url(request)`; `detection.py` memanggilnya (hapus fungsi lama).
  - Tambah `ChangePasswordPayload` di `schemas.py`.
  - `POST /change-password` di `auth.py`: `verify_password` lama → 400 jika salah; tolak jika `newPassword == currentPassword`; simpan `hash_password(newPassword)` ke `password_hash`.
  - `POST /avatar` di `auth.py`: validasi memakai aturan yang sama dengan `create_detection` (content-type `image/*`, tidak kosong, ukuran), tulis ke `UPLOAD_DIR/avatars/<uuid hex><ext>` (buat folder bila belum ada, ext di luar `ALLOWED_EXT` jadi `.jpg`), hapus file avatar lama hanya jika URL lama memuat `/uploads/avatars/` (ambil `Path(...).name`), set `avatar_url` ke URL absolut, kembalikan `to_user_out`. Validasi dulu, tulis file baru, baru hapus lama, supaya kegagalan tidak menghapus avatar lama.

- [ ] **Step 4: Jalankan, pastikan lolos**
  Run: `.venv/Scripts/python.exe scripts/smoke_test.py`
  Expected: `HASIL: N lolos, 0 gagal`, termasuk 41 assert lama.

- [ ] **Step 5: Commit**
  `git add services/api/app/deps.py services/api/app/schemas.py services/api/app/routers/auth.py services/api/app/routers/detection.py services/api/scripts/smoke_test.py` lalu commit `feat(api): ganti password + upload avatar`.

---

### Task 2: Backend — hapus riwayat scan dan hapus akun

**Files:**
- Modify: `services/api/app/schemas.py`, `services/api/app/routers/detection.py`, `services/api/app/routers/auth.py`
- Test: `services/api/scripts/smoke_test.py`

**Interfaces:**
- Consumes: `deps.public_base_url`, pola hapus file di `delete_detection` (`Path(row.image_path).name` lalu `unlink(missing_ok=True)` dengan `try/except OSError`).
- Produces: `schemas.DeleteAccountPayload(password: str)`; `DELETE /api/detection` → `{"success": true}`; `DELETE /api/auth/account` (body JSON `{password}`) → `{"success": true}`.

- [ ] **Step 1: Tulis test di `smoke_test.py`** — bagian `[15]`, dua user segar A dan B, masing-masing punya 1 scan (`POST /api/detection` dengan `gambar_jpeg()`), A punya room chat dengan dokter pertama dari `GET /api/doctors` dan avatar. Assert:
  - `DELETE /api/detection` oleh user tanpa scan → 200 `success` true. **[RF 3]**
  - `DELETE /api/detection` oleh A → 200; `GET /history` A kosong; `imageUrl` scan lama → 404; histori B masih 1 dan gambarnya 200. **[RF 4]**
  - `DELETE /api/auth/account` dengan password salah → 400 `"Password salah"`; setelah itu `GET /api/auth/profile` A masih 200, avatar masih 200, `GET /api/chat/<roomId>/messages` masih 200. **[RF 2]**
  - hapus akun A dengan password benar → 200; token A pada `/api/auth/profile` → 401; login A → 401; file avatar → 404; `GET /api/chat/<roomId>/messages` oleh B → bukan 200 untuk room A (404/403 sesuai implementasi router chat yang ada); histori dan gambar B tidak berubah. **[RF 4]**

- [ ] **Step 2: Jalankan, pastikan gagal** — `.venv/Scripts/python.exe scripts/smoke_test.py`; section `[15]` gagal.

- [ ] **Step 3: Implementasi.**
  - `DELETE ""` di `detection.py` (route tanpa path, letakkan sebelum `/{detection_id}`): ambil semua `Detection` milik user, kumpulkan nama file, hapus baris, commit, lalu unlink tiap file (abaikan `OSError`, log warning).
  - `DELETE /account` di `auth.py`: verifikasi password (salah → 400 `"Password salah"`); kumpulkan nama file scan dan avatar (hanya yang berasal dari `/uploads/avatars/`); hapus tiap `ChatRoom` milik user lewat `db.delete(room)` (cascade ORM ke `Message`; jangan andalkan FK SQLite); `db.delete(user)` (cascade ORM ke `detections`); commit; baru unlink file.

- [ ] **Step 4: Jalankan, pastikan lolos** — `HASIL: N lolos, 0 gagal`.

- [ ] **Step 5: Commit**
  `git add` file di atas, commit `feat(api): hapus riwayat scan + hapus akun`.

---

### Task 3: Mobile — navigasi menu, Tentang, Bantuan

**Files:**
- Create: `apps/mobile/src/screens/profile/AboutScreen.tsx`, `apps/mobile/src/screens/profile/HelpScreen.tsx`
- Modify: `apps/mobile/src/utils/constants.ts` (tambah `export const APP_VERSION = '0.0.1'`), `apps/mobile/src/types/navigation.ts`, `apps/mobile/src/navigation/MainTabNavigator.tsx`, `apps/mobile/src/screens/profile/ProfileScreen.tsx`
- Test: `apps/mobile/__tests__/ProfileMenu.test.tsx`

**Interfaces:**
- Produces: `ProfileStackParamList` menjadi `{ Profile: undefined; EditProfile: undefined; Notifications: undefined; PrivacySecurity: undefined; Help: undefined; About: undefined }` (semua route didaftarkan di tipe sekarang; route yang screen-nya belum ada didaftarkan di navigator pada task masing-masing). `MenuItem` mendapat field `route: Exclude<keyof ProfileStackParamList, 'Profile'>`. `AboutScreen` dan `HelpScreen` bertipe `React.FC<NativeStackScreenProps<ProfileStackParamList, 'About' | 'Help'>>` masing-masing.

- [ ] **Step 1: Tulis test `ProfileMenu.test.tsx`**: render `ProfileScreen` dengan prop `navigation = { navigate: jest.fn() }` (mock `useAuthStore` bila perlu supaya tidak menyentuh Keychain). Untuk tiap label `Edit Profil`, `Notifikasi`, `Privasi & Keamanan`, `Bantuan`, `Tentang Blume`: tekan teksnya, assert `navigate` dipanggil dengan `EditProfile`, `Notifications`, `PrivacySecurity`, `Help`, `About`. Test kedua: render `AboutScreen` memuat teks `Bukan diagnosis medis`, `22 kelas`, `89,57%`, dan `APP_VERSION`. Test ketiga: render `HelpScreen`, tekan salah satu pertanyaan FAQ, jawabannya muncul; tekan lagi, hilang.

- [ ] **Step 2: Jalankan, pastikan gagal** — `npx jest __tests__/ProfileMenu.test.tsx` (dari `apps/mobile/`); gagal karena screen belum ada / navigate tidak terpanggil.

- [ ] **Step 3: Implementasi.**
  - `ProfileScreen`: bungkus tiap baris menu dengan `Pressable` → `navigation.navigate(item.route)`; hapus komentar TODO; teks versi memakai `APP_VERSION`. Ubah komponen agar menerima `navigation` dari props.
  - `AboutScreen`: `Header` dengan back, logo/nama Blume, `Versi {APP_VERSION}`, kartu "Tentang model" (22 kelas penyakit kulit, akurasi validasi 89,57%), kartu disclaimer memakai teks yang sama dengan kartu "Bukan diagnosis medis" di `ScanResultScreen` (baca file itu dan pakai ulang kalimatnya), dan kredit "Proyek akademik, mata kuliah MCP & Deep Learning".
  - `HelpScreen`: `Header` dengan back, FAQ accordion (state `openIndex: number | null`) berisi 5 item: cara scan, tips foto yang baik, arti persentase keyakinan, kapan harus ke dokter, cara mulai konsultasi; di bawahnya kartu kontak (email placeholder `support@blume.id`, tulis sebagai teks biasa, bukan link).
  - Daftarkan `About` dan `Help` di `ProfileStackNavigator`.

- [ ] **Step 4: Jalankan, pastikan lolos** — `npx jest __tests__/ProfileMenu.test.tsx` PASS, lalu `npx tsc --noEmit` tanpa error.

- [ ] **Step 5: Commit**
  Stage file task ini saja, commit `feat(mobile): menu profil bisa di-tap + screen Tentang & Bantuan`.

---

### Task 4: Mobile — Edit Profil

**Files:**
- Create: `apps/mobile/src/utils/validators.ts`, `apps/mobile/src/screens/profile/EditProfileScreen.tsx`
- Modify: `apps/mobile/src/services/authService.ts`, `apps/mobile/src/navigation/MainTabNavigator.tsx`
- Test: `apps/mobile/__tests__/validators.test.ts`, `apps/mobile/__tests__/EditProfile.test.tsx`

**Interfaces:**
- Produces:
  - `validateName(name: string): string | null`, `validatePhone(phone: string): string | null` di `validators.ts` (null = valid; pesan error Indonesia bila tidak).
  - `authService.uploadAvatar(imageUri: string): Promise<User>` (multipart field `image`, pola `buildImageFormData` di `detectionService.ts`; ekstrak helper itu ke tempat bersama bila perlu, tanpa mengubah perilakunya).
  - `EditProfileScreen: React.FC<NativeStackScreenProps<ProfileStackParamList, 'EditProfile'>>`.

- [ ] **Step 1: Tulis test `validators.test.ts`**: `validateName('')` dan `validateName('   ')` → pesan `Nama tidak boleh kosong`; `validateName('Joel')` → null; nama 121 karakter → pesan `Nama maksimal 120 karakter`. `validatePhone('')` → null (boleh kosong); `validatePhone('+62 812-3456-7890')` → null; `validatePhone('abc')` → pesan `Nomor telepon tidak valid`; 31 karakter → `Nomor telepon maksimal 30 karakter`.
  Test `EditProfile.test.tsx` (mock `authService` dan `launchImageLibrary`): (a) tombol Simpan tanpa perubahan nonaktif; (b) ubah nama jadi kosong → pesan error tampil dan `updateProfile` tidak dipanggil; (c) mengosongkan telepon yang sebelumnya terisi lalu Simpan → `updateProfile` dipanggil dengan `{ name, phone: '' }` **[RF 6]**; (d) pilih foto lalu Simpan → `uploadAvatar` dipanggil dengan URI itu, dan `useAuthStore.getState().user` berisi user dari respons; (e) `updateProfile` ditolak → pesan dari `pesanError` tampil, store tidak berubah.

- [ ] **Step 2: Jalankan, pastikan gagal** — `npx jest __tests__/validators.test.ts __tests__/EditProfile.test.tsx`.

- [ ] **Step 3: Implementasi.** `validators.ts` murni tanpa import RN. `EditProfileScreen`: `Header` dengan back; avatar bulat (inisial bila tidak ada foto, gaya sama dengan `ProfileScreen`) dengan tombol "Ganti foto" → `launchImageLibrary({ mediaType: 'photo', quality: 0.9, selectionLimit: 1 })`, pratinjau URI terpilih; `Input` nama, `Input` telepon (`keyboardType="phone-pad"`), email tampil read-only. Simpan: kirim `updateProfile({name: trimmed, phone})` hanya bila nama/telepon berubah (telepon kosong dikirim sebagai `''`), lalu `uploadAvatar` bila ada foto baru, lalu `setUser(userTerakhir)` dan `navigation.goBack()`. Tombol `loading` selama proses. Daftarkan route `EditProfile`.

- [ ] **Step 4: Jalankan, pastikan lolos** — kedua file test PASS, `npx tsc --noEmit` bersih.

- [ ] **Step 5: Commit** — `feat(mobile): Edit Profil (nama, telepon, foto)`.

---

### Task 5: Mobile — Notifikasi (preferensi lokal)

**Files:**
- Create: `apps/mobile/src/store/notificationPrefs.ts`, `apps/mobile/src/screens/profile/NotificationsScreen.tsx`
- Modify: `apps/mobile/src/navigation/MainTabNavigator.tsx`
- Test: `apps/mobile/__tests__/notificationPrefs.test.ts`

**Interfaces:**
- Produces: di `notificationPrefs.ts`: `type NotificationPrefs = { scanReminder: boolean; consultationInfo: boolean; skinTips: boolean }`, `DEFAULT_PREFS: NotificationPrefs` (ketiganya `true`), `loadNotificationPrefs(): Promise<NotificationPrefs>`, `saveNotificationPrefs(prefs: NotificationPrefs): Promise<void>`; key AsyncStorage `blume_notification_prefs_v1`. `NotificationsScreen: React.FC<NativeStackScreenProps<ProfileStackParamList, 'Notifications'>>`.

- [ ] **Step 1: Tulis test `notificationPrefs.test.ts`** (mock AsyncStorage dari `jest.setup.js`): load saat kosong → `DEFAULT_PREFS`; save lalu load → nilai sama; nilai tersimpan `'{bukan json'` → `DEFAULT_PREFS` tanpa melempar **[RF 7]**; JSON valid tapi sebagian field hilang (`{"skinTips":false}`) → field lain memakai default, `skinTips` false.

- [ ] **Step 2: Jalankan, pastikan gagal** — `npx jest __tests__/notificationPrefs.test.ts`.

- [ ] **Step 3: Implementasi** modul prefs (parse dibungkus try/catch, merge dengan `DEFAULT_PREFS`). `NotificationsScreen`: `Header` dengan back, tiga baris `Switch` (Pengingat scan berkala, Info konsultasi, Tips perawatan kulit) yang memuat saat mount dan menyimpan tiap perubahan; kartu info di bawah: "Pengaturan ini tersimpan di perangkat. Notifikasi push belum aktif." Daftarkan route `Notifications`.

- [ ] **Step 4: Jalankan, pastikan lolos** — test PASS, `npx tsc --noEmit` bersih.

- [ ] **Step 5: Commit** — `feat(mobile): layar Notifikasi (preferensi lokal)`.

---

### Task 6: Mobile — Privasi & Keamanan

**Files:**
- Create: `apps/mobile/src/screens/profile/PrivacySecurityScreen.tsx`
- Modify: `apps/mobile/src/utils/validators.ts`, `apps/mobile/src/services/authService.ts`, `apps/mobile/src/services/detectionService.ts`, `apps/mobile/src/navigation/MainTabNavigator.tsx`
- Test: `apps/mobile/__tests__/validators.test.ts` (tambah), `apps/mobile/__tests__/PrivacySecurity.test.tsx`

**Interfaces:**
- Consumes: `pesanError`, `useAuthStore.logout`.
- Produces: `validateChangePassword(current: string, next: string, confirm: string): string | null` di `validators.ts`; `authService.changePassword(currentPassword: string, newPassword: string): Promise<void>` → `POST /auth/change-password`; `authService.deleteAccount(password: string): Promise<void>` → `DELETE /auth/account` dengan body `{ password }` (axios: `api.delete(url, { data: { password } })`); `detectionService.deleteAll(): Promise<void>` → `DELETE /detection`.

- [ ] **Step 1: Tulis test.** `validators.test.ts`: `validateChangePassword('', 'abcdef', 'abcdef')` → `Password lama wajib diisi`; baru 5 karakter → `Password baru minimal 6 karakter`; baru sama dengan lama → `Password baru harus berbeda dari password lama` **[RF 5]**; konfirmasi beda → `Konfirmasi password tidak sama` **[RF 5]**; semua valid → null.
  `PrivacySecurity.test.tsx` (mock services, spy `Alert.alert`): (a) form ganti password dengan input tidak valid tidak memanggil `changePassword` dan menampilkan pesan validator; (b) ganti sukses memanggil `changePassword('lama123','baru1234')`, mengosongkan field, dan tidak memanggil `logout`; (c) tekan "Hapus riwayat scan" memunculkan `Alert.alert` konfirmasi; `deleteAll` baru dipanggil setelah tombol konfirmasi di alert ditekan; (d) tekan "Hapus akun" memunculkan konfirmasi, lalu password wajib diisi; password kosong tidak memanggil `deleteAccount`; (e) `deleteAccount` sukses → `logout` dipanggil; `deleteAccount` ditolak (password salah) → pesan dari `pesanError` tampil dan `logout` tidak dipanggil **[RF 2]**.

- [ ] **Step 2: Jalankan, pastikan gagal** — `npx jest __tests__/validators.test.ts __tests__/PrivacySecurity.test.tsx`.

- [ ] **Step 3: Implementasi.** Tambah validator dan method service. `PrivacySecurityScreen` dengan tiga bagian di `Card`: (1) "Ganti password" tiga `Input` secureTextEntry + tombol; (2) "Data saya": ringkasan teks apa yang disimpan (akun, foto scan, hasil scan, riwayat chat konsultasi) dan tombol `outline` "Hapus riwayat scan" (konfirmasi via `Alert.alert` dengan tombol Batal/Hapus; sukses → toast/`Alert` "Riwayat scan dihapus"); (3) "Zona berbahaya": tombol `danger` "Hapus akun" → `Alert.alert` konfirmasi → tampilkan `Input` password + tombol "Hapus akun permanen" yang memanggil `deleteAccount`, lalu `logout()`. Semua tombol `loading` selama request, dan tombol hapus tidak bisa ditekan dua kali. Daftarkan route `PrivacySecurity`.

- [ ] **Step 4: Jalankan, pastikan lolos** — test PASS, `npx tsc --noEmit` bersih.

- [ ] **Step 5: Commit** — `feat(mobile): layar Privasi & Keamanan (ganti password, hapus data, hapus akun)`.

---

### Task 7: Verifikasi dan dokumentasi

**Files:**
- Modify: `README.md` (tabel API), `services/api/README.md`, `docs/PLANNING.md`

- [ ] **Step 1: Jalankan seluruh verifikasi** — dari `services/api/`: `.venv/Scripts/python.exe scripts/smoke_test.py` (0 gagal). Dari `apps/mobile/`: `npx jest`, `npx tsc --noEmit`, `npm run lint`. Expected: semua lolos; catat angka assert smoke test terbaru.
- [ ] **Step 2: Update dokumen** — tambah 4 endpoint baru ke tabel API di `README.md` dan `services/api/README.md` (jumlah endpoint jadi 17); di `PLANNING.md` tambah item Fase 1 "Menu Profil: 5 screen berfungsi" bertanda `[x]` dan tulis angka assert smoke test yang baru.
- [ ] **Step 3: Cek manual di emulator** — `npm run android`, buka tiap menu Profil: ubah nama, ganti foto, ganti password lalu login ulang, hapus riwayat, hapus akun (dengan user uji, bukan `demo@blume.id`). Laporkan hasilnya apa adanya; langkah ini tidak bisa menggantikan test otomatis.
- [ ] **Step 4: Commit** — `docs: endpoint baru + status menu profil`.
