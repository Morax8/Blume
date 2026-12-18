# Blume — Planning & Stack (Status Akhir v1.1.1)

> `[x]` = selesai, `[ ]` = ditunda / pengembangan lanjutan. Dokumen ini mencerminkan kondisi aktual rilis **Blume v1.1.1** (18 Desember 2026).

## Struktur Repo (Monorepo)

Repository: <https://github.com/Morax8/Blume>

```text
Blume/
├── apps/mobile/          React Native app (Android + iOS)
├── services/api/         Backend FastAPI + python-socketio + SQLAlchemy (SQLite)
├── ml/                   Notebook pelatihan, generator artefak, checkpoint model .pt
│   ├── notebooks/
│   ├── models/           (.pt 460 MB — gitignored)
│   └── gen_artifacts.py  → menulis ke services/api/app/ml/artifacts/
├── docs/                 Planning, deployment, spesifikasi fitur
└── scripts/              Script bantu dev/build
```

**Aturan:** tidak menggunakan npm/yarn workspaces — `apps/mobile/node_modules` berdiri sendiri agar Metro tidak bermasalah.

## FASE 0 — Keputusan Stack (Final)

1. [x] **Backend = 1 service Python (FastAPI + python-socketio)** — menyatukan REST API, Socket.IO, dan inferensi PyTorch dalam satu proses ASGI.
2. [x] **Model = v3 hybrid (ConvNeXt-Tiny + ViT-B/16)**, 22 kelas, di-serve **server-side** (CPU inference).
3. [x] **Hosting = VPS Indonesia (IDCloudHost)** — Ubuntu 26.04, 2 vCPU, 2 GB RAM + 2 GB swap, domain HTTPS `157-20-97-13.sslip.io` via Caddy + Let's Encrypt *(awal sempat direncanakan di Oracle Always Free dan sempat di-deploy di Modal.com US sebelum dimigrasi ke VPS Indonesia demi latensi rendah & zero cold start)*.
4. [x] **Database = SQLite persisten** di disk lokal VPS (`blume.db`, 11 tabel) dengan 1 worker Uvicorn (`--workers 1`).
5. [x] **Foto scan = disk lokal** `uploads/` + cache thumbnail 160×160 di `uploads/thumbs/`.
6. [x] **Chat = python-socketio** dengan aturan jendela sesi booking 30 menit.
7. [x] **Reverse proxy = Caddy** — auto-TLS Let's Encrypt + WebSocket upgrade otomatis.

## FASE 1 — Frontend (React Native)

8. [x] **RN 0.87.1** + React 19.2.3 + TypeScript 6.0.3 + Node >= 22.11
9. [x] **React Navigation 7.x** (native-stack + bottom-tabs) — `RootNavigator`, `MainTabNavigator`, `AuthNavigator`, dan stack Portal Dokter
10. [x] **Zustand 5.0.2** — state auth (`useAuthStore`) dengan persistensi aman di Android Keystore (`react-native-keychain`, fallback `AsyncStorage`)
11. [x] **axios 1.7.9** + **socket.io-client 4.8.1**
12. [x] **Kamera & Galeri** — `react-native-vision-camera 4.7.3` (dengan tombol **flash/senter** di `CameraScanScreen`), `react-native-image-picker`, dan kompresi sebelum upload (`@bam.tech/react-native-image-resizer`, maks 768px, JPEG 70%)
13. [x] **Faskes Terdekat (GPS)** — `@react-native-community/geolocation`, filter radius 5/10/20/50 km, navigasi rute ke Google Maps (`FacilitiesScreen`)
14. [x] **Design system "Serene Botanical Health"** — palet hijau sage (`Colors` token terpusat), font Plus Jakarta Sans, dijaga otomatis oleh `colorContrast.test.ts` dan `noHardcodedColors.test.ts`
15. [x] **Splash & Onboarding** — logo bunga Figma, Onboarding Start 4 (tersimpan di `AsyncStorage`), app icon Android & iOS
16. [x] **Menu Profil & Portal Dokter lengkap** — Edit Profil, Notifikasi in-app, Privasi & Keamanan (ganti password, hapus riwayat/akun), Booking & Jadwal Saya, Portal Dokter (jam praktik, tanggal tutup, detail janji temu, catatan **SOAP**, daftar chat)
17. [x] **Optimasi performa & UX (`v1.0.3`–`v1.1.0`)** — `FlatList` tervirtualisasi di `HomeScreen` + thumbnail cache ~5 KB, tombol lihat/sembunyikan password di semua `Input` `secureTextEntry`, dan `KeyboardAvoidingView` (`behavior="padding"`) di seluruh layar Android
18. [x] **Release signing** — dedicated release keystore (`blume-release.keystore`, RSA 2048, V2 signer) dan `console.*` dibatasi hanya pada `__DEV__`

## FASE 2 — ML (Model & Artefak)

19. [x] **Model ConvNeXt-Tiny + ViT-B/16** — 22 kelas kondisi kulit, 32.162 gambar, input 320×320
20. [x] **Metrik validasi** — val acc **89,57%**, macro F1 **0,90**
21. [x] **Checkpoint `best_skindex_v5_320.pt`** — 460 MB, 115.071.606 parameter (gitignored)
22. [x] **Artefak & inference** — `class_labels.json`, `disease_info.json`, `model_meta.json`, mode `real` dengan fallback otomatis ke mode `demo`

## FASE 3 — Backend (FastAPI + Socket.IO)

23. [x] **8 Router** — `auth`, `detection` (termasuk `/api/detection/thumb/{filename}`), `doctors`, `appointments`, `chat`, `doctor_portal`, `notifications`, `facilities`
24. [x] **11 Tabel SQLAlchemy** — `users`, `doctors`, `facilities`, `detections`, `chat_rooms`, `messages`, `appointments`, `doctor_schedules`, `doctor_closures`, `consultation_notes`, `notifications`
25. [x] **Keamanan** — PBKDF2-HMAC-SHA256, JWT HS256, pemeriksaan peran pasien/dokter, kepemilikan resource (404), dan validasi booking pada chat Socket.IO

## FASE 4 — Deployment & Rilis

26. [x] **VPS IDCloudHost live 24/7** — `https://157-20-97-13.sslip.io` (systemd + Caddy HTTPS + 2 GB swap, zero cold start)
27. [x] **Rilis GitHub APK**:
    - `v1.0.0` — rilis Android awal
    - `v1.0.1` — Splash, Onboarding Start 4, app icon bunga Figma
    - `v1.0.2` — Faskes Terdekat (GPS)
    - `v1.0.3` — migrasi VPS IDCloudHost, thumbnail cache, `FlatList`, release keystore
    - `v1.1.0` — tombol flash kamera, toggle lihat password, perbaikan keyboard seluruh layar Android
    - `v1.1.1` — opsi jadwal praktik dokter hingga 24 jam (`00:00`–`24:00` WIB)

## FASE 5 — Pengujian & Dokumentasi

28. [x] **Mobile Jest** — 38 test suite, **255/255 test lolos** (~88% statement coverage, TypeScript 0 error)
29. [x] **Verifikasi Deployment** — `verify_modal.py` **21/21 lolos** terhadap `https://157-20-97-13.sslip.io`
30. [x] **Benchmark VPS** — 155/155 sukses, median 77–196 ms (endpoint JSON), scan AI median 1.053 ms, paralel 15,0 req/s, zero cold start
31. [x] **Dokumentasi & Laporan Akhir** — `README.md`, `docs/DEPLOY.md`, `docs/PLANNING.md`, `services/api/README.md`, dan Final Report Kelompok 9

## Pengembangan Lanjutan (Di Luar Cakupan UAS)

32. [ ] Mengaktifkan minifikasi R8/ProGuard beserta aturan native module
33. [ ] Workflow CI GitHub Actions (otomatis jalankan Jest & backend test per PR)
34. [ ] Migrasi SQLite → PostgreSQL untuk multi-worker / horizontal scaling
35. [ ] Push notification (FCM/APNs), distribusi iOS, integrasi direktori faskes resmi, dan model on-device (TFLite/ONNX)
