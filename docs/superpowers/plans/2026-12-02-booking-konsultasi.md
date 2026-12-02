# Booking Konsultasi + Jendela Sesi Chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (native, sama seperti plan sebelumnya). Steps pakai checkbox (`- [ ]`).

**Goal:** User memesan tanggal + jam konsultasi dengan dokter; chat hanya bisa dikirim pada jam booking (30 menit), dijaga di backend.

**Architecture:** Backend FastAPI mendapat model `Appointment` dan modul `app/booking.py` (aturan slot, fase, jam sekarang yang bisa di-patch tes). Router baru `appointments` + endpoint slot di `doctors`; chat (HTTP + socket) memeriksa kepemilikan room dan booking aktif. Mobile menambah layar Booking dan Jadwal Saya, merombak `DoctorCard`, dan mengunci `ChatRoomScreen` di luar sesi.

**Tech Stack:** FastAPI, SQLAlchemy 2, python-socketio, httpx smoke test (`services/api/scripts/smoke_test.py`); React Native 0.87, React Navigation 7, Jest + react-test-renderer (`apps/mobile/test-utils/rendererUtils.tsx`).

**Spec:** `docs/superpowers/specs/2026-12-02-booking-konsultasi-design.md`

## Global Constraints

- Branch kerja `feat/booking`, dipotong dari `feat/profile-layout`. Tanpa dependency baru. Teks Bahasa Indonesia; warna/spasi/font dari `src/utils/constants.ts`. Tab bawah, palet, dan layar lain tidak diubah (kecuali yang disebut di task).
- Jam praktik: slot mulai 09:00–16:30 WIB (UTC+7 tetap), durasi 30 menit, booking maksimal hari ini + 6 hari. Catatan ≤ 500 karakter; pesan chat ≤ 2000 karakter. Waktu disimpan UTC naive (seperti model lain), diserialisasi lewat `schemas.iso`.
- Stage file per task saja (`apps/mobile/src/utils/apiError.ts` dan `.vscode/` bukan bagian pekerjaan ini). **Commit TANPA baris Co-Authored-By** (user minta dihapus).
- Verifikasi akhir tiap sisi: backend `PYTHONIOENCODING=utf-8 .venv/Scripts/python.exe scripts/smoke_test.py` (di `services/api`) 0 gagal; mobile `npx jest`, `npx tsc --noEmit`, `npm run lint` (di `apps/mobile`) bersih.

## Review Focus

1. Slot sudah dipesan orang lain → 409 "Slot sudah dipesan"; UI menampilkan pesan dan memuat ulang slot (Task 2, 6).
2. `startsAt` di masa lalu, bukan batas 30 menit, di luar 09:00–16:30 WIB, atau > 6 hari ke depan → ditolak, tidak ada booking tersimpan (Task 2).
3. Room/booking milik user lain: `joinRoom`, `sendMessage`, `GET messages`, `DELETE appointment` ditolak (Task 2, 3).
4. Kirim pesan sebelum sesi mulai / setelah selesai / booking dibatalkan → ditolak server, tidak tersimpan; di UI teks input tidak hilang (Task 3, 8).
5. Batas hari WIB: slot 16:30 WIB dan tanggal yang ditampilkan di perangkat berzona waktu lain tetap tanggal WIB (Task 1, 4).

---

### Task 1: Model Appointment, aturan booking, endpoint slot

**Files:** Create `services/api/app/booking.py`; Modify `services/api/app/models.py`, `services/api/app/schemas.py`, `services/api/app/routers/doctors.py`, `services/api/scripts/smoke_test.py`; Commit spec + plan ini juga.

**Interfaces:**
- Produces `booking.py`: `SLOT_MINUTES = 30`; `now_utc() -> datetime` (naive UTC, **dipanggil lewat modul** `booking.now_utc()` agar tes bisa mem-patch); `wib_day_slots(day: date) -> list[datetime]` (UTC naive, 09:00..16:30 WIB); `slot_error(starts_at: datetime, now: datetime) -> str | None` (None bila valid; pesan Indonesia untuk: bukan batas slot / di luar jam praktik / sudah lewat / lebih dari 6 hari WIB ke depan); `phase_of(starts_at, status, now) -> 'upcoming'|'active'|'finished'|'cancelled'`; `ends_at(starts_at) -> datetime`; `today_wib(now) -> date`.
- Produces model `Appointment(id, user_id→users cascade, doctor_id→doctors cascade, starts_at DateTime, note Text nullable, status String(12) default 'booked', created_at)` dengan indeks (doctor_id, starts_at); `User.appointments` relationship `cascade="all, delete-orphan"`.
- Produces schemas `SlotOut(startsAt: str, available: bool)`, `AppointmentCreate(doctorId: str, startsAt: datetime, note: str | None = Field(None, max_length=500))`, `AppointmentOut(id, doctorId, doctor: DoctorOut, startsAt, endsAt, note, status, phase, serverNow)`.
- Produces `GET /api/doctors/{doctor_id}/slots?date=YYYY-MM-DD` → `list[SlotOut]`; 404 dokter; 400 "Tanggal di luar rentang" bila di luar hari ini..+6 (WIB); `available` = belum lewat **dan** belum diambil booking `booked`.

- [ ] Buat branch `feat/booking`; tambah bagian **[22] GET /api/doctors/{id}/slots** di smoke test: tanggal hari ini+1 → 16 slot, slot pertama 09:00 WIB (= 02:00Z), semua `available` true; tanggal kemarin dan hari ini+7 → 400; dokter palsu → 404; tanpa token → 401. Jalankan, harus gagal (404/route belum ada).
- [ ] Implement `booking.py`, model, schemas, dan route slots (route `/{doctor_id}/slots` ditaruh sebelum/aman dari `/{doctor_id}`). Jalankan smoke test, [22] lolos dan bagian lama tetap lolos.
- [ ] Commit `feat(api): model Appointment + endpoint slot dokter` (sertakan spec dan plan).

### Task 2: Router appointments (buat, daftar, detail, batal)

**Files:** Create `services/api/app/routers/appointments.py`; Modify `services/api/app/main.py` (include router), `services/api/app/routers/auth.py` (hapus akun: appointments ikut terhapus lewat cascade — verifikasi saja), `services/api/scripts/smoke_test.py`.

**Interfaces:** Consumes `booking.*`, `AppointmentCreate`, `AppointmentOut`. Produces:
- `POST /api/appointments` → 201 `AppointmentOut`; 404 dokter; 400 dengan pesan `slot_error`; 409 "Slot sudah dipesan" (slot yang sama sudah `booked` oleh siapa pun; dibatalkan boleh dipesan ulang).
- `GET /api/appointments` → list milik user urut `startsAt` naik; `GET /api/appointments/{id}` → satu item (404 bila bukan milik user).
- `DELETE /api/appointments/{id}` → `{"success": true}`; hanya fase `upcoming` (selain itu 400 "Sesi sudah dimulai atau selesai"); bukan milik → 404. Mengubah `status` jadi `cancelled` (bukan hapus).
- `AppointmentOut.phase` dan `serverNow` dihitung dari `booking.now_utc()` saat request.

- [ ] Smoke **[23]** (patch jam: `booking.now_utc = lambda: FIXED` di awal bagian dan kembalikan di akhir): buat booking sah → 201 dengan `phase=upcoming`, `endsAt` = +30 menit; slot yang sama dari user lain → 409; masa lalu / menit 15 / jam 08:30 / jam 17:00 / hari ke-8 → 400 dan `GET /appointments` tidak bertambah; catatan 501 karakter → 422; list hanya milik sendiri; user lain `GET/DELETE` id itu → 404; batal → `phase=cancelled`, slot lagi `available` di endpoint slots, dan bisa dipesan user lain; batal setelah jam mulai (geser patch jam) → 400. Harus gagal dulu.
- [ ] Implement router + daftarkan di `main.py`. Smoke test lolos penuh.
- [ ] Commit `feat(api): booking konsultasi (buat, daftar, batal)`.

### Task 3: Chat dijaga booking (HTTP + socket)

**Files:** Modify `services/api/app/routers/chat.py`, `services/api/app/sockets.py`, `services/api/scripts/smoke_test.py`, `services/api/README.md`.

**Interfaces:** Consumes `booking.active_appointment(db, user_id, doctor_id, now) -> Appointment | None` (tambahkan di `booking.py`: booking `booked` dengan `starts_at <= now < ends_at`) dan `booking.has_booking(db, user_id, doctor_id) -> bool` (ada booking `booked` apa pun). Produces:
- `POST /api/chat/rooms`: 403 "Booking dulu untuk konsultasi" bila `has_booking` false.
- Socket `joinRoom` / `sendMessage`: tolak bila room tidak ada atau `room.user_id != user_id`; `sendMessage` juga wajib `active_appointment` dan `content` ≤ 2000. Handler mengembalikan ack `{"ok": True}` atau `{"ok": False, "error": "<kode>"}` dengan kode `room_tidak_valid | sesi_belum_dibuka_atau_selesai | pesan_terlalu_panjang | pesan_kosong`; pesan ditolak tidak disimpan.
- `GET /api/chat/{room}/messages` tidak berubah (riwayat tetap terbaca setelah sesi).

- [ ] Ubah smoke **[15]–[17]** lama: buat user/booking dulu, patch jam ke dalam sesi, kirim lewat `sio.call("sendMessage", ..., timeout=10)` untuk membaca ack. Tambah **[24]**: room tanpa booking → 403; user lain `joinRoom`+`sendMessage` ke room korban → ack ditolak dan `GET messages` korban tetap kosong; sebelum jam mulai dan setelah selesai → ditolak; booking dibatalkan → ditolak; 2001 karakter → ditolak; setelah selesai `GET messages` masih memuat pesan sesi. Harus gagal dulu.
- [ ] Implement. Smoke test lolos penuh (0 gagal).
- [ ] Update `services/api/README.md` (tabel endpoint, bagian socket/ack) dan commit `feat(api): chat dijaga booking dan kepemilikan room`.

### Task 4: Tipe, service, dan util waktu WIB (mobile)

**Files:** Create `apps/mobile/src/utils/wib.ts`, `apps/mobile/src/services/appointmentService.ts`, `apps/mobile/__tests__/wib.test.ts`; Modify `apps/mobile/src/types/user.ts` (tambah `Appointment`, `AppointmentPhase`, `Slot`), `apps/mobile/src/types/navigation.ts`.

**Interfaces:**
- `wib.ts`: `wibDateKey(d: Date): string` ('YYYY-MM-DD' tanggal WIB); `nextSevenDays(now: Date): Array<{ key: string; weekday: string; day: number; month: string }>` (hari ini..+6, label Indonesia: `Sen/Sel/Rab/Kam/Jum/Sab/Min`, `Jan..Des`); `formatWibTime(iso: string): string` ('09:00'); `formatWibDate(iso: string): string` ('Sen, 3 Des 2026'). Semua memakai pergeseran +7 jam dan `getUTC*`, tidak bergantung zona perangkat.
- `appointmentService`: `getSlots(doctorId, dateKey): Promise<Slot[]>`, `create({doctorId, startsAt, note?}): Promise<Appointment>`, `list(): Promise<Appointment[]>`, `get(id): Promise<Appointment>`, `cancel(id): Promise<void>`.
- Types: `Slot {startsAt: string; available: boolean}`; `Appointment {id; doctorId; doctor: Doctor; startsAt; endsAt; note?: string|null; status: string; phase: AppointmentPhase; serverNow: string}`.
- Navigation: tambah ke `ConsultationStackParamList` hanya `Booking: {doctorId: string; doctorName: string}` dan `MyAppointments: undefined`. `ChatRoom` baru mendapat `appointmentId` di Task 8 (sampai itu param lama tetap).

- [ ] Tes `wib.test.ts`: `2026-12-10T17:30:00Z` (= 11 Des 00:30 WIB) → `wibDateKey` '2026-12-11' dan `formatWibDate` memuat 'Jum, 11 Des 2026'; `formatWibTime('2026-12-10T02:00:00Z')` = '09:00'; `nextSevenDays` panjang 7, elemen pertama = tanggal WIB hari ini; hasil sama saat `process.env.TZ` berbeda tidak diasumsikan (fungsi tidak memakai getter lokal). Harus gagal dulu, lalu implement dan lolos.
- [ ] `npx jest`, `npx tsc --noEmit`, `npm run lint` bersih. Commit `feat(mobile): util WIB, appointmentService, tipe booking`.

### Task 5: Kartu dokter gaya Home + DoctorList + Home carousel

**Files:** Modify `apps/mobile/src/components/cards/DoctorCard.tsx`, `apps/mobile/src/screens/consultation/DoctorListScreen.tsx`, `apps/mobile/src/screens/home/HomeScreen.tsx`, `apps/mobile/src/screens/home/HistoryDetailScreen.tsx` (tombol konsultasi: ganti navigasi langsung ke `ChatRoom` menjadi `ConsultationTab/DoctorList`), `apps/mobile/src/components/home/HomeDoctorCarousel.tsx`; Test `apps/mobile/__tests__/DoctorList.test.tsx`, ubah `HomeScreen.test.tsx`.

**Interfaces:** `DoctorCard({doctor, onPress})` tetap; isi gaya kartu carousel Home (avatar bulat 56, titik status + nama + spesialisasi, rating, `formatRupiah(price)` hanya bila number, tombol `Button` secondary **"Booking"**), full-width. `DoctorListScreen` mendapat tombol teks "Jadwal Saya" di sheet atas → `navigate('MyAppointments')`; tap kartu/tombol → `navigate('Booking', {doctorId, doctorName})`. Carousel Home: tombol "Chat" → "Booking"; `HomeScreen` mengarahkan ke `ConsultationTab` `{screen:'Booking', params:{doctorId, doctorName}}`.

- [ ] Tes `DoctorList.test.tsx` (mock `doctorService`): nama + `Rp150.000` tampil; tekan `Booking` → `navigate('Booking', {doctorId:'dr1', doctorName:'…'})`; tekan `Jadwal Saya` → `navigate('MyAppointments')`; dokter tanpa harga/rating tidak menampilkan `Rp`/`undefined`; pencarian menyaring. Ubah tes Home: tombol dokter bernama `Booking` dengan target baru. Harus gagal dulu.
- [ ] Implement; `npx jest`, `npx tsc --noEmit`, `npm run lint` bersih (navigasi ke `Booking`/`MyAppointments` memakai tipe dari Task 4; layarnya didaftarkan di Task 6/7). Commit `feat(mobile): daftar dokter bergaya Home + arahkan ke Booking`.

### Task 6: BookingScreen

**Files:** Create `apps/mobile/src/screens/consultation/BookingScreen.tsx`; Modify `apps/mobile/src/navigation/MainTabNavigator.tsx` (daftarkan route `Booking`); Test `apps/mobile/__tests__/Booking.test.tsx`.

**Interfaces:** Consumes `nextSevenDays`, `formatWibTime`, `formatWibDate`, `wibDateKey`, `appointmentService.getSlots/create`, `doctorService.getDoctorById` (untuk harga; boleh memakai harga dari param bila ada — gunakan `getDoctorById`). Layar: judul `Booking Konsultasi` + nama dokter; baris tanggal 7 hari (pilihan awal hari ini); grid slot (slot `available:false` nonaktif); `TextInput` catatan (testID `booking-note`, maks 500); ringkasan "Dokter · tanggal · jam · harga"; tombol `Konfirmasi Booking` nonaktif sampai slot dipilih. Sukses → `navigate('MyAppointments')`. Gagal 409 → pesan error + muat ulang slot + pilihan slot dikosongkan; gagal lain → `pesanError`.

- [ ] Tes (mock service): slot ter-load untuk tanggal hari ini; slot `available:false` tidak bisa dipilih; Konfirmasi nonaktif sebelum slot dipilih; pilih slot + isi catatan → `create` dipanggil dengan `{doctorId, startsAt, note}` lalu `navigate('MyAppointments')`; **[RF 1]** `create` ditolak 409 → pesan "Slot sudah dipesan" tampil, `getSlots` dipanggil lagi, tombol kembali nonaktif; ganti tanggal memanggil `getSlots` dengan key tanggal baru; `getSlots` gagal → pesan error tanpa crash. Harus gagal dulu, lalu implement dan daftarkan route.
- [ ] jest + tsc + lint bersih. Commit `feat(mobile): layar Booking konsultasi`.

### Task 7: MyAppointmentsScreen (Jadwal Saya)

**Files:** Create `apps/mobile/src/screens/consultation/MyAppointmentsScreen.tsx`; Modify `apps/mobile/src/navigation/MainTabNavigator.tsx` (daftarkan route `MyAppointments`); Test `apps/mobile/__tests__/MyAppointments.test.tsx`.

**Interfaces:** Memuat `appointmentService.list()` saat fokus + tarik-refresh; kartu per booking: nama dokter, `formatWibDate` + `formatWibTime` ("09:00–09:30 WIB"), chip fase (`Akan datang | Sedang berlangsung | Selesai | Dibatalkan`). Aksi: `upcoming` → `Batalkan` (konfirmasi `Alert`, lalu `cancel` dan muat ulang); `active` → `Masuk Chat` → `navigate('ChatRoom', {doctorId, doctorName, appointmentId})`; `finished` → `Lihat Riwayat` (rute sama). Kosong → "Belum ada jadwal. Booking dokter dari daftar dokter." + tombol ke `DoctorList`. Fase dihitung ulang tiap 30 detik dari `serverNow` (selisih offset terhadap jam perangkat disimpan sekali per muat).

- [ ] Tes (mock service + fake timers): empat fase menampilkan chip dan aksi yang benar (`Masuk Chat` hanya di `active`, `Batalkan` hanya di `upcoming`); tekan `Masuk Chat` → navigate ChatRoom dengan `appointmentId`; `Batalkan` memanggil `cancel` setelah konfirmasi dan memuat ulang; daftar kosong menampilkan pesan; gagal muat → pesan error; **[RF 5]** booking `2026-12-10T17:30:00Z` ditampilkan tanggal "Jum, 11 Des 2026" (WIB) walau `TZ` perangkat berbeda. Harus gagal dulu, lalu implement.
- [ ] jest + tsc + lint bersih. Commit `feat(mobile): layar Jadwal Saya`.

### Task 8: ChatRoom dikunci di luar sesi

**Files:** Modify `apps/mobile/src/screens/consultation/ChatRoomScreen.tsx`, `apps/mobile/src/types/navigation.ts` (`ChatRoom: {doctorId: string; doctorName?: string; appointmentId: string}`), `apps/mobile/src/services/socketService.ts` (`sendMessage(payload): Promise<{ok: boolean; error?: string}>` memakai ack `emit(..., cb)` dengan timeout 8 detik → `{ok:false, error:'timeout'}`; bila socket belum terhubung → `{ok:false, error:'offline'}`), Create `apps/mobile/__tests__/ChatRoom.test.tsx`.

**Interfaces:** Consumes `appointmentService.get(appointmentId)` → fase + `startsAt`; param route `appointmentId`. Banner di atas input: `upcoming` → `Sesi dibuka pukul HH:mm WIB`; `finished` → `Sesi selesai. Riwayat tetap bisa dibaca.`; `cancelled` → `Booking dibatalkan.`; `active` → input aktif. Fase dihitung ulang tiap 15 detik (offset `serverNow`). `handleSend`: kirim lewat ack; sukses → kosongkan input; gagal → input **tidak** dikosongkan dan tampil pesan di bawah input (`offline` → "Koneksi terputus, coba lagi."; `sesi_belum_dibuka_atau_selesai` → muat ulang fase; lainnya → "Pesan gagal dikirim."). `connect_error` tidak lagi mengganti seluruh layar: tampil strip "Koneksi terputus. Menyambung ulang…" dan chat tetap terlihat; saat socket `connect` ulang, muat ulang riwayat dan hapus duplikat berdasarkan `id`.

- [ ] Tes (mock `chatService`, `socketService`, `appointmentService`; tekan lewat `rendererUtils`): fase `upcoming`/`finished`/`cancelled` → input terkunci + banner yang sesuai, riwayat tetap tampil; `active` → kirim sukses mengosongkan input dan memanggil `sendMessage({roomId, content})`; **[RF 4]** ack `{ok:false}` → teks tetap di input dan pesan error tampil; pesan masuk duplikat (id sama) tidak muncul dua kali; `connect_error` → strip tampil dan daftar pesan tidak hilang. Harus gagal dulu, lalu implement.
- [ ] jest + tsc + lint bersih. Commit `feat(mobile): chat terkunci di luar jendela sesi + ack kirim pesan`.

### Task 9: Dokumentasi dan verifikasi akhir

**Files:** Modify `README.md`, `docs/PLANNING.md` (catat fitur booking + jumlah assert smoke test), `services/api/README.md` bila belum.

- [ ] Jalankan penuh: smoke test backend (0 gagal), `npx jest`, `npx tsc --noEmit`, `npm run lint`. Cek manual di emulator (setelah Metro `--reset-cache`): booking slot terdekat → Jadwal Saya → Masuk Chat saat sesi berjalan, kirim pesan, lihat terkunci setelah selesai.
- [ ] Commit `docs: booking konsultasi (README, PLANNING)`.
