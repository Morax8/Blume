# Blume API (FastAPI + Socket.IO)

Backend untuk aplikasi React Native **Blume** (deteksi kondisi kulit 22 kelas + konsultasi dokter + portal dokter + notifikasi + faskes terdekat). Satu proses ASGI melayani HTTP (`/api`, `/uploads`, `/health`) dan Socket.IO (`/socket.io`) di port **3000**.

- **Produksi (VPS IDCloudHost HTTPS)**: <https://157-20-97-13.sslip.io/health>
- **Panduan deploy**: [`docs/DEPLOY.md`](../../docs/DEPLOY.md)

## Install

Butuh Python 3.11+. Dari folder `services/api`:

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # JWT_SECRET wajib diganti di produksi
```

## Menjalankan Secara Lokal

```bash
uvicorn app.main:app --host 0.0.0.0 --port 3000 --reload
```

### Mode demo (default)

Tanpa `torch`/`torchvision` atau file `.pt`, prediksi memakai generator dummy deterministik. Semua endpoint tetap dapat diuji end-to-end (`"modelMode": "demo"` pada `GET /health`).

### Mode real (model PyTorch 22 kelas)

1. Install dependency ML CPU-only:
   ```bash
   pip install -r requirements-ml.txt --index-url https://download.pytorch.org/whl/cpu
   ```
2. Letakkan checkpoint `best_skindex_v5_320.pt` (±460 MB, gitignored) sesuai `MODEL_PATH` pada `.env`.
3. Set `WARM_MODEL=1` lalu jalankan ulang uvicorn (`"modelMode": "real"` pada `GET /health`).

## Ringkasan Endpoint

Semua endpoint HTTP berada di prefix `/api` kecuali `/health` dan `/uploads`. Response menggunakan **camelCase**, error menggunakan `{"detail": "..."}`. Endpoint terproteksi memerlukan header `Authorization: Bearer <token>`.

| Grup | Endpoint |
|---|---|
| Health | `GET /health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET/PATCH /api/auth/profile`, `POST /api/auth/change-password`, `POST /api/auth/avatar`, `DELETE /api/auth/account` |
| Deteksi AI | `POST /api/detection`, `GET /api/detection/history`, `GET /api/detection/thumb/{filename}` (cache JPEG 160×160), `GET/DELETE /api/detection/{id}`, `DELETE /api/detection` |
| Dokter | `GET /api/doctors`, `GET /api/doctors/{id}`, `GET /api/doctors/{id}/slots?date=YYYY-MM-DD` |
| Appointments | `POST /api/appointments`, `GET /api/appointments`, `GET /api/appointments/{id}`, `DELETE /api/appointments/{id}` |
| Chat | `POST /api/chat/rooms`, `GET /api/chat/{roomId}/messages` |
| Portal Dokter | `GET/PUT /api/doctor/schedule`, `POST/DELETE /api/doctor/closures`, `GET /api/doctor/appointments`, `GET /api/doctor/appointments/{id}`, `PUT/POST /api/doctor/appointments/{id}/note`, `GET /api/doctor/chat/rooms` |
| Notifikasi | `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/{id}/read`, `POST /api/notifications/read-all` |
| Faskes Terdekat | `GET /api/facilities/nearby?lat=...&lng=...&radius_km=...` |

Dokumentasi interaktif Swagger: `http://localhost:3000/docs`.

## Socket.IO (Chat Real-Time)

Path: **`/socket.io`** (bukan di bawah `/api`). Autentikasi memakai JWT pada `auth: { token }`.

| Event | Arah | Data |
|---|---|---|
| `joinRoom` | client → server | `{roomId}` (hanya pemilik room) |
| `leaveRoom` | client → server | `{roomId}` |
| `sendMessage` | client → server | `{roomId, content}` (hanya saat fase booking `active`, maks 2000 karakter) |
| `receiveMessage` | server → client | `{id, roomId, senderId, content, createdAt, status}` |

## Verifikasi

```bash
# Verifikasi end-to-end ke server aktif (21 pemeriksaan)
.venv/Scripts/python.exe scripts/verify_modal.py https://157-20-97-13.sslip.io

# Verifikasi model PyTorch mode real di lokal
.venv/Scripts/python.exe scripts/verify_real_mode.py
```

## Struktur Direktori

```text
services/api/
├─ app/
│  ├─ config.py         # settings (.env)
│  ├─ database.py       # SQLAlchemy engine, SessionLocal, get_db
│  ├─ models.py         # 11 tabel ORM (users..notifications + facilities)
│  ├─ schemas.py        # Pydantic camelCase
│  ├─ security.py       # PBKDF2-HMAC-SHA256 + JWT HS256
│  ├─ deps.py           # get_current_user, role guards, public_base_url
│  ├─ booking.py        # logika slot 30 menit & fase sesi
│  ├─ notify.py         # helper notifikasi in-app
│  ├─ migrations.py     # migrasi kolom ringan
│  ├─ seed.py           # seed user demo, 5 dokter, 24 faskes (idempotent)
│  ├─ sockets.py        # Socket.IO AsyncServer + event handlers
│  ├─ main.py           # entry point ASGI (FastAPI + Socket.IO)
│  ├─ ml/               # architecture.py, inference.py, artifacts/
│  └─ routers/          # auth, detection, doctors, appointments, chat, doctor_portal, notifications, facilities
├─ scripts/             # verify_modal.py, verify_real_mode.py, smoke_test.py
├─ requirements.txt
├─ requirements-ml.txt
└─ .env.example
```
