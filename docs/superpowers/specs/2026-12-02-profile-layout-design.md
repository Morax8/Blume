# Profil — layout baru ala Stitch (desain singkat)

Tanggal: 2026-12-02 · Status: disetujui lewat percakapan

## Intent
`ProfileScreen` baru berisi avatar kecil, satu kartu 5 menu, dan tombol Keluar. Desain Stitch (layar Profile) punya kartu identitas, baris statistik, dan menu berkelompok. Tujuan: ubah layout dan tambah yang kurang, tanpa mengubah tab bawah, palet, route, atau layar tujuan menu.

## Berubah / ditambah
1. Kartu identitas: avatar besar bercincin hijau, nama, email, tombol "Edit Profil".
2. Tiga statistik dari riwayat deteksi (dihitung di app): Total Scan, 7 Hari Terakhir, Streak (hari berturut-turut ada scan). Riwayat gagal dimuat → tampil "-".
3. Menu berkelompok dengan subteks: **Akun** (Edit Profil, Dokter Konsultasi → `ConsultationTab/DoctorList`), **Pengingat** (Notifikasi dengan saklar pengingat scan; ketuk baris → layar Notifikasi), **Dukungan & Privasi** (Privasi & Keamanan, Bantuan, Tentang Blume).
4. Keluar menjadi tombol teks merah berikon; versi tetap di bawah.

## Non-goals
Badge "Verified Patient", tipe kulit, Skin Concerns, Prescription Delivery, klaim HIPAA, Export Medical Summary (butuh endpoint backend; ditunda).

## Approaches
- **A. Komponen kecil + util `computeScanStats` (dipilih):** mudah dites, ProfileScreen tidak membengkak.
- B. Semua inline di ProfileScreen: lebih cepat, sulit dites.

## Catatan
Saklar memakai `scanReminder` dari `notificationPrefs` (sama dengan layar Notifikasi). Streak dihitung dengan tanggal lokal; bila hari ini belum scan tetapi kemarin ya, streak tetap berjalan.
