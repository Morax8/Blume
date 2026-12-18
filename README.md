# Blume

Aplikasi deteksi kondisi kulit berbasis **React Native (bare CLI, TypeScript)** + **FastAPI & Socket.IO** + **model deep learning hibrida ConvNeXt-Tiny & ViT-B/16 (22 kelas)**.

## Kelompok 9 — IF670L Cross Mobile Platform (UMN 2026)

| Nama | NIM | Peran |
|---|---|---|
| Aditya Zianur Rahman Setiadi | 00000128409 | Full Stack |
| Gerald Alfons Nathaniel Werdiyanto | 00000119185 | Full Stack |
| Citra Nandariani Intanputri | 00000076059 | UI/UX, Laporan |
| Alexa Zeta Yudhadinatha | 00000061034 | UI/UX, Frontend, Aset UI |

## Tautan Penting

- **Repository**: <https://github.com/Morax8/Blume>
- **Release APK (Signed Release v1.1.1)**: <https://github.com/Morax8/Blume/releases/download/v1.1.1/Blume-v1.1.1.apk>
- **Halaman Release**: <https://github.com/Morax8/Blume/releases/tag/v1.1.1>
- **Live Backend API (HTTPS)**: <https://157-20-97-13.sslip.io/health>

## Kredensial Demo (Akun Uji)

| Peran | Email | Password |
|---|---|---|
| Pasien (Demo) | `demo@blume.id` | `demo1234` |
| Dokter | `anindya@blume.id` | `dokter1234` |

*(Akun di atas adalah akun uji/seed untuk demo dan pengujian, bukan akun atau password asli anggota.)*

## Fitur Utama

- **Deteksi AI 22 Kelas Kondisi Kulit**: foto kamera (`react-native-vision-camera`) atau galeri, kompresi otomatis sebelum upload (`@bam.tech/react-native-image-resizer`), hasil prediksi, tingkat keyakinan, tingkat keparahan, deskripsi, dan rekomendasi.
- **Riwayat Pemindaian**: daftar riwayat tervirtualisasi (`FlatList`) dengan thumbnail ringan yang di-cache server (`/api/detection/thumb/:filename`) serta halaman detail.
- **Konsultasi & Booking Dokter**: slot 30 menit (hingga 24 jam, `00:00`–`24:00` WIB sesuai jadwal dokter) dengan pencegahan tabrakan slot (unique index + HTTP 409).
- **Chat Real-Time (Socket.IO)**: dibatasi pada jendela sesi booking yang aktif.
- **Portal Dokter**: jadwal praktik mingguan, tanggal tutup, detail janji temu, catatan konsultasi format **SOAP**, dan pusat notifikasi.
- **Faskes Terdekat**: pencarian fasilitas kesehatan berbasis GPS (`@react-native-community/geolocation`), filter radius 5/10/20/50 km, dan navigasi rute ke Google Maps.

## Struktur Monorepo

```text
Blume/
├── apps/mobile/          React Native app (Android + iOS)
├── services/api/         Backend FastAPI + python-socketio + SQLAlchemy (SQLite)
├── ml/                   Notebook pelatihan, generator artefak, checkpoint model
├── docs/                 Planning & dokumentasi deployment
└── scripts/              Script bantu
```

## Prasyarat

| Tool | Versi |
|---|---|
| Node.js | >= 22.11 |
| JDK | 17 atau 21 |
| Android SDK | platform 37, NDK 27.1 |
| Python | >= 3.11 |
| Git | terbaru |

## Menjalankan Proyek Secara Lokal

### 1. Clone repository

```bash
git clone https://github.com/Morax8/Blume.git
cd Blume
```

### 2. Backend API (`services/api`)

```bash
cd services/api
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 3000
```

Cek health: <http://localhost:3000/health>

Backend mendukung **2 mode**:

| Mode | Syarat | Perilaku |
|---|---|---|
| `demo` | tanpa `torch` / tanpa file `.pt` | prediksi dummy deterministik — seluruh alur tetap bisa dites |
| `real` | `pip install -r requirements-ml.txt` + `ml/models/best_skindex_v5_320.pt` | model hibrida asli (89,57% val acc, 22 kelas) |

Install PyTorch CPU-only (lebih hemat ruang):

```bash
pip install -r requirements-ml.txt --index-url https://download.pytorch.org/whl/cpu
```

### 3. Mobile App (`apps/mobile`)

```bash
cd apps/mobile
npm install
cp .env.example .env
```

Isi `apps/mobile/.env`:
- Untuk backend produksi HTTPS:
  ```env
  API_BASE_URL=https://157-20-97-13.sslip.io/api
  SOCKET_URL=https://157-20-97-13.sslip.io
  API_TIMEOUT=60000
  ```
- Untuk backend lokal di emulator Android (`10.0.2.2` = localhost host):
  ```env
  API_BASE_URL=http://10.0.2.2:3000/api
  SOCKET_URL=http://10.0.2.2:3000
  API_TIMEOUT=60000
  ```

Jalankan aplikasi atau pengujian:

```bash
npm run android           # jalankan di emulator / perangkat USB
npm test -- --runInBand   # jalankan 38 test suite (255 unit/component test)
npx tsc --noEmit          # pengecekan tipe TypeScript
```

### 4. Build Release APK (Android)

```bash
cd apps/mobile/android
./gradlew assembleRelease
# Output: apps/mobile/android/app/build/outputs/apk/release/app-release.apk
```

*(Untuk signing rilis produksi, letakkan keystore di `apps/mobile/android/app/` dan konfigurasi `apps/mobile/android/keystore.properties` yang diabaikan oleh `.gitignore`.)*

## Ringkasan Endpoint API

Base URL: `<HOST>/api` · Socket.IO: `<HOST>` (path `/socket.io`)

| Grup | Endpoint Utama |
|---|---|
| Health | `GET /health` |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET/PATCH /auth/profile`, `POST /auth/change-password`, `POST /auth/avatar`, `DELETE /auth/account` |
| Deteksi AI | `POST /detection`, `GET /detection/history`, `GET /detection/thumb/:filename`, `GET/DELETE /detection/:id`, `DELETE /detection` |
| Dokter & Booking | `GET /doctors`, `GET /doctors/:id`, `GET /doctors/:id/slots`, `POST/GET /appointments`, `PATCH /appointments/:id/cancel` |
| Chat Real-Time | `POST /chat/rooms`, `GET /chat/:roomId/messages`, Socket events: `joinRoom`, `leaveRoom`, `sendMessage` -> `receiveMessage` |
| Portal Dokter | `GET/PUT /doctor/schedule`, `POST/DELETE /doctor/closures`, `GET /doctor/appointments`, `PUT/POST /doctor/appointments/:id/note` |
| Notifikasi | `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `POST /notifications/read-all` |
| Faskes Terdekat | `GET /facilities/nearby` |

## Dokumentasi Tambahan

- [`docs/PLANNING.md`](docs/PLANNING.md) — roadmap, keputusan stack, risiko
- [`docs/DEPLOY.md`](docs/DEPLOY.md) — panduan deployment backend
- [`services/api/README.md`](services/api/README.md) — detail backend

## Lisensi

Proyek akademik — Universitas Multimedia Nusantara (Semester 5, mata kuliah IF670L Cross Mobile Platform).
