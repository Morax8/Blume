# Home — bagian yang kurang (desain singkat)

Tanggal: 2026-12-02 · Status: disetujui lewat percakapan

## Intent

`HomeScreen` baru punya sapaan, tombol Scan, dan Riwayat Deteksi. Desain Stitch (proyek "Blume Skin Health App", layar Home) punya bagian lain yang belum ada di app. Tujuan: menambahkan bagian yang kurang, bukan mengubah yang sudah jalan.

## Tetap (tidak disentuh)

Tab bawah, latar hijau + sheet putih, sapaan, kartu riwayat (`DetectionHistoryCard`), refresh, loading, error, tombol back 2x.

## Ditambah (di dalam sheet; seluruh sheet jadi satu ScrollView)

1. **Kartu hero Scan** menggantikan tombol "Scan Sekarang" polos; aksi tetap ke `ScanTab`. Latar hijau tua (`Colors.successText`), ornamen daun dari ikon Ionicons (tidak ada `react-native-svg`, tanpa library baru), judul "Cek kondisi kulitmu dengan AI", tombol primary "Scan Sekarang", catatan "Skrining awal, bukan diagnosis".
2. **Aksi cepat**, 3 kartu satu baris: **Konsultasi** → `ConsultationTab/DoctorList`; **Riwayat** → scroll ke bagian Riwayat Deteksi; **FAQ** → `ProfileTab/Help`.
3. **Konsultasi dengan dokter**: kartu horizontal dari `GET /doctors` (maks 5): avatar, status online, nama, spesialisasi, rating, harga rupiah, tombol Chat → `ConsultationTab/ChatRoom {doctorId, doctorName}`. "Lihat semua" → `DoctorList`. Bila gagal dimuat atau kosong, bagian disembunyikan tanpa pesan error.

Urutan: hero, aksi cepat, Riwayat Deteksi, dokter.

## Non-goals

Tab Tracker, kartu Resep, Hydration Tracker, chip model, badge "Clinically Vetted", harga dolar, perubahan tab bawah atau palet. Semua teks Bahasa Indonesia, warna dari `Colors`.

## Approaches

- **A. Komponen terpisah + HomeScreen merakit (dipilih):** `HomeHeroCard`, `HomeQuickActions`, `HomeDoctorCarousel`. Mudah dites dan HomeScreen tidak membengkak.
- B. Semua inline di `HomeScreen`: lebih cepat tapi file jadi >450 baris dan sulit dites.

## Catatan

- `formatRupiah(n)` ditambah di `utils/formatters.ts` (format manual `Rp150.000`, tidak bergantung Intl).
- Dokter dimuat bersama riwayat saat layar fokus dan saat refresh.
