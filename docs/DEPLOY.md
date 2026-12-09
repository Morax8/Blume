# Deploy backend Blume ke Modal

Backend produksi berjalan di **Modal** (serverless container), bukan Oracle VM.
Alasannya: kapasitas Oracle A1 Flex selalu penuh saat provisioning, sedangkan
Modal tidak butuh provisioning sama sekali dan menyediakan HTTPS otomatis.

## URL

```
https://morax8--blume-backend-api.modal.run
```

Endpoint penting:
- `GET  /health` — status + mode model
- `POST /api/auth/login`
- `POST /api/detection` (multipart, field `image`)
- `GET  /api/detection/history`
- Socket.io di path `/socket.io`

## Arsitektur deployment

```
HP / emulator
   │ HTTPS + WSS
   ▼
Modal web endpoint (TLS otomatis)
   ▼
Container: uvicorn → Socket.io ASGIApp → FastAPI
   ├── /root/app      kode backend (dari add_local_dir)
   ├── /root/models   bobot PyTorch 440 MB (mount terpisah)
   └── /data          Volume "blume-data"  ← satu-satunya data menetap
                      ├── blume.db   (SQLite)
                      └── uploads/   (foto hasil scan)
```

## Kenapa SQLite, bukan PostgreSQL

Container serverless kehilangan disk lokalnya setiap kali tidur. Solusinya
bukan mengganti database, melainkan memberi **disk yang menetap**:

| Pengaturan di `modal_app.py` | Fungsi |
|---|---|
| `modal.Volume.from_name("blume-data")` di `/data` | `blume.db` dan foto tidak hilang saat container mati |
| `max_containers=1` | SQLite hanya punya satu penulis, dan room Socket.io tetap dalam satu proses |
| `commit()` tiap 10 detik | Perubahan volume benar-benar tersimpan |
| `scaledown_window=300` | Menghindari cold start ~10 detik setiap jeda singkat |

`max_containers=1` adalah syarat utama. Tanpanya tiap container punya file
SQLite sendiri → user id berbeda → token JWT tidak dikenali container lain,
dan pesan chat tidak sampai. Untuk beban demo/kuliah satu container cukup;
PostgreSQL baru diperlukan bila nanti butuh banyak container.

## Perintah sehari-hari

Jalankan dari `services/api/`.

```bash
# Deploy / apply perubahan kode
modal deploy modal_app.py

# Sinkronkan env var (setelah mengubah .env)
modal secret create blume-secrets --from-dotenv .env --force

# Melihat log
modal app logs blume-backend

# Verifikasi menyeluruh (18 tes)
.venv/Scripts/python.exe scripts/verify_modal.py https://morax8--blume-backend-api.modal.run
```

### Yang TIDAK boleh dilakukan

```bash
modal app stop blume-backend    # ❌ MEMATIKAN endpoint publik (jadi 404)
```

Perintah itu bukan "restart". Kalau terlanjur, pulihkan dengan `modal deploy modal_app.py`.

## Mengarahkan aplikasi ke backend ini

`apps/mobile/.env`:

```
API_BASE_URL=https://morax8--blume-backend-api.modal.run/api
SOCKET_URL=https://morax8--blume-backend-api.modal.run
API_TIMEOUT=60000
```

App memakai **react-native-dotenv** (plugin Babel, lihat `babel.config.js`),
jadi nilai `.env` di-inline ke JavaScript **saat Metro membuat bundle** —
bukan saat Gradle mengompilasi, dan bukan lewat `BuildConfig`.

Dua akibat penting:

1. **APK debug tidak berisi bundle JS.** Dia mengambil JS dari Metro, jadi APK
   debug tidak bisa berjalan sendiri di HP fisik tanpa Metro yang bisa dijangkau.
2. Untuk demo di HP fisik, build **release** agar bundle JS ikut di dalam APK:

```bash
cd apps/mobile/android && ./gradlew assembleRelease
# hasil: app/build/outputs/apk/release/app-release.apk
# sudah ditandatangani debug.keystore, jadi bisa langsung di-install
adb install -r app-release.apk
```

Ulangi perintah itu setiap kali `.env` berubah. Kalau hanya menjalankan Metro
untuk emulator, cukup `npm start -- --reset-cache`.

## Checklist sebelum demo

1. `curl https://morax8--blume-backend-api.modal.run/health` → pastikan `modelMode: real`.
2. **Warm-up**: lakukan satu login atau satu scan sebelum presentasi dimulai.
   Setelah 5 menit idle, request pertama butuh cold start sekitar 10 detik.
3. Login dengan `demo@blume.id` / `demo1234`.
4. Kalau app gagal total, cek `modal app logs blume-backend` dan status kredit
   di dashboard Modal.
