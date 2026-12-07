# Home Sections Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (dipilih: native, sama seperti plan Menu Profil).

**Goal:** Tambah hero Scan, aksi cepat, dan carousel dokter ke `HomeScreen` tanpa mengubah yang sudah ada.

**Architecture:** Tiga komponen presentasi baru di `src/components/home/`; `HomeScreen` memuat riwayat + dokter lalu merakitnya di satu ScrollView.

**Tech Stack:** React Native 0.87, React Navigation 7, Jest + react-test-renderer (`test-utils/rendererUtils.tsx`).

**Spec:** `docs/superpowers/specs/2026-12-02-home-sections-design.md`

## Global Constraints

- Tanpa dependency baru. Warna/spasi/font dari `src/utils/constants.ts`. Teks Bahasa Indonesia.
- Tab bawah, palet, dan layar lain tidak diubah.
- Stage file per task saja (`apps/mobile/src/utils/apiError.ts` dan `.vscode/` bukan bagian pekerjaan ini). Commit diakhiri `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Daftar dokter gagal dimuat → Home tetap tampil, bagian dokter tidak muncul, tanpa error.
2. Dokter tanpa harga/rating/avatar → kartu tetap tampil rapi, tanpa "Rp0"/"undefined".
3. Riwayat gagal dimuat tetapi dokter berhasil → pesan error riwayat tampil, bagian lain tetap ada.
4. Riwayat kosong → pesan kosong tampil dan kartu "Riwayat" tetap tidak crash saat di-tap.

---

### Task 1: `formatRupiah`

**Files:** Modify `apps/mobile/src/utils/formatters.ts`; Test `apps/mobile/__tests__/formatters.test.ts`

**Interfaces:** Produces `formatRupiah(value: number): string`.

- [ ] Tulis test: `formatRupiah(150000)` → `'Rp150.000'`, `formatRupiah(0)` → `'Rp0'`, `formatRupiah(1234567)` → `'Rp1.234.567'`. Jalankan, harus gagal (fungsi belum ada).
- [ ] Implement `formatRupiah` dengan pemisah ribuan manual (regex), tanpa `Intl`. Jalankan, harus lolos.
- [ ] Commit `feat(mobile): formatRupiah`.

### Task 2: Komponen + HomeScreen

**Files:** Create `apps/mobile/src/components/home/HomeHeroCard.tsx`, `HomeQuickActions.tsx`, `HomeDoctorCarousel.tsx`; Modify `apps/mobile/src/screens/home/HomeScreen.tsx`, `apps/mobile/test-utils/rendererUtils.tsx` (`render(element, options?)` meneruskan `createNodeMock`); Test `apps/mobile/__tests__/HomeScreen.test.tsx`

**Interfaces:**
- `HomeHeroCard({ onScan }: { onScan: () => void })`
- `HomeQuickActions({ onConsult, onHistory, onFaq }: { onConsult: () => void; onHistory: () => void; onFaq: () => void })`
- `HomeDoctorCarousel({ doctors, onChat, onSeeAll }: { doctors: Doctor[]; onChat: (d: Doctor) => void; onSeeAll: () => void })` — mengembalikan `null` bila `doctors` kosong; tiap kartu menampilkan `formatRupiah(price)` hanya jika `price` bertipe number dan rating hanya jika number.

- [ ] Tulis `HomeScreen.test.tsx` (mock `detectionService.getHistory`, `doctorService.getDoctors`; mock `useFocusEffect` dari `@react-navigation/native` agar memanggil efek sekali lewat `React.useEffect`; navigation palsu `{ navigate: jest.fn() }`):
  - menampilkan `Cek kondisi kulitmu dengan AI`; tekan `Scan Sekarang` → `navigate('ScanTab')`.
  - tekan `Konsultasi` (kartu aksi cepat) → `navigate('ConsultationTab', { screen: 'DoctorList' })`; tekan `FAQ` → `navigate('ProfileTab', { screen: 'Help' })`.
  - tekan `Riwayat` → `scrollTo` dipanggil pada ScrollView (pakai `createNodeMock`).
  - dokter tampil: nama, `Rp150.000`; tekan `Chat` → `navigate('ConsultationTab', { screen: 'ChatRoom', params: { doctorId, doctorName } })`; `Lihat semua` → `DoctorList`.
  - **[RF 1]** `getDoctors` ditolak → teks `Konsultasi dengan dokter` tidak ada, riwayat tetap tampil, tidak ada pesan error dokter.
  - **[RF 2]** dokter tanpa `price`/`rating`/`avatarUrl` → teks `Rp` dan `undefined` tidak muncul.
  - **[RF 3]** `getHistory` ditolak + dokter ok → pesan error riwayat tampil dan nama dokter tetap tampil.
  - **[RF 4]** riwayat kosong → `Belum ada riwayat` tampil; tekan `Riwayat` tidak melempar.
  - Jalankan, harus gagal (komponen belum ada).
- [ ] Implement tiga komponen (gaya: kartu hero `Colors.successText`, radius 24, ikon `leaf-outline` besar semi-transparan di sudut, tombol `Button` primary; aksi cepat tiga kartu rata dengan ikon di lingkaran; kartu dokter lebar 240, tombol `Button` kecil "Chat"). Implement `HomeScreen`: satu `ScrollView` dengan `RefreshControl` berisi hero, aksi cepat, judul + isi Riwayat Deteksi (loading/error/kosong/daftar tetap seperti sekarang; `onLayout` menyimpan `y` untuk `scrollTo`), lalu carousel dokter; `fetchDoctors` berjalan bersama `fetchHistory` (kegagalan dokter → `setDoctors([])`). Tombol back 2x tetap.
- [ ] Jalankan `npx jest` (semua suite lolos), `npx tsc --noEmit`, `npm run lint`.
- [ ] Commit `feat(mobile): Home — hero Scan, aksi cepat, carousel dokter`.
