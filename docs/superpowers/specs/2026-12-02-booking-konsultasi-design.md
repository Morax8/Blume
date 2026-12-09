# Booking konsultasi + jendela sesi chat (desain)

Tanggal: 2026-12-02 · Status: menunggu persetujuan

## Intent

Konsultasi sekarang: tap dokter → langsung masuk chat kapan saja, tanpa jadwal, dan backend tidak mengecek siapa boleh masuk room. Tujuan: alurnya seperti konsultasi sungguhan. User **memilih dokter, memesan tanggal dan jam, lalu chat hanya terbuka pada jam pesanan selama 30 menit**. Sekaligus daftar dokter dibuat sama gayanya dengan kartu dokter di Home.

## Goals

- Daftar dokter memakai gaya kartu Home (avatar bulat, titik status, rating, harga, tombol "Booking"), full-width vertikal.
- Layar Booking: pilih tanggal (hari ini + 6 hari), pilih slot 30 menit, ringkasan harga, catatan keluhan opsional, konfirmasi.
- Layar "Jadwal Saya": daftar booking dengan status (Akan datang / Sedang berlangsung / Selesai / Dibatalkan), tombol Batalkan (sebelum mulai), tombol Masuk Chat (hanya saat sesi berlangsung), Lihat Riwayat (setelah selesai).
- Chat room: input aktif hanya saat sesi berlangsung; di luar itu input terkunci dengan banner ("Dibuka 10:00" / "Sesi selesai"), riwayat tetap terbaca.
- Server adalah penentu waktu: aturan sesi dicek di backend, bukan hanya di UI.

## Non-goals

Pembayaran (harga hanya ditampilkan), akun/sisi dokter (opsi B, ditunda; lihat memori proyek), push/pengingat, reschedule (batalkan lalu booking ulang), lampiran hasil scan, zona waktu selain WIB.

## Approaches

- **A. `Appointment` sebagai model backend yang menjaga chat (dipilih).** Slot, booking, dan izin chat dicek server. Menutup bug socket (siapa pun bisa join/kirim ke room orang lain) dan siap disambung ke sisi dokter nanti.
- B. Jadwal hanya di UI, chat tetap terbuka bagi server. Cepat, tetapi sesi bisa dilewati dengan memanggil API langsung dan bug socket tetap ada. Ditolak.

## Keputusan (dari percakapan)

- Chat memakai **jendela sesi**: terbuka tepat pada jam booking, 30 menit, lalu hanya-baca.
- Slot hari ini mulai dari batas 30 menit berikutnya, supaya demo mudah.

## Rancangan

**Backend (FastAPI)**

- Model `Appointment`: `id, user_id, doctor_id, starts_at (UTC), note, status ('booked'|'cancelled'), created_at`. Hapus ikut user (cascade). Unik pada (doctor_id, starts_at) untuk yang tidak dibatalkan.
- Jam praktik tetap 09:00–16:30 (mulai slot) tiap hari, WIB (UTC+7, tanpa DST). Slot 30 menit. `endsAt = startsAt + 30 menit`.
- `GET /api/doctors/{id}/slots?date=YYYY-MM-DD` → `[{startsAt, available}]` (hanya tanggal hari ini..+6; slot lampau tidak tersedia).
- `POST /api/appointments {doctorId, startsAt, note?}` → validasi: dokter ada, `startsAt` tepat di batas slot dan jam praktik, di masa depan dan ≤ 7 hari, slot belum terisi (409 "Slot sudah dipesan"), catatan ≤ 500 karakter.
- `GET /api/appointments` → milik user, urut `startsAt`; tiap item membawa `phase` hitung server: `upcoming | active | finished | cancelled`, `doctor` ringkas, `startsAt`, `endsAt`, `serverNow`.
- `DELETE /api/appointments/{id}` → batalkan hanya bila `upcoming` (bukan milik user → 404).
- `POST /api/chat/rooms` hanya untuk user yang punya booking tidak dibatalkan dengan dokter itu (selain itu 403 "Booking dulu untuk konsultasi").
- Socket `joinRoom`: cek `room.user_id == user_id`. `sendMessage`: cek kepemilikan room **dan** ada booking `active` untuk user+dokter; kalau tidak, balas ack `{ok:false, error}` dan tidak menyimpan. Pesan > 2000 karakter ditolak. `GET /chat/{room}/messages` tetap boleh setelah sesi (riwayat).
- Seed dokter tidak berubah. Tes: bagian baru di `scripts/smoke_test.py` (validasi slot, tabrakan, batal, gating chat, join room orang lain ditolak).

**Mobile**

- Route baru di `ConsultationStack`: `Booking {doctorId, doctorName}`, `MyAppointments`. `DoctorList` mendapat tombol "Jadwal Saya".
- `DoctorCard` dirombak ke gaya Home; tombol "Booking" → `Booking`. Carousel dokter di Home: tombol "Chat" jadi "Booking" (tidak lagi langsung ke ChatRoom).
- `appointmentService` (slots, create, list, cancel); `ChatRoomScreen` menerima `appointmentId`, menampilkan banner sesuai fase dan menonaktifkan input; kirim pesan memakai ack, gagal → pesan error di bawah input (input tidak dikosongkan).
- Tampilan waktu selalu WIB lewat util kecil (tanpa library baru). Fase di UI dihitung ulang dengan timer ringan dari `serverNow`.

## Calls yang gue ambil (silakan koreksi)

Jam praktik 09:00–16:30 untuk semua dokter; WIB tetap; batas 7 hari; catatan ≤ 500 dan pesan ≤ 2000 karakter; satu dokter tidak bisa dipesan dua orang pada slot sama; user boleh punya beberapa booking dengan dokter yang sama.

## Diserahkan ke pembangun

Detail gaya visual kartu/slot dari token `Colors`; teks Bahasa Indonesia; urutan pengerjaan (backend dulu, lalu mobile).
