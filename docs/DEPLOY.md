# Deploy Backend Blume — VPS IDCloudHost (HTTPS)

Backend produksi berjalan di **VPS Indonesia (IDCloudHost)** — Ubuntu 26.04 LTS, 2 vCPU, 2 GB RAM + 2 GB swap SSD, 20 GB disk — dengan **systemd** (selalu aktif 24/7, **zero cold start**) dan **Caddy** (sertifikat HTTPS Let's Encrypt otomatis + reverse proxy WebSocket Socket.IO).

> **Riwayat infrastruktur:** awalnya direncanakan di Oracle Cloud Always Free (gagal karena slot ARM habis), lalu sempat di-deploy di Modal.com (US), dan akhirnya dimigrasi ke VPS Indonesia (IDCloudHost) untuk menghilangkan cold start (~10,8 detik) dan memangkas median latensi dari ~1.000 ms menjadi ~77–196 ms.

## URL Produksi

```text
https://157-20-97-13.sslip.io
```

Endpoint utama:
- `GET  /health` — status server, mode model (`real`), jumlah kelas (`22`), database
- `POST /api/auth/login`
- `POST /api/detection` (multipart, field `image`)
- `GET  /api/detection/history`
- `GET  /api/detection/thumb/{filename}` — thumbnail JPEG 160×160 (cached di disk, ~5 KB)
- `GET  /api/facilities/nearby` — faskes terdekat berbasis GPS
- Socket.IO di path `/socket.io` (WebSocket melalui Caddy)

## Arsitektur Deployment

```text
HP Android (Blume v1.1.0)
   │ HTTPS + WSS
   ▼
Caddy (port 80/443, TLS Let's Encrypt otomatis untuk 157-20-97-13.sslip.io)
   ▼ reverse_proxy 127.0.0.1:3000
systemd: blume-api.service (uvicorn --workers 1 → Socket.IO ASGIApp → FastAPI)
   ├── /home/blume/blume-api/app      kode backend
   ├── /home/blume/blume-api/models   best_skindex_v5_320.pt (460 MB, gitignored)
   ├── /home/blume/blume-api/blume.db database SQLite (11 tabel)
   └── /home/blume/blume-api/uploads/ foto scan + thumbs/ (cache thumbnail 160×160)
```

## Kenapa SQLite + 1 Worker (`--workers 1`)

- SQLite pada disk lokal persisten VPS tidak memerlukan server database terpisah dan cukup untuk beban proyek mata kuliah.
- `--workers 1` memastikan hanya ada satu penulis SQLite dan seluruh room Socket.IO tetap berada dalam satu proses memori yang sama.
- Pemakaian memori puncak proses `uvicorn` + model PyTorch CPU (~460 MB) terukur **~1,2 GB RAM**, sehingga aman berjalan di VPS 2 GB RAM dengan pengaman 2 GB swap SSD (`/swapfile`).

## Perintah Operasional VPS

```bash
# Cek status service backend & Caddy
ssh blume@157.20.97.13 "sudo systemctl status blume-api caddy --no-pager"

# Restart backend setelah update kode
ssh blume@157.20.97.13 "sudo systemctl restart blume-api"

# Lihat log backend terbaru
ssh blume@157.20.97.13 "sudo journalctl -u blume-api -n 50 --no-pager"

# Verifikasi menyeluruh (21 pemeriksaan: HTTP, AI real 22 kelas, booking, Socket.IO)
cd services/api
.venv/Scripts/python.exe scripts/verify_modal.py https://157-20-97-13.sslip.io
```

## Mengarahkan Aplikasi Mobile ke Backend Ini

`apps/mobile/.env`:

```env
API_BASE_URL=https://157-20-97-13.sslip.io/api
SOCKET_URL=https://157-20-97-13.sslip.io
API_TIMEOUT=60000
```

Aplikasi menggunakan **`react-native-dotenv`** (plugin Babel, lihat `apps/mobile/babel.config.js`), sehingga nilai `.env` di-inline ke bundle JavaScript saat bundling Metro.

Catatan build Android:
1. **APK debug tidak berisi bundle JS** (membutuhkan Metro server) — jangan dipakai untuk distribusi mandiri.
2. Untuk perangkat fisik dan rilis, build **signed release APK**:

```bash
cd apps/mobile/android
./gradlew assembleRelease --no-daemon -x lintVitalAnalyzeRelease -x lintVitalReportRelease -x lintVitalRelease
# Output: apps/mobile/android/app/build/outputs/apk/release/app-release.apk
```

Build rilis `v1.1.0` ditandatangani menggunakan **dedicated release keystore** (`blume-release.keystore` + `keystore.properties`, keduanya di-gitignore). Bila `.env` diubah, hapus cache `index.android.bundle` di `app/build` sebelum menjalankan `assembleRelease` ulang.

## Checklist Verifikasi Cepat

1. `curl https://157-20-97-13.sslip.io/health` → pastikan `status: "ok"`, `modelMode: "real"`, `modelLoaded: true`, `numClasses: 22`.
2. Jalankan `verify_modal.py https://157-20-97-13.sslip.io` → pastikan **21 lolos, 0 gagal**.
3. Login uji: pasien `demo@blume.id` / `demo1234`, dokter `anindya@blume.id` / `dokter1234`.
