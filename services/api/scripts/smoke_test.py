"""Smoke test Blume API — 13 endpoint HTTP + socket, tanpa curl manual.

Menjalankan uvicorn di thread, lalu menguji semuanya dari dalam proses yang sama.
Otomatis melaporkan mode model yang aktif (demo / real).

Jalankan dari folder services/api/:
    .venv/Scripts/python.exe scripts/smoke_test.py
"""

from __future__ import annotations

import io
import sys
import threading
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import httpx  # noqa: E402
import socketio  # noqa: E402
import uvicorn  # noqa: E402
from PIL import Image  # noqa: E402

from app import booking  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Appointment  # noqa: E402

PORT = 3099
BASE = f"http://127.0.0.1:{PORT}"

lolos = 0
gagal = 0


def cek(nama: str, kondisi: bool, detail: str = "") -> bool:
    global lolos, gagal
    if kondisi:
        lolos += 1
        print(f"  ✅ {nama}" + (f" — {detail}" if detail else ""))
    else:
        gagal += 1
        print(f"  ❌ {nama}" + (f" — {detail}" if detail else ""))
    return kondisi


def gambar_jpeg() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (640, 480), (205, 160, 150)).save(buf, "JPEG")
    return buf.getvalue()


def tunggu_server(server: uvicorn.Server) -> None:
    for _ in range(150):
        if server.started:
            return
        time.sleep(0.1)
    raise RuntimeError("uvicorn tidak siap dalam 15 detik")


def main() -> int:
    print("=" * 64)
    print("BLUME API — SMOKE TEST")
    print("=" * 64)

    config = uvicorn.Config(app, host="127.0.0.1", port=PORT, log_level="warning")
    server = uvicorn.Server(config)
    threading.Thread(target=server.run, daemon=True).start()
    tunggu_server(server)

    with httpx.Client(base_url=BASE, timeout=60) as c:
        # ── health ──
        print("\n[1] GET /health")
        r = c.get("/health")
        h = r.json() if r.status_code == 200 else {}
        cek("status 200", r.status_code == 200)
        cek("modelMode terisi", "modelMode" in h, f"mode={h.get('modelMode')}")
        cek("modelLoaded", h.get("modelLoaded") is not None, str(h.get("modelLoaded")))
        cek("numClasses = 22", h.get("numClasses") == 22, str(h.get("numClasses")))

        # ── register ──
        print("\n[2] POST /api/auth/register")
        email = f"test_{uuid.uuid4().hex[:8]}@blume.id"
        r = c.post("/api/auth/register", json={"name": "Test User", "email": email, "password": "rahasia123"})
        cek("status 201", r.status_code == 201, str(r.status_code))
        body = r.json() if r.status_code == 201 else {}
        cek("ada token", bool(body.get("token")))
        cek("user.email benar", body.get("user", {}).get("email") == email)

        print("\n[3] register email duplikat -> 400")
        r = c.post("/api/auth/register", json={"name": "X", "email": email, "password": "rahasia123"})
        cek("status 400", r.status_code == 400, str(r.status_code))

        # ── login ──
        print("\n[4] POST /api/auth/login (user seed)")
        r = c.post("/api/auth/login", json={"email": "demo@blume.id", "password": "demo1234"})
        cek("status 200", r.status_code == 200, str(r.status_code))
        token = r.json().get("token") if r.status_code == 200 else None
        cek("token diterima", bool(token))

        print("\n[5] login password salah -> 401")
        r = c.post("/api/auth/login", json={"email": "demo@blume.id", "password": "salahbanget"})
        cek("status 401", r.status_code == 401, str(r.status_code))

        if not token:
            print("\n⛔ token tidak ada, sisa tes dilewati")
            return 1

        H = {"Authorization": f"Bearer {token}"}

        # ── profile ──
        print("\n[6] GET /api/auth/profile")
        r = c.get("/api/auth/profile", headers=H)
        cek("status 200", r.status_code == 200, str(r.status_code))
        cek("camelCase createdAt", "createdAt" in r.json() if r.status_code == 200 else False)

        print("\n[7] PATCH /api/auth/profile")
        r = c.patch("/api/auth/profile", headers=H, json={"name": "Demo Blume"})
        cek("status 200", r.status_code == 200, str(r.status_code))
        cek("name terupdate", r.json().get("name") == "Demo Blume" if r.status_code == 200 else False)

        print("\n[8] GET /api/auth/profile tanpa token -> 401")
        cek("status 401", c.get("/api/auth/profile").status_code == 401)

        # ── doctors ──
        print("\n[9] GET /api/doctors")
        r = c.get("/api/doctors", headers=H)
        cek("status 200", r.status_code == 200, str(r.status_code))
        docs = r.json() if r.status_code == 200 else []
        cek("ada >= 5 dokter", len(docs) >= 5, f"{len(docs)} dokter")

        print("\n[10] GET /api/doctors/{id}")
        if docs:
            r = c.get(f"/api/doctors/{docs[0]['id']}", headers=H)
            cek("status 200", r.status_code == 200, str(r.status_code))

        # ── detection ──
        print("\n[11] POST /api/detection (multipart)")
        t0 = time.perf_counter()
        r = c.post(
            "/api/detection",
            headers=H,
            files={"image": ("kulit.jpg", gambar_jpeg(), "image/jpeg")},
        )
        dt = time.perf_counter() - t0
        cek("status 201/200", r.status_code in (200, 201), str(r.status_code))
        det = r.json() if r.status_code in (200, 201) else {}
        cek("diseaseName terisi", bool(det.get("diseaseName")), str(det.get("diseaseName")))
        cek("confidence 0..1", isinstance(det.get("confidence"), (int, float)))
        cek("recommendations list", isinstance(det.get("recommendations"), list))
        cek("topPredictions list", isinstance(det.get("topPredictions"), list))
        cek("modelMode terisi", bool(det.get("modelMode")), f"mode={det.get('modelMode')}")
        print(f"     ⏱  inferensi+upload: {dt*1000:.0f} ms")

        print("\n[12] GET imageUrl (static /uploads)")
        if det.get("imageUrl"):
            path = det["imageUrl"].replace(BASE, "")
            r = c.get(path)
            cek("status 200", r.status_code == 200, str(r.status_code))
            cek("content-type image", r.headers.get("content-type", "").startswith("image/"),
                r.headers.get("content-type", ""))

        print("\n[13] GET /api/detection/history")
        r = c.get("/api/detection/history", headers=H)
        cek("status 200", r.status_code == 200, str(r.status_code))
        hist = r.json() if r.status_code == 200 else []
        cek("history tidak kosong", len(hist) > 0, f"{len(hist)} item")
        cek("pakai field scannedAt", "scannedAt" in hist[0] if hist else False)

        print("\n[14] GET /api/detection/{id}")
        det_id = det.get("id")
        if det_id:
            r = c.get(f"/api/detection/{det_id}", headers=H)
            cek("status 200", r.status_code == 200, str(r.status_code))

        # ── chat butuh booking: pesan slot lalu masuk jendela sesi ──
        jam_asli_chat = booking.now_utc
        appt_chat_id = None
        if docs:
            booking.now_utc = lambda: datetime(2026, 12, 14, 3, 0, 0)
            r = c.post(
                "/api/appointments",
                headers=H,
                json={"doctorId": docs[0]["id"], "startsAt": "2026-12-15T02:00:00Z"},
            )
            appt_chat_id = r.json().get("id") if r.status_code == 201 else None
            cek("booking untuk chat -> 201", r.status_code == 201, str(r.status_code))
            booking.now_utc = lambda: datetime(2026, 12, 15, 2, 5, 0)  # di dalam sesi

        # ── chat ──
        print("\n[15] POST /api/chat/rooms")
        room_id = None
        if docs:
            r = c.post("/api/chat/rooms", headers=H, json={"doctorId": docs[0]["id"]})
            cek("status 200/201", r.status_code in (200, 201), str(r.status_code))
            room_id = r.json().get("id") if r.status_code in (200, 201) else None

            r2 = c.post("/api/chat/rooms", headers=H, json={"doctorId": docs[0]["id"]})
            cek("idempoten (room sama)", r2.json().get("id") == room_id if r2.status_code in (200, 201) else False)

        print("\n[16] GET /api/chat/{roomId}/messages")
        if room_id:
            r = c.get(f"/api/chat/{room_id}/messages", headers=H)
            cek("status 200", r.status_code == 200, str(r.status_code))

        # ── socket ──
        print("\n[17] SOCKET: connect + joinRoom + sendMessage -> receiveMessage")
        sio = socketio.Client(logger=False, engineio_logger=False)
        diterima: list[dict] = []
        event = threading.Event()

        @sio.on("receiveMessage")
        def _recv(data):  # noqa: ANN001
            diterima.append(data)
            event.set()

        try:
            sio.connect(BASE, auth={"token": token}, transports=["websocket"], wait_timeout=10)
            cek("connect berhasil", sio.connected)

            if room_id:
                sio.emit("joinRoom", {"roomId": room_id})
                time.sleep(0.4)
                ack = sio.call("sendMessage", {"roomId": room_id, "content": "halo dokter"}, timeout=10)
                cek("ack ok", isinstance(ack, dict) and ack.get("ok") is True, str(ack))
                ketemu = event.wait(timeout=10)
                cek("receiveMessage diterima", ketemu)
                if ketemu:
                    m = diterima[0]
                    cek("isi pesan benar", m.get("content") == "halo dokter", str(m.get("content")))
                    cek("ada senderId", bool(m.get("senderId")))
                    cek("ada createdAt", bool(m.get("createdAt")))
            sio.disconnect()
        except Exception as exc:  # noqa: BLE001
            cek("socket", False, f"{type(exc).__name__}: {exc}")

        booking.now_utc = jam_asli_chat
        if appt_chat_id:
            with SessionLocal() as db:
                db.query(Appointment).filter(Appointment.id == appt_chat_id).delete(
                    synchronize_session=False
                )
                db.commit()

        # ── cleanup ──
        print("\n[18] DELETE /api/detection/{id}")
        if det_id:
            r = c.delete(f"/api/detection/{det_id}", headers=H)
            cek("status 200", r.status_code == 200, str(r.status_code))
            cek("success true", r.json().get("success") is True if r.status_code == 200 else False)

        # ── ganti password + avatar ──
        print("\n[19] POST /api/auth/change-password & /api/auth/avatar")
        email19 = f"test_{uuid.uuid4().hex[:8]}@blume.id"
        r = c.post("/api/auth/register", json={"name": "Ganti Pass", "email": email19, "password": "rahasia123"})
        H19 = {"Authorization": f"Bearer {r.json().get('token')}"}
        cp = "/api/auth/change-password"

        r = c.post(cp, headers=H19, json={"currentPassword": "salah123", "newPassword": "rahasia456"})
        cek("password lama salah -> 400", r.status_code == 400, str(r.status_code))
        cek("detail 'Password lama salah'", r.json().get("detail") == "Password lama salah")
        r = c.post(cp, headers=H19, json={"currentPassword": "rahasia123", "newPassword": "rahasia123"})
        cek("password baru sama -> 400", r.status_code == 400, str(r.status_code))
        cek(
            "detail beda dari lama",
            r.json().get("detail") == "Password baru harus berbeda dari password lama",
        )
        r = c.post(cp, headers=H19, json={"currentPassword": "rahasia123", "newPassword": "12345"})
        cek("password baru 5 karakter -> 422", r.status_code == 422, str(r.status_code))
        r = c.post(cp, headers=H19, json={"currentPassword": "rahasia123", "newPassword": "rahasia456"})
        cek("ganti sukses 200", r.status_code == 200, str(r.status_code))
        cek("success true", r.json().get("success") is True if r.status_code == 200 else False)
        r = c.post("/api/auth/login", json={"email": email19, "password": "rahasia123"})
        cek("login password lama -> 401", r.status_code == 401, str(r.status_code))
        r = c.post("/api/auth/login", json={"email": email19, "password": "rahasia456"})
        cek("login password baru -> 200", r.status_code == 200, str(r.status_code))

        av = "/api/auth/avatar"
        r = c.post(av, headers=H19, files={"image": ("a.jpg", gambar_jpeg(), "image/jpeg")})
        cek("avatar 200", r.status_code == 200, str(r.status_code))
        url1 = r.json().get("avatarUrl") if r.status_code == 200 else None
        cek("avatarUrl di /uploads/avatars/", bool(url1) and "/uploads/avatars/" in url1, str(url1))
        cek("file avatar bisa diambil", bool(url1) and c.get(url1).status_code == 200)

        r = c.post(av, headers=H19, files={"image": ("b.jpg", gambar_jpeg(), "image/jpeg")})
        url2 = r.json().get("avatarUrl") if r.status_code == 200 else None
        cek("avatar kedua -> URL berbeda", bool(url2) and url2 != url1)
        cek("file avatar lama terhapus", bool(url1) and c.get(url1).status_code == 404)

        r = c.post(av, headers=H19, files={"image": ("x.txt", b"bukan gambar", "text/plain")})
        cek("non-gambar -> 400", r.status_code == 400, str(r.status_code))
        cek("detail 'File harus berupa gambar'", r.json().get("detail") == "File harus berupa gambar")
        r = c.post(av, headers=H19, files={"image": ("k.jpg", b"", "image/jpeg")})
        cek("file kosong -> 400", r.status_code == 400, str(r.status_code))
        from app.config import settings  # noqa: E402

        besar = b"0" * (settings.MAX_UPLOAD_MB * 1024 * 1024 + 1)
        r = c.post(av, headers=H19, files={"image": ("besar.jpg", besar, "image/jpeg")})
        cek("terlalu besar -> 413", r.status_code == 413, str(r.status_code))
        r = c.get("/api/auth/profile", headers=H19)
        cek("avatar terakhir tetap utuh", r.json().get("avatarUrl") == url2)
        cek("file avatar terakhir masih ada", bool(url2) and c.get(url2).status_code == 200)

        # ── hapus riwayat scan + hapus akun ──
        print("\n[20] DELETE /api/detection & DELETE /api/auth/account")
        from app.models import ChatRoom, Message  # noqa: E402

        def user_baru(nama: str) -> tuple[dict, str, str]:
            em = f"test_{uuid.uuid4().hex[:8]}@blume.id"
            rr = c.post("/api/auth/register", json={"name": nama, "email": em, "password": "rahasia123"})
            return {"Authorization": f"Bearer {rr.json().get('token')}"}, rr.json()["user"]["id"], em

        def scan(h: dict) -> str:
            rr = c.post("/api/detection", headers=h, files={"image": ("s.jpg", gambar_jpeg(), "image/jpeg")})
            return rr.json().get("imageUrl", "")

        HA, uid_a, email_a = user_baru("User A")
        HB, _, _ = user_baru("User B")
        HK, _, _ = user_baru("User Kosong")

        r = c.delete("/api/detection", headers=HK)
        cek("hapus semua saat riwayat kosong -> 200", r.status_code == 200, str(r.status_code))
        cek("success true (kosong)", r.json().get("success") is True if r.status_code == 200 else False)

        img_a = scan(HA)
        img_b = scan(HB)
        cek("scan A & B tersedia", bool(img_a) and bool(img_b))
        r = c.delete("/api/detection", headers=HA)
        cek("hapus semua riwayat A -> 200", r.status_code == 200, str(r.status_code))
        cek("histori A kosong", c.get("/api/detection/history", headers=HA).json() == [])
        cek("gambar scan A terhapus", c.get(img_a).status_code == 404)
        cek("histori B tetap 1", len(c.get("/api/detection/history", headers=HB).json()) == 1)
        cek("gambar scan B tetap ada", c.get(img_b).status_code == 200)

        # siapkan data lengkap untuk A: scan baru, avatar, room + pesan
        img_a2 = scan(HA)
        r = c.post("/api/auth/avatar", headers=HA, files={"image": ("a.jpg", gambar_jpeg(), "image/jpeg")})
        avatar_a = r.json().get("avatarUrl")
        dokter = c.get("/api/doctors", headers=HA).json()[0]["id"]
        with SessionLocal() as s:  # room butuh booking; terhapus bersama akun A
            s.add(Appointment(user_id=uid_a, doctor_id=dokter, starts_at=datetime(2031, 1, 1, 2, 0)))
            s.commit()
        room_a = c.post("/api/chat/rooms", headers=HA, json={"doctorId": dokter}).json()["id"]
        with SessionLocal() as s:
            s.add(Message(room_id=room_a, sender_id=uid_a, content="halo"))
            s.commit()

        r = c.request("DELETE", "/api/auth/account", headers=HA, json={"password": "salahbanget"})
        cek("hapus akun password salah -> 400", r.status_code == 400, str(r.status_code))
        cek("detail 'Password salah'", r.json().get("detail") == "Password salah")
        cek("akun A masih ada", c.get("/api/auth/profile", headers=HA).status_code == 200)
        cek("avatar A masih ada", bool(avatar_a) and c.get(avatar_a).status_code == 200)
        cek("scan A masih ada", c.get(img_a2).status_code == 200)
        cek("room A masih ada", c.get(f"/api/chat/{room_a}/messages", headers=HA).status_code == 200)

        r = c.request("DELETE", "/api/auth/account", headers=HA, json={"password": "rahasia123"})
        cek("hapus akun A -> 200", r.status_code == 200, str(r.status_code))
        cek("success true (akun)", r.json().get("success") is True if r.status_code == 200 else False)
        cek("token A -> 401", c.get("/api/auth/profile", headers=HA).status_code == 401)
        cek("login A -> 401", c.post("/api/auth/login", json={"email": email_a, "password": "rahasia123"}).status_code == 401)
        cek("avatar A terhapus", bool(avatar_a) and c.get(avatar_a).status_code == 404)
        cek("gambar scan A terhapus (akun)", c.get(img_a2).status_code == 404)
        with SessionLocal() as s:
            cek("room A terhapus dari DB", s.get(ChatRoom, room_a) is None)
            cek(
                "pesan A terhapus dari DB",
                s.query(Message).filter(Message.room_id == room_a).count() == 0,
            )
        cek("histori B tidak terganggu", len(c.get("/api/detection/history", headers=HB).json()) == 1)
        cek("gambar B tidak terganggu", c.get(img_b).status_code == 200)

        # ── review akhir: avatar palsu & avatarUrl yang dikontrol user ──
        print("\n[21] avatar: isi bukan gambar & avatarUrl palsu")
        HV, _, _ = user_baru("Korban")
        HM, _, _ = user_baru("Penyerang")
        r = c.post(av, headers=HV, files={"image": ("v.jpg", gambar_jpeg(), "image/jpeg")})
        url_korban = r.json().get("avatarUrl")
        r = c.post(av, headers=HM, files={"image": ("x.jpg", b"ini bukan gambar", "image/jpeg")})
        cek("isi bukan gambar berlabel image/jpeg -> 400", r.status_code == 400, str(r.status_code))
        cek(
            "avatar belum terisi",
            c.get("/api/auth/profile", headers=HM).json().get("avatarUrl") in (None, ""),
        )

        r = c.patch("/api/auth/profile", headers=HM, json={"avatarUrl": url_korban})
        cek(
            "PATCH avatarUrl tidak mengubah avatar",
            c.get("/api/auth/profile", headers=HM).json().get("avatarUrl") in (None, ""),
            str(r.status_code),
        )
        c.post(av, headers=HM, files={"image": ("m.jpg", gambar_jpeg(), "image/jpeg")})
        cek(
            "avatar korban tetap ada setelah penyerang upload",
            bool(url_korban) and c.get(url_korban).status_code == 200,
        )

        # ── slot dokter ──
        print("\n[22] GET /api/doctors/{id}/slots")
        HS, _, _ = user_baru("User Slot")
        dokter_id = c.get("/api/doctors", headers=HS).json()[0]["id"]
        hari_ini_wib = (datetime.now(timezone.utc) + timedelta(hours=7)).date()
        besok = (hari_ini_wib + timedelta(days=1)).isoformat()
        r = c.get(f"/api/doctors/{dokter_id}/slots", headers=HS, params={"date": besok})
        cek("slots besok 200", r.status_code == 200, str(r.status_code))
        sl = r.json() if r.status_code == 200 else []
        cek("16 slot (09:00-16:30)", len(sl) == 16, str(len(sl)))
        cek("slot pertama 09:00 WIB = 02:00Z", bool(sl) and sl[0]["startsAt"].endswith("T02:00:00Z"), str(sl[:1]))
        cek("semua tersedia", bool(sl) and all(x["available"] for x in sl))
        kemarin = (hari_ini_wib - timedelta(days=1)).isoformat()
        r = c.get(f"/api/doctors/{dokter_id}/slots", headers=HS, params={"date": kemarin})
        cek("kemarin -> 400", r.status_code == 400, str(r.status_code))
        jauh = (hari_ini_wib + timedelta(days=7)).isoformat()
        r = c.get(f"/api/doctors/{dokter_id}/slots", headers=HS, params={"date": jauh})
        cek("hari ke-8 -> 400", r.status_code == 400, str(r.status_code))
        r = c.get("/api/doctors/tidak-ada/slots", headers=HS, params={"date": besok})
        cek("dokter palsu -> 404", r.status_code == 404, str(r.status_code))
        r = c.get(f"/api/doctors/{dokter_id}/slots", params={"date": besok})
        cek("tanpa token -> 401", r.status_code == 401, str(r.status_code))

        # ── booking ──
        print("\n[23] /api/appointments (buat, daftar, batal)")
        jam_asli = booking.now_utc
        booking.now_utc = lambda: datetime(2026, 12, 10, 3, 0, 0)  # Kamis 10:00 WIB
        ap = "/api/appointments"
        slot_a = "2026-12-11T02:00:00Z"  # Jumat 09:00 WIB
        user_ids: list[str] = []
        try:
            HU1, uid1, _ = user_baru("Booking Satu")
            HU2, uid2, _ = user_baru("Booking Dua")
            user_ids += [uid1, uid2]

            r = c.post(ap, headers=HU1, json={"doctorId": dokter_id, "startsAt": slot_a, "note": "jerawat"})
            cek("booking sah -> 201", r.status_code == 201, str(r.status_code))
            b1 = r.json() if r.status_code == 201 else {}
            cek("phase upcoming", b1.get("phase") == "upcoming", str(b1.get("phase")))
            cek("endsAt +30 menit", b1.get("endsAt") == "2026-12-11T02:30:00Z", str(b1.get("endsAt")))
            cek("membawa data dokter", (b1.get("doctor") or {}).get("id") == dokter_id)

            r = c.post(ap, headers=HU2, json={"doctorId": dokter_id, "startsAt": slot_a})
            cek("slot sama user lain -> 409", r.status_code == 409, str(r.status_code))
            cek("detail 'Slot sudah dipesan'", r.json().get("detail") == "Slot sudah dipesan")

            salah = {
                "masa lalu": "2026-12-10T02:00:00Z",
                "menit 15": "2026-12-11T02:15:00Z",
                "jam 08:30 WIB": "2026-12-11T01:30:00Z",
                "jam 17:00 WIB": "2026-12-11T10:00:00Z",
                "hari ke-8": "2026-12-17T02:00:00Z",
            }
            for nama, nilai in salah.items():
                r = c.post(ap, headers=HU2, json={"doctorId": dokter_id, "startsAt": nilai})
                cek(f"{nama} -> 400", r.status_code == 400, str(r.status_code))
            cek("tidak ada booking tersimpan dari yang ditolak", c.get(ap, headers=HU2).json() == [])
            r = c.post(ap, headers=HU2, json={"doctorId": dokter_id, "startsAt": "2026-12-16T02:00:00Z"})
            cek("hari ke-7 (batas) -> 201", r.status_code == 201, str(r.status_code))
            r = c.post(
                ap,
                headers=HU2,
                json={"doctorId": dokter_id, "startsAt": "2026-12-12T02:00:00Z", "note": "x" * 501},
            )
            cek("catatan 501 karakter -> 422", r.status_code == 422, str(r.status_code))
            r = c.post(ap, headers=HU2, json={"doctorId": "tidak-ada", "startsAt": "2026-12-12T02:00:00Z"})
            cek("dokter palsu -> 404", r.status_code == 404, str(r.status_code))
            cek("tanpa token -> 401", c.get(ap).status_code == 401)

            cek("list user1 hanya miliknya", [x["id"] for x in c.get(ap, headers=HU1).json()] == [b1.get("id")])
            r = c.get(f"{ap}/{b1.get('id')}", headers=HU1)
            cek("detail milik sendiri 200", r.status_code == 200, str(r.status_code))
            r = c.get(f"{ap}/{b1.get('id')}", headers=HU2)
            cek("detail milik orang lain -> 404", r.status_code == 404, str(r.status_code))
            r = c.delete(f"{ap}/{b1.get('id')}", headers=HU2)
            cek("batalkan milik orang lain -> 404", r.status_code == 404, str(r.status_code))

            r = c.delete(f"{ap}/{b1.get('id')}", headers=HU1)
            cek("batalkan sendiri -> 200", r.status_code == 200, str(r.status_code))
            r = c.get(f"{ap}/{b1.get('id')}", headers=HU1)
            cek("phase cancelled", r.json().get("phase") == "cancelled", str(r.json().get("phase")))
            sl = c.get(f"/api/doctors/{dokter_id}/slots", headers=HU1, params={"date": "2026-12-11"}).json()
            cek("slot kembali tersedia", sl[0]["available"] is True, str(sl[:1]))
            r = c.post(ap, headers=HU2, json={"doctorId": dokter_id, "startsAt": slot_a})
            cek("slot dibatalkan bisa dipesan user lain", r.status_code == 201, str(r.status_code))
            b2 = r.json() if r.status_code == 201 else {}
            sl = c.get(f"/api/doctors/{dokter_id}/slots", headers=HU1, params={"date": "2026-12-11"}).json()
            cek("slot terisi tidak tersedia", sl[0]["available"] is False, str(sl[:1]))

            booking.now_utc = lambda: datetime(2026, 12, 11, 2, 5, 0)  # sesi sudah mulai
            r = c.delete(f"{ap}/{b2.get('id')}", headers=HU2)
            cek("batal setelah mulai -> 400", r.status_code == 400, str(r.status_code))
            r = c.get(f"{ap}/{b2.get('id')}", headers=HU2)
            cek("phase active", r.json().get("phase") == "active", str(r.json().get("phase")))

            # jaminan level database: dua booking aktif di slot yang sama tidak mungkin
            from sqlalchemy.exc import IntegrityError  # noqa: E402

            try:
                with SessionLocal() as db:
                    db.add(Appointment(user_id=uid1, doctor_id=dokter_id, starts_at=datetime(2026, 12, 11, 2, 0)))
                    db.commit()
                ganda = False
            except IntegrityError:
                ganda = True
            cek("slot ganda ditolak oleh database (IntegrityError)", ganda)

            HU3, uid3, email3 = user_baru("Booking Tiga")
            user_ids.append(uid3)
            c.post(ap, headers=HU3, json={"doctorId": dokter_id, "startsAt": "2026-12-14T02:00:00Z"})
            r = c.request("DELETE", "/api/auth/account", headers=HU3, json={"password": "rahasia123"})
            cek("hapus akun -> 200", r.status_code == 200, str(r.status_code))
            with SessionLocal() as db:
                sisa = db.query(Appointment).filter(Appointment.user_id == uid3).count()
            cek("booking ikut terhapus bersama akun", sisa == 0, str(sisa))
        finally:
            booking.now_utc = jam_asli
            with SessionLocal() as db:
                db.query(Appointment).filter(Appointment.user_id.in_(user_ids)).delete(
                    synchronize_session=False
                )
                db.commit()

        # ── chat dijaga booking ──
        print("\n[24] chat: booking, kepemilikan room, jendela sesi")
        jam_asli24 = booking.now_utc
        ids24: list[str] = []
        sockets24: list = []

        def socket_user(token_user: str):
            cl = socketio.Client(logger=False, engineio_logger=False)
            cl.connect(BASE, auth={"token": token_user}, transports=["websocket"], wait_timeout=10)
            sockets24.append(cl)
            return cl

        def token_of(h: dict) -> str:
            return h["Authorization"].split(" ", 1)[1]

        slot_c = "2026-12-12T02:00:00Z"  # Sabtu 09:00-09:30 WIB
        try:
            HC, uidc, _ = user_baru("Chat Pemilik")
            HX, uidx, _ = user_baru("Chat Penyerang")
            HN, uidn, _ = user_baru("Chat Tanpa Booking")
            ids24 += [uidc, uidx, uidn]
            rooms = "/api/chat/rooms"

            booking.now_utc = lambda: datetime(2026, 12, 10, 3, 0, 0)
            r = c.post(rooms, headers=HN, json={"doctorId": dokter_id})
            cek("room tanpa booking -> 403", r.status_code == 403, str(r.status_code))
            cek("detail 'Booking dulu untuk konsultasi'", r.json().get("detail") == "Booking dulu untuk konsultasi")

            r = c.post("/api/appointments", headers=HC, json={"doctorId": dokter_id, "startsAt": slot_c})
            cek("booking pemilik 201", r.status_code == 201, str(r.status_code))
            r = c.post(rooms, headers=HC, json={"doctorId": dokter_id})
            cek("room dengan booking -> 200", r.status_code == 200, str(r.status_code))
            room_c = r.json().get("id")

            # penyerang punya booking sendiri (dokter lain) tapi bukan pemilik room
            doktor_lain = c.get("/api/doctors", headers=HX).json()[1]["id"]
            c.post("/api/appointments", headers=HX, json={"doctorId": doktor_lain, "startsAt": slot_c})

            cl_c = socket_user(token_of(HC))
            cl_x = socket_user(token_of(HX))

            # sebelum sesi
            ack = cl_c.call("sendMessage", {"roomId": room_c, "content": "terlalu cepat"}, timeout=10)
            cek("sebelum sesi ditolak", isinstance(ack, dict) and ack.get("ok") is False, str(ack))
            cek("kode sebelum sesi", (ack or {}).get("error") == "sesi_belum_dibuka_atau_selesai", str(ack))

            # di dalam sesi
            booking.now_utc = lambda: datetime(2026, 12, 12, 2, 5, 0)
            ack = cl_x.call("joinRoom", {"roomId": room_c}, timeout=10)
            cek("penyerang joinRoom ditolak", isinstance(ack, dict) and ack.get("ok") is False, str(ack))
            ack = cl_x.call("sendMessage", {"roomId": room_c, "content": "nyelonong"}, timeout=10)
            cek("penyerang sendMessage ditolak", isinstance(ack, dict) and ack.get("ok") is False, str(ack))
            r = c.get(f"/api/chat/{room_c}/messages", headers=HX)
            cek("penyerang GET messages -> 404", r.status_code == 404, str(r.status_code))

            ack = cl_c.call("joinRoom", {"roomId": room_c}, timeout=10)
            cek("pemilik joinRoom ok", isinstance(ack, dict) and ack.get("ok") is True, str(ack))
            ack = cl_c.call("sendMessage", {"roomId": room_c, "content": "halo dok"}, timeout=10)
            cek("pemilik kirim di dalam sesi ok", isinstance(ack, dict) and ack.get("ok") is True, str(ack))
            ack = cl_c.call("sendMessage", {"roomId": room_c, "content": "x" * 2001}, timeout=10)
            cek("2001 karakter ditolak", (ack or {}).get("error") == "pesan_terlalu_panjang", str(ack))
            ack = cl_c.call("sendMessage", {"roomId": room_c, "content": "   "}, timeout=10)
            cek("pesan kosong ditolak", (ack or {}).get("error") == "pesan_kosong", str(ack))

            # setelah sesi
            booking.now_utc = lambda: datetime(2026, 12, 12, 2, 31, 0)
            ack = cl_c.call("sendMessage", {"roomId": room_c, "content": "telat"}, timeout=10)
            cek("setelah sesi ditolak", isinstance(ack, dict) and ack.get("ok") is False, str(ack))
            msgs = c.get(f"/api/chat/{room_c}/messages", headers=HC).json()
            cek("hanya pesan sesi yang tersimpan", [m["content"] for m in msgs] == ["halo dok"], str(msgs))

            # booking dibatalkan -> chat ditolak
            HW, uidw, _ = user_baru("Chat Batal")
            ids24.append(uidw)
            booking.now_utc = lambda: datetime(2026, 12, 10, 3, 0, 0)
            r = c.post("/api/appointments", headers=HW, json={"doctorId": dokter_id, "startsAt": "2026-12-12T03:00:00Z"})
            appt_w = r.json().get("id")
            room_w = c.post(rooms, headers=HW, json={"doctorId": dokter_id}).json().get("id")
            c.delete(f"/api/appointments/{appt_w}", headers=HW)
            booking.now_utc = lambda: datetime(2026, 12, 12, 3, 5, 0)
            cl_w = socket_user(token_of(HW))
            cl_w.call("joinRoom", {"roomId": room_w}, timeout=10)
            ack = cl_w.call("sendMessage", {"roomId": room_w, "content": "batal"}, timeout=10)
            cek("booking dibatalkan -> ditolak", isinstance(ack, dict) and ack.get("ok") is False, str(ack))
        except Exception as exc:  # noqa: BLE001
            cek("chat gating", False, f"{type(exc).__name__}: {exc}")
        finally:
            booking.now_utc = jam_asli24
            for cl in sockets24:
                try:
                    cl.disconnect()
                except Exception:  # noqa: BLE001
                    pass
            with SessionLocal() as db:
                db.query(Appointment).filter(Appointment.user_id.in_(ids24)).delete(
                    synchronize_session=False
                )
                db.commit()

        # ── akun dokter: login, register diblokir, migrasi, seed ──
        print("\n[25] akun dokter: login, migrasi kolom, seed idempoten")
        r = c.post("/api/auth/login", json={"email": "anindya@blume.id", "password": "dokter1234"})
        cek("login dokter 200", r.status_code == 200, str(r.status_code))
        r = c.post("/api/auth/register", json={"name": "Palsu", "email": "anindya@blume.id", "password": "rahasia123"})
        cek("register email dokter -> 400", r.status_code == 400, str(r.status_code))
        cek("detail 'Email sudah terdaftar'", r.json().get("detail") == "Email sudah terdaftar")
        try:
            import tempfile

            from sqlalchemy import create_engine, func, select, text
            from sqlalchemy.orm import Session as OrmSession

            from app.migrations import ensure_columns
            from app.models import Doctor, User
            from app.seed import link_doctor_accounts

            tmpdir = tempfile.mkdtemp()
            eng = create_engine(f"sqlite:///{tmpdir}/lama.db")
            with eng.begin() as conn:
                conn.execute(text(
                    "CREATE TABLE users (id VARCHAR(32) PRIMARY KEY, name VARCHAR(120), email VARCHAR(190),"
                    " password_hash VARCHAR(255), avatar_url VARCHAR(500), phone VARCHAR(30), created_at DATETIME)"
                ))
                conn.execute(text(
                    "CREATE TABLE doctors (id VARCHAR(32) PRIMARY KEY, name VARCHAR(120), email VARCHAR(190),"
                    " avatar_url VARCHAR(500), specialization VARCHAR(120), hospital VARCHAR(190),"
                    " rating FLOAT, is_online BOOLEAN, price INTEGER)"
                ))
                conn.execute(text(
                    "CREATE TABLE appointments (id VARCHAR(32) PRIMARY KEY, user_id VARCHAR(32),"
                    " doctor_id VARCHAR(32), starts_at DATETIME, note TEXT, status VARCHAR(12), created_at DATETIME)"
                ))
                conn.execute(text(
                    "INSERT INTO users (id, name, email, password_hash) VALUES ('u1', 'Pasien', 'x@blume.id', 'h')"
                ))
                conn.execute(text(
                    "INSERT INTO doctors (id, name, email, specialization, is_online)"
                    " VALUES ('d1', 'dr. X', 'x@blume.id', 'Kulit', 1), ('d2', 'dr. Y', 'y@blume.id', 'Kulit', 1)"
                ))
            ensure_columns(eng)
            ensure_columns(eng)  # kedua kali tanpa error
            with eng.connect() as conn:
                kol = {
                    t: {row[1] for row in conn.execute(text(f"PRAGMA table_info({t})"))}
                    for t in ("users", "doctors", "appointments")
                }
            cek("kolom users.role ada", "role" in kol["users"])
            cek("kolom doctors.user_id ada", "user_id" in kol["doctors"])
            cek("kolom appointments.detection_id ada", "detection_id" in kol["appointments"])
            with OrmSession(eng) as s:
                link_doctor_accounts(s)
                pasien = s.get(User, "u1")
                cek("pasien bentrok email tetap pasien", pasien.role == "patient", pasien.role)
                cek("dokter bentrok dilewati", s.get(Doctor, "d1").user_id is None)
                d2 = s.get(Doctor, "d2")
                cek("dokter lain tertaut ke akun dokter", d2.user_id is not None and d2.user.role == "doctor")
            eng.dispose()

            with SessionLocal() as s:
                link_doctor_accounts(s)
                n = s.scalar(select(func.count()).select_from(User).where(User.role == "doctor"))
                cek("seed idempoten: 5 akun dokter", n == 5, str(n))
        except Exception as exc:  # noqa: BLE001
            cek("migrasi & seed dokter", False, f"{type(exc).__name__}: {exc}")

        # ── role pasien/dokter + penjaga endpoint ──
        print("\n[26] role di auth, endpoint pasien vs dokter")
        r = c.post("/api/auth/login", json={"email": "anindya@blume.id", "password": "dokter1234"})
        du = r.json().get("user", {}) if r.status_code == 200 else {}
        HD = {"Authorization": f"Bearer {r.json().get('token')}"} if r.status_code == 200 else {}
        dokter_anindya = next(
            (d for d in c.get("/api/doctors", headers=HD).json() if d.get("email") == "anindya@blume.id"), {}
        )
        cek("login dokter role=doctor", du.get("role") == "doctor", str(du.get("role")))
        cek("doctorId = id dokter Anindya", du.get("doctorId") == dokter_anindya.get("id"))
        cek("nama dari profil dokter", du.get("name") == dokter_anindya.get("name"))
        prof = c.get("/api/auth/profile", headers=HD).json()
        cek("profile dokter role/doctorId", prof.get("role") == "doctor" and prof.get("doctorId") == dokter_anindya.get("id"))
        HP26, _, _ = user_baru("Pasien Role")
        prof = c.get("/api/auth/profile", headers=HP26).json()
        cek("pasien role=patient, doctorId null", prof.get("role") == "patient" and prof.get("doctorId") is None, str(prof))

        khusus_pasien = [
            ("GET", "/api/detection/history", None),
            ("POST", "/api/appointments", {"doctorId": dokter_anindya.get("id"), "startsAt": "2026-12-12T02:00:00Z"}),
            ("GET", "/api/appointments", None),
            ("POST", "/api/chat/rooms", {"doctorId": dokter_anindya.get("id")}),
        ]
        for method, url, body in khusus_pasien:
            r = c.request(method, url, headers=HD, json=body)
            cek(f"dokter {method} {url} -> 403", r.status_code == 403, str(r.status_code))
            body_json = r.json()
            detail = body_json.get("detail") if isinstance(body_json, dict) else None
            cek(f"detail 'Khusus akun pasien' ({url})", detail == "Khusus akun pasien", str(detail))
        r = c.patch("/api/auth/profile", headers=HD, json={"name": "Ganti"})
        cek("dokter PATCH profile -> 403", r.status_code == 403, str(r.status_code))
        r = c.post("/api/auth/avatar", headers=HD, files={"image": ("a.jpg", gambar_jpeg(), "image/jpeg")})
        cek("dokter upload avatar -> 403", r.status_code == 403, str(r.status_code))
        r = c.request("DELETE", "/api/auth/account", headers=HD, json={"password": "dokter1234"})
        cek("dokter hapus akun -> 403", r.status_code == 403, str(r.status_code))
        r = c.post("/api/auth/change-password", headers=HD, json={"currentPassword": "dokter1234", "newPassword": "dokter12345"})
        cek("dokter ganti password -> 200", r.status_code == 200, str(r.status_code))
        c.post("/api/auth/change-password", headers=HD, json={"currentPassword": "dokter12345", "newPassword": "dokter1234"})

        # ── lampiran scan pada booking ──
        print("\n[27] booking + lampiran scan")
        jam_asli27 = booking.now_utc
        try:
            booking.now_utc = lambda: datetime(2026, 12, 10, 3, 0, 0)
            HP27, _, _ = user_baru("Pasien Scan")
            HL27, _, _ = user_baru("Pasien Lain Scan")
            dok27 = c.get("/api/doctors", headers=HP27).json()[2]["id"]

            def scan_id(h: dict) -> str:
                rr = c.post("/api/detection", headers=h, files={"image": ("s.jpg", gambar_jpeg(), "image/jpeg")})
                return rr.json().get("id", "")

            s1, s2, s_lain = scan_id(HP27), scan_id(HP27), scan_id(HL27)
            apt = "/api/appointments"
            r = c.post(apt, headers=HP27, json={"doctorId": dok27, "startsAt": "2026-12-11T02:00:00Z", "detectionId": s1})
            cek("booking + scan 201", r.status_code == 201, str(r.status_code))
            b1 = r.json()
            det = b1.get("detection") or {}
            cek("detection.id cocok", det.get("id") == s1, str(det))
            cek("detection ringkas terisi", bool(det.get("diseaseName")) and "/uploads/" in (det.get("imageUrl") or ""))
            r = c.post(apt, headers=HP27, json={"doctorId": dok27, "startsAt": "2026-12-11T02:30:00Z", "detectionId": s_lain})
            cek("scan milik orang lain -> 404", r.status_code == 404, str(r.status_code))
            cek("detail 'Deteksi tidak ditemukan'", r.json().get("detail") == "Deteksi tidak ditemukan")
            r = c.post(apt, headers=HP27, json={"doctorId": dok27, "startsAt": "2026-12-11T02:30:00Z"})
            cek("tanpa scan -> detection null", r.status_code == 201 and r.json().get("detection") is None)
            r = c.post(apt, headers=HP27, json={"doctorId": dok27, "startsAt": "2026-12-11T03:00:00Z", "detectionId": s2})
            b3 = r.json()

            c.delete(f"/api/detection/{s1}", headers=HP27)
            r = c.get(f"{apt}/{b1.get('id')}", headers=HP27)
            cek("hapus scan -> lampiran null (200)", r.status_code == 200 and r.json().get("detection") is None, str(r.status_code))
            c.delete("/api/detection", headers=HP27)
            r = c.get(f"{apt}/{b3.get('id')}", headers=HP27)
            cek("hapus semua scan -> lampiran null", r.status_code == 200 and r.json().get("detection") is None)
            lst = c.get(apt, headers=HP27)
            cek("list booking tetap 200", lst.status_code == 200, str(lst.status_code))
        except Exception as exc:  # noqa: BLE001
            cek("lampiran scan", False, f"{type(exc).__name__}: {exc}")
        finally:
            booking.now_utc = jam_asli27

        # ── endpoint dokter ──
        print("\n[28] /api/doctor: jadwal, scan, room, status online")
        jam_asli28 = booking.now_utc
        ids28: list[str] = []
        try:
            booking.now_utc = lambda: datetime(2026, 12, 10, 3, 0, 0)
            HP28, uid28, _ = user_baru("Pasien Dokter")
            HQ28, uidq28, _ = user_baru("Pasien Bagas")
            ids28 += [uid28, uidq28]
            anindya_id = dokter_anindya.get("id")
            bagas_id = next(d["id"] for d in c.get("/api/doctors", headers=HP28).json() if d.get("email") == "bagas@blume.id")
            sid28 = c.post("/api/detection", headers=HP28, files={"image": ("s.jpg", gambar_jpeg(), "image/jpeg")}).json().get("id")
            apt = "/api/appointments"
            s1 = c.post(apt, headers=HP28, json={"doctorId": anindya_id, "startsAt": "2026-12-11T02:00:00Z", "note": "gatal di lengan", "detectionId": sid28}).json()
            s2 = c.post(apt, headers=HP28, json={"doctorId": anindya_id, "startsAt": "2026-12-11T04:00:00Z"}).json()
            sb = c.post(apt, headers=HQ28, json={"doctorId": bagas_id, "startsAt": "2026-12-11T02:00:00Z"}).json()

            r = c.get("/api/doctor/appointments", headers=HP28)
            cek("pasien di /api/doctor -> 403", r.status_code == 403, str(r.status_code))
            cek("detail 'Khusus akun dokter'", r.json().get("detail") == "Khusus akun dokter")

            r = c.get("/api/doctor/appointments", headers=HD, params={"date": "2026-12-11"})
            cek("dokter list jadwal 200", r.status_code == 200, str(r.status_code))
            daftar = {a["id"]: a for a in (r.json() if r.status_code == 200 else [])}
            cek("memuat S1 & S2", s1.get("id") in daftar and s2.get("id") in daftar)
            cek("tidak memuat booking dokter lain", sb.get("id") not in daftar)
            a1 = daftar.get(s1.get("id"), {})
            cek("S1 patient.name + note", (a1.get("patient") or {}).get("name") == "Pasien Dokter" and a1.get("note") == "gatal di lengan", str(a1))
            cek("S1 detection terisi", (a1.get("detection") or {}).get("id") == sid28)
            cek("S2 detection null", daftar.get(s2.get("id"), {}).get("detection", "x") is None)
            r = c.get("/api/doctor/appointments", headers=HD, params={"date": "2026-12-11"})
            cek("filter tanggal memuat S1", s1.get("id") in {a["id"] for a in r.json()})
            r = c.get("/api/doctor/appointments", headers=HD, params={"date": "2026-12-12"})
            cek("filter tanggal lain kosong dari S1", s1.get("id") not in {a["id"] for a in r.json()})

            r = c.get(f"/api/doctor/appointments/{s1.get('id')}", headers=HD)
            cek("detail S1 200", r.status_code == 200 and r.json().get("phase") == "upcoming", str(r.status_code))
            r = c.get(f"/api/doctor/appointments/{sb.get('id')}", headers=HD)
            cek("booking dokter lain -> 404", r.status_code == 404, str(r.status_code))
            r = c.get(f"/api/doctor/appointments/{s1.get('id')}/detection", headers=HD)
            cek("scan S1 200", r.status_code == 200 and bool(r.json().get("diseaseName")), str(r.status_code))
            r = c.get(f"/api/doctor/appointments/{s2.get('id')}/detection", headers=HD)
            cek("scan S2 (tanpa lampiran) -> 404", r.status_code == 404, str(r.status_code))
            r = c.get(f"/api/doctor/appointments/{sb.get('id')}/detection", headers=HD)
            cek("scan booking dokter lain -> 404", r.status_code == 404, str(r.status_code))

            room_pasien = c.post("/api/chat/rooms", headers=HP28, json={"doctorId": anindya_id}).json().get("id")
            r1 = c.post(f"/api/doctor/appointments/{s1.get('id')}/room", headers=HD)
            r2 = c.post(f"/api/doctor/appointments/{s1.get('id')}/room", headers=HD)
            cek("room dokter 200", r1.status_code == 200, str(r1.status_code))
            cek("room sama dengan room pasien", r1.json().get("id") == r2.json().get("id") == room_pasien)
            r = c.post(f"/api/doctor/appointments/{sb.get('id')}/room", headers=HD)
            cek("room booking dokter lain -> 404", r.status_code == 404, str(r.status_code))

            booking.now_utc = lambda: datetime(2026, 12, 11, 2, 5, 0)  # di dalam S1
            rooms = {x["roomId"]: x for x in c.get("/api/doctor/rooms", headers=HD).json()}
            x = rooms.get(room_pasien, {})
            cek("rooms: acuan S1 aktif", x.get("appointmentId") == s1.get("id") and x.get("phase") == "active", str(x))
            cek("rooms: nama pasien", (x.get("patient") or {}).get("name") == "Pasien Dokter")
            booking.now_utc = lambda: datetime(2026, 12, 11, 3, 0, 0)  # S1 selesai, S2 belum
            x = {y["roomId"]: y for y in c.get("/api/doctor/rooms", headers=HD).json()}.get(room_pasien, {})
            cek("rooms: acuan pindah ke S2", x.get("appointmentId") == s2.get("id") and x.get("phase") == "upcoming", str(x))

            r = c.patch("/api/doctor/me", headers=HD, json={"isOnline": False})
            cek("PATCH /me 200", r.status_code == 200, str(r.status_code))
            cek("isOnline false tersimpan", c.get(f"/api/doctors/{anindya_id}", headers=HP28).json().get("isOnline") is False)
            c.patch("/api/doctor/me", headers=HD, json={"isOnline": True})
        except Exception as exc:  # noqa: BLE001
            cek("endpoint dokter", False, f"{type(exc).__name__}: {exc}")
        finally:
            booking.now_utc = jam_asli28
            with SessionLocal() as db:
                db.query(Appointment).filter(Appointment.user_id.in_(ids28)).delete(synchronize_session=False)
                db.commit()

        # ── chat dua arah: dokter join & membalas saat sesi ──
        print("\n[29] chat dokter: join, kirim saat sesi, akses dokter lain")
        jam_asli29 = booking.now_utc
        ids29: list[str] = []
        sockets29: list = []

        def socket29(tok: str):
            cl = socketio.Client(logger=False, engineio_logger=False)
            cl.connect(BASE, auth={"token": tok}, transports=["websocket"], wait_timeout=10)
            sockets29.append(cl)
            return cl

        try:
            booking.now_utc = lambda: datetime(2026, 12, 10, 3, 0, 0)
            HP29, uid29, _ = user_baru("Pasien Chat Dokter")
            ids29.append(uid29)
            anindya_id = dokter_anindya.get("id")
            apt = "/api/appointments"
            c.post(apt, headers=HP29, json={"doctorId": anindya_id, "startsAt": "2026-12-11T02:00:00Z"})
            c.post(apt, headers=HP29, json={"doctorId": anindya_id, "startsAt": "2026-12-12T02:00:00Z"})
            room29 = c.post("/api/chat/rooms", headers=HP29, json={"doctorId": anindya_id}).json().get("id")
            rb = c.post("/api/auth/login", json={"email": "bagas@blume.id", "password": "dokter1234"}).json()
            HB29 = {"Authorization": f"Bearer {rb.get('token')}"}

            cl_d = socket29(HD["Authorization"].split(" ", 1)[1])
            cl_p = socket29(HP29["Authorization"].split(" ", 1)[1])
            cl_b = socket29(rb.get("token"))
            diterima: list[dict] = []
            cl_p.on("receiveMessage", lambda data: diterima.append(data))

            ack = cl_d.call("sendMessage", {"roomId": room29, "content": "terlalu cepat"}, timeout=10)
            cek("dokter sebelum sesi ditolak", (ack or {}).get("error") == "sesi_belum_dibuka_atau_selesai", str(ack))

            booking.now_utc = lambda: datetime(2026, 12, 11, 2, 5, 0)  # sesi pertama
            ack = cl_d.call("joinRoom", {"roomId": room29}, timeout=10)
            cek("dokter joinRoom ok", (ack or {}).get("ok") is True, str(ack))
            cl_p.call("joinRoom", {"roomId": room29}, timeout=10)
            cl_p.call("sendMessage", {"roomId": room29, "content": "halo dok"}, timeout=10)
            ack = cl_d.call("sendMessage", {"roomId": room29, "content": "halo dari dokter"}, timeout=10)
            cek("dokter kirim di dalam sesi ok", (ack or {}).get("ok") is True, str(ack))
            for _ in range(30):
                if any(m.get("content") == "halo dari dokter" for m in diterima):
                    break
                time.sleep(0.1)
            dari_dokter = next((m for m in diterima if m.get("content") == "halo dari dokter"), {})
            cek("pasien menerima pesan dokter", bool(dari_dokter))
            cek("senderId = id akun dokter", dari_dokter.get("senderId") == du.get("id"), str(dari_dokter.get("senderId")))

            ack = cl_b.call("joinRoom", {"roomId": room29}, timeout=10)
            cek("dokter lain joinRoom ditolak", (ack or {}).get("error") == "room_tidak_valid", str(ack))
            ack = cl_b.call("sendMessage", {"roomId": room29, "content": "nyelonong"}, timeout=10)
            cek("dokter lain sendMessage ditolak", (ack or {}).get("error") == "room_tidak_valid", str(ack))
            r = c.get(f"/api/chat/{room29}/messages", headers=HB29)
            cek("dokter lain GET messages -> 404", r.status_code == 404, str(r.status_code))

            booking.now_utc = lambda: datetime(2026, 12, 11, 2, 31, 0)  # sesi pertama selesai
            ack = cl_d.call("sendMessage", {"roomId": room29, "content": "telat"}, timeout=10)
            cek("dokter setelah sesi ditolak", (ack or {}).get("ok") is False, str(ack))

            booking.now_utc = lambda: datetime(2026, 12, 12, 2, 5, 0)  # sesi kedua aktif
            ack = cl_d.call("sendMessage", {"roomId": room29, "content": "sesi kedua"}, timeout=10)
            cek("dokter kirim di sesi kedua ok", (ack or {}).get("ok") is True, str(ack))

            r = c.get(f"/api/chat/{room29}/messages", headers=HD)
            isi = [m["content"] for m in r.json()] if r.status_code == 200 else []
            cek("dokter GET messages 200", r.status_code == 200, str(r.status_code))
            cek("riwayat memuat pesan dua arah", isi == ["halo dok", "halo dari dokter", "sesi kedua"], str(isi))
        except Exception as exc:  # noqa: BLE001
            cek("chat dokter", False, f"{type(exc).__name__}: {exc}")
        finally:
            booking.now_utc = jam_asli29
            for cl in sockets29:
                try:
                    cl.disconnect()
                except Exception:  # noqa: BLE001
                    pass
            with SessionLocal() as db:
                db.query(Appointment).filter(Appointment.user_id.in_(ids29)).delete(synchronize_session=False)
                db.commit()

        # ── profil dokter ──
        print("\n[30] profil dokter: bio, tarif, rumah sakit, foto")
        anindya_id = dokter_anindya.get("id")
        asli30 = c.get(f"/api/doctors/{anindya_id}", headers=HD).json()
        try:
            r = c.patch("/api/doctor/me", headers=HD, json={"bio": "Fokus jerawat", "price": 120000, "hospital": "RS Uji"})
            b = r.json() if r.status_code == 200 else {}
            cek("PATCH bio/tarif/RS 200", r.status_code == 200, str(r.status_code))
            cek("bio dan RS berubah", b.get("bio") == "Fokus jerawat" and b.get("hospital") == "RS Uji", str(b))
            cek("tarif dari dokter diabaikan (tetap seperti semula)", b.get("price") == asli30.get("price"), f"{b.get('price')} vs {asli30.get('price')}")
            HP30, _, _ = user_baru("Pasien Bio")
            cek("pasien melihat bio", c.get(f"/api/doctors/{anindya_id}", headers=HP30).json().get("bio") == "Fokus jerawat")
            r = c.patch("/api/doctor/me", headers=HD, json={"bio": "x" * 301})
            cek("bio 301 karakter -> 422", r.status_code == 422, str(r.status_code))
            r = c.patch("/api/doctor/me", headers=HD, json={"isOnline": False})
            cek("PATCH isOnline saja tidak mengubah bio", r.json().get("bio") == "Fokus jerawat" and r.json().get("isOnline") is False, str(r.json()))
            c.patch("/api/doctor/me", headers=HD, json={"isOnline": True})
            r = c.post("/api/doctor/me/avatar", headers=HD, files={"image": ("a.jpg", gambar_jpeg(), "image/jpeg")})
            url = r.json().get("avatarUrl") or "" if r.status_code == 200 else ""
            cek("upload foto dokter 200", r.status_code == 200, str(r.status_code))
            cek("avatarUrl di /uploads/avatars/", "/uploads/avatars/" in url, url)
            cek("profil auth dokter ikut foto baru", c.get("/api/auth/profile", headers=HD).json().get("avatarUrl") == url)
            r = c.post("/api/doctor/me/avatar", headers=HD, files={"image": ("a.txt", b"bukan gambar", "text/plain")})
            cek("upload bukan gambar -> 400", r.status_code == 400, str(r.status_code))
            r = c.post("/api/doctor/me/avatar", headers=HP30, files={"image": ("a.jpg", gambar_jpeg(), "image/jpeg")})
            cek("pasien upload foto dokter -> 403", r.status_code == 403, str(r.status_code))
        except Exception as exc:  # noqa: BLE001
            cek("profil dokter", False, f"{type(exc).__name__}: {exc}")
        finally:
            c.patch("/api/doctor/me", headers=HD, json={
                "bio": asli30.get("bio") or "", "hospital": asli30.get("hospital") or "",
            })

        # ── perbaikan kecil portal dokter ──
        print("\n[31] jadwal default hari ini, scan booking batal, booking acuan room")
        jam_asli31 = booking.now_utc
        ids31: list[str] = []
        try:
            booking.now_utc = lambda: datetime(2026, 12, 10, 3, 0, 0)  # 10:00 WIB, 10 Des
            HP31, uid31, _ = user_baru("Pasien Acuan")
            ids31.append(uid31)
            anindya_id = dokter_anindya.get("id")
            apt = "/api/appointments"
            sid31 = c.post("/api/detection", headers=HP31, files={"image": ("s.jpg", gambar_jpeg(), "image/jpeg")}).json().get("id")
            ba = c.post(apt, headers=HP31, json={"doctorId": anindya_id, "startsAt": "2026-12-10T05:00:00Z"}).json()
            bb = c.post(apt, headers=HP31, json={"doctorId": anindya_id, "startsAt": "2026-12-10T07:00:00Z"}).json()
            bc = c.post(apt, headers=HP31, json={"doctorId": anindya_id, "startsAt": "2026-12-11T06:00:00Z", "detectionId": sid31}).json()
            hari_ini = {a["id"] for a in c.get("/api/doctor/appointments", headers=HD).json()}
            cek("tanpa date memuat booking hari ini", ba.get("id") in hari_ini and bb.get("id") in hari_ini)
            cek("tanpa date tidak memuat booking besok", bc.get("id") not in hari_ini)

            c.delete(f"{apt}/{bc.get('id')}", headers=HP31)
            r = c.get(f"/api/doctor/appointments/{bc.get('id')}", headers=HD)
            cek("booking batal: detection null", r.status_code == 200 and r.json().get("detection") is None, str(r.json().get("detection")))
            r = c.get(f"/api/doctor/appointments/{bc.get('id')}/detection", headers=HD)
            cek("booking batal: GET detection -> 404", r.status_code == 404, str(r.status_code))

            booking.now_utc = lambda: datetime(2026, 12, 10, 7, 5, 0)  # A selesai, B aktif
            r = c.post(f"/api/doctor/appointments/{ba.get('id')}/room", headers=HD)
            cek("room dari booking lama -> acuan booking aktif", r.json().get("referenceAppointmentId") == bb.get("id"), str(r.json()))
        except Exception as exc:  # noqa: BLE001
            cek("perbaikan portal dokter", False, f"{type(exc).__name__}: {exc}")
        finally:
            booking.now_utc = jam_asli31
            with SessionLocal() as db:
                db.query(Appointment).filter(Appointment.user_id.in_(ids31)).delete(synchronize_session=False)
                db.commit()

        # ── jam praktik dokter ──
        print("\n[32] jam praktik mingguan + tanggal tutup")
        jam_asli32 = booking.now_utc
        ids32: list[str] = []
        bagas32 = ""
        try:
            booking.now_utc = lambda: datetime(2026, 12, 10, 3, 0, 0)  # Kamis 10 Des, 10:00 WIB
            rb = c.post("/api/auth/login", json={"email": "bagas@blume.id", "password": "dokter1234"}).json()
            HB32 = {"Authorization": f"Bearer {rb.get('token')}"}
            bagas32 = rb.get("user", {}).get("doctorId", "")
            HP32, uid32, _ = user_baru("Pasien Jadwal")
            ids32.append(uid32)
            apt = "/api/appointments"

            r = c.get("/api/doctor/schedule", headers=HB32)
            j = r.json() if r.status_code == 200 else {}
            cek("GET schedule 200 default", r.status_code == 200 and j.get("isDefault") is True, str(j)[:120])
            cek("default 7 hari 09:00-17:00", len(j.get("weekly", [])) == 7 and all(
                w.get("start") == "09:00" and w.get("end") == "17:00" for w in j.get("weekly", [])))
            slots = c.get(f"/api/doctors/{bagas32}/slots", headers=HP32, params={"date": "2026-12-14"}).json()
            cek("default: 16 slot", len(slots) == 16, str(len(slots)))

            lama = c.post(apt, headers=HP32, json={"doctorId": bagas32, "startsAt": "2026-12-15T02:00:00Z"}).json()
            cek("booking Selasa sebelum jadwal diubah 201", bool(lama.get("id")), str(lama)[:120])

            r = c.put("/api/doctor/schedule", headers=HB32, json={"weekly": [{"weekday": 0, "start": "10:00", "end": "12:00"}], "closures": []})
            cek("PUT jadwal Senin saja 200", r.status_code == 200 and r.json().get("isDefault") is False, r.text[:160])
            slots = c.get(f"/api/doctors/{bagas32}/slots", headers=HP32, params={"date": "2026-12-14"}).json()
            cek("Senin: 4 slot mulai 10:00 WIB", len(slots) == 4 and slots[0]["startsAt"] == "2026-12-14T03:00:00Z", str(slots)[:160])
            slots = c.get(f"/api/doctors/{bagas32}/slots", headers=HP32, params={"date": "2026-12-15"}).json()
            cek("Selasa libur: 0 slot", slots == [], str(slots)[:120])
            r = c.post(apt, headers=HP32, json={"doctorId": bagas32, "startsAt": "2026-12-15T03:00:00Z"})
            cek("booking baru di hari libur -> 400", r.status_code == 400, str(r.status_code))
            r = c.post(apt, headers=HP32, json={"doctorId": bagas32, "startsAt": "2026-12-14T02:00:00Z"})
            cek("booking Senin 09:00 (di luar jam) -> 400", r.status_code == 400, str(r.status_code))
            mine = {a["id"]: a for a in c.get(apt, headers=HP32).json()}
            cek("booking lama tetap ada di daftar pasien", mine.get(lama.get("id"), {}).get("status") == "booked")
            dl = {a["id"] for a in c.get("/api/doctor/appointments", headers=HB32, params={"date": "2026-12-15"}).json()}
            cek("booking lama tetap ada di jadwal dokter", lama.get("id") in dl)

            r = c.put("/api/doctor/schedule", headers=HB32, json={"weekly": [{"weekday": 0, "start": "10:00", "end": "12:00"}], "closures": ["2026-12-14"]})
            cek("PUT tanggal tutup 200", r.status_code == 200 and r.json().get("closures") == ["2026-12-14"], r.text[:160])
            slots = c.get(f"/api/doctors/{bagas32}/slots", headers=HP32, params={"date": "2026-12-14"}).json()
            cek("tanggal tutup: 0 slot", slots == [], str(slots)[:120])
            r = c.post(apt, headers=HP32, json={"doctorId": bagas32, "startsAt": "2026-12-14T03:00:00Z"})
            cek("booking di tanggal tutup -> 400", r.status_code == 400, str(r.status_code))

            salah = [
                ("jam mulai 06:30", {"weekly": [{"weekday": 0, "start": "06:30", "end": "12:00"}], "closures": []}),
                ("jam 10:15", {"weekly": [{"weekday": 0, "start": "10:15", "end": "12:00"}], "closures": []}),
                ("selesai <= mulai", {"weekly": [{"weekday": 0, "start": "12:00", "end": "12:00"}], "closures": []}),
                ("selesai 21:30", {"weekly": [{"weekday": 0, "start": "20:00", "end": "21:30"}], "closures": []}),
                ("hari ganda", {"weekly": [{"weekday": 0, "start": "10:00", "end": "12:00"}, {"weekday": 0, "start": "13:00", "end": "14:00"}], "closures": []}),
                ("tutup +31 hari", {"weekly": [], "closures": ["2027-01-10"]}),
                ("tutup kemarin", {"weekly": [], "closures": ["2026-12-09"]}),
            ]
            for nama, body in salah:
                r = c.put("/api/doctor/schedule", headers=HB32, json=body)
                cek(f"{nama} -> 400", r.status_code == 400, f"{r.status_code} {r.text[:80]}")
            cek("jadwal tidak berubah setelah PUT gagal", c.get("/api/doctor/schedule", headers=HB32).json().get("closures") == ["2026-12-14"])
            r = c.put("/api/doctor/schedule", headers=HB32, json={"weekly": [{"weekday": 0, "start": "07:00", "end": "21:00"}], "closures": ["2027-01-09"]})
            cek("batas 07:00-21:00 dan +30 hari diterima", r.status_code == 200, r.text[:120])
            r = c.put("/api/doctor/schedule", headers=HB32, json={"weekly": [], "closures": []})
            cek("semua hari libur: bukan default", r.status_code == 200 and r.json().get("isDefault") is False and r.json().get("weekly") == [], r.text[:120])
            slots = c.get(f"/api/doctors/{bagas32}/slots", headers=HP32, params={"date": "2026-12-14"}).json()
            cek("semua hari libur: 0 slot", slots == [], str(len(slots)))
            r = c.get("/api/doctor/schedule", headers=HP32)
            cek("pasien GET schedule -> 403", r.status_code == 403, str(r.status_code))
        except Exception as exc:  # noqa: BLE001
            cek("jam praktik", False, f"{type(exc).__name__}: {exc}")
        finally:
            booking.now_utc = jam_asli32
            from app.models import DoctorClosure, DoctorSchedule  # noqa: E402,PLC0415
            with SessionLocal() as db:
                db.query(Appointment).filter(Appointment.user_id.in_(ids32)).delete(synchronize_session=False)
                db.query(DoctorSchedule).filter(DoctorSchedule.doctor_id == bagas32).delete(synchronize_session=False)
                db.query(DoctorClosure).filter(DoctorClosure.doctor_id == bagas32).delete(synchronize_session=False)
                db.commit()

        # ── catatan konsultasi + riwayat pasien ──
        print("\n[33] catatan konsultasi (draf/kirim) dan riwayat pasien")
        jam_asli33 = booking.now_utc
        ids33: list[str] = []
        try:
            booking.now_utc = lambda: datetime(2026, 12, 10, 3, 0, 0)
            HP33, uid33, _ = user_baru("Pasien Catatan")
            HL33, uidl33, _ = user_baru("Pasien Lain Catatan")
            ids33 += [uid33, uidl33]
            anindya_id = dokter_anindya.get("id")
            rb = c.post("/api/auth/login", json={"email": "bagas@blume.id", "password": "dokter1234"}).json()
            HB33 = {"Authorization": f"Bearer {rb.get('token')}"}
            bagas_id = rb.get("user", {}).get("doctorId", "")
            apt = "/api/appointments"
            b1 = c.post(apt, headers=HP33, json={"doctorId": anindya_id, "startsAt": "2026-12-10T05:00:00Z"}).json()["id"]
            b3 = c.post(apt, headers=HP33, json={"doctorId": anindya_id, "startsAt": "2026-12-10T06:00:00Z"}).json()["id"]
            b2 = c.post(apt, headers=HP33, json={"doctorId": anindya_id, "startsAt": "2026-12-11T05:00:00Z"}).json()["id"]
            b4 = c.post(apt, headers=HP33, json={"doctorId": anindya_id, "startsAt": "2026-12-12T05:00:00Z"}).json()["id"]
            bx = c.post(apt, headers=HP33, json={"doctorId": bagas_id, "startsAt": "2026-12-10T05:00:00Z"}).json()["id"]
            c.delete(f"{apt}/{b4}", headers=HP33)
            note = lambda b: f"/api/doctor/appointments/{b}/note"  # noqa: E731

            r = c.put(note(b1), headers=HD, json={"subjective": "gatal"})
            cek("sebelum sesi -> 400", r.status_code == 400 and r.json().get("detail") == "Catatan bisa ditulis sejak sesi dimulai", r.text[:100])
            r = c.get(note(b1), headers=HD)
            cek("catatan belum ada -> 404", r.status_code == 404, str(r.status_code))
            r = c.put(note(b4), headers=HD, json={"subjective": "x"})
            cek("booking batal -> 400", r.status_code == 400 and r.json().get("detail") == "Booking dibatalkan", r.text[:100])

            booking.now_utc = lambda: datetime(2026, 12, 10, 5, 5, 0)  # di dalam B1
            r = c.put(note(b1), headers=HD, json={"subjective": "gatal"})
            cek("PUT draf 200", r.status_code == 200 and r.json().get("status") == "draft", r.text[:160])
            cek("editableUntil = selesai + 7 hari", r.json().get("editableUntil") == "2026-12-17T05:30:00Z", str(r.json().get("editableUntil")))
            r = c.get(f"{apt}/{b1}/note", headers=HP33)
            cek("pasien: draf tidak terlihat (404)", r.status_code == 404, str(r.status_code))
            cek("pasien: hasNote false selama draf", c.get(f"{apt}/{b1}", headers=HP33).json().get("hasNote") is False)
            cek("dokter: noteStatus draft", c.get(f"/api/doctor/appointments/{b1}", headers=HD).json().get("noteStatus") == "draft")

            r = c.post(f"{note(b1)}/publish", headers=HD)
            p1 = r.json().get("publishedAt") if r.status_code == 200 else None
            cek("publish 200", r.status_code == 200 and r.json().get("status") == "published" and bool(p1), r.text[:160])
            r = c.get(f"{apt}/{b1}/note", headers=HP33)
            cek("pasien membaca catatan", r.status_code == 200 and r.json().get("subjective") == "gatal", r.text[:120])
            cek("pasien: hasNote true", c.get(f"{apt}/{b1}", headers=HP33).json().get("hasNote") is True)
            booking.now_utc = lambda: datetime(2026, 12, 10, 5, 10, 0)
            r = c.post(f"{note(b1)}/publish", headers=HD)
            cek("publish ulang idempoten", r.status_code == 200 and r.json().get("publishedAt") == p1, str(r.json().get("publishedAt")))
            c.put(note(b1), headers=HD, json={"plan": "salep"})
            pn = c.get(f"{apt}/{b1}/note", headers=HP33).json()
            cek("edit setelah kirim langsung terlihat", pn.get("plan") == "salep" and pn.get("subjective") == "gatal", str(pn)[:160])

            r = c.get(note(b1), headers=HB33)
            cek("dokter lain GET catatan -> 404", r.status_code == 404, str(r.status_code))
            r = c.get(f"{apt}/{b1}/note", headers=HL33)
            cek("pasien lain GET catatan -> 404", r.status_code == 404, str(r.status_code))
            r = c.put(note(bx), headers=HD, json={"subjective": "x"})
            cek("dokter PUT catatan booking dokter lain -> 404", r.status_code == 404, str(r.status_code))
            r = c.put(note(b1), headers=HD, json={"advice": "x" * 2001})
            cek("field > 2000 karakter -> 422", r.status_code == 422, str(r.status_code))

            booking.now_utc = lambda: datetime(2026, 12, 10, 6, 5, 0)  # di dalam B3
            r = c.post(f"{note(b3)}/publish", headers=HD)
            cek("publish tanpa catatan -> 400", r.status_code == 400 and r.json().get("detail") == "Catatan masih kosong", r.text[:100])
            c.put(note(b3), headers=HD, json={"subjective": "  "})
            r = c.post(f"{note(b3)}/publish", headers=HD)
            cek("publish catatan kosong -> 400", r.status_code == 400 and r.json().get("detail") == "Catatan masih kosong", r.text[:100])

            booking.now_utc = lambda: datetime(2026, 12, 17, 5, 31, 0)  # B1 selesai + 7 hari + 1 menit
            r = c.put(note(b1), headers=HD, json={"plan": "telat"})
            cek("lewat 7 hari -> 400", r.status_code == 400 and r.json().get("detail") == "Batas edit catatan 7 hari setelah sesi", r.text[:100])
            cek("pasien tetap membaca catatan lama", c.get(f"{apt}/{b1}/note", headers=HP33).json().get("plan") == "salep")

            booking.now_utc = lambda: datetime(2026, 12, 11, 5, 5, 0)  # di dalam B2
            r = c.get(f"/api/doctor/appointments/{b2}/history", headers=HD)
            hist = {a["id"]: a for a in (r.json() if r.status_code == 200 else [])}
            cek("riwayat 200", r.status_code == 200, str(r.status_code))
            cek("riwayat memuat B1 (published)", hist.get(b1, {}).get("noteStatus") == "published", str(hist.get(b1))[:120])
            cek("riwayat memuat B3 (draft)", hist.get(b3, {}).get("noteStatus") == "draft")
            cek("riwayat tanpa booking ini", b2 not in hist)
            cek("riwayat tanpa booking ke dokter lain", bx not in hist)
            urut = [a["startsAt"] for a in r.json()] if r.status_code == 200 else []
            cek("riwayat terbaru dulu", urut == sorted(urut, reverse=True), str(urut))
            r = c.get(f"/api/doctor/appointments/{b2}/history", headers=HB33)
            cek("dokter lain GET riwayat -> 404", r.status_code == 404, str(r.status_code))
        except Exception as exc:  # noqa: BLE001
            cek("catatan konsultasi", False, f"{type(exc).__name__}: {exc}")
        finally:
            booking.now_utc = jam_asli33
            with SessionLocal() as db:
                from app.models import ConsultationNote  # noqa: PLC0415
                select_ids = [a.id for a in db.query(Appointment).filter(Appointment.user_id.in_(ids33))]
                db.query(ConsultationNote).filter(ConsultationNote.appointment_id.in_(select_ids)).delete(synchronize_session=False)
                db.query(Appointment).filter(Appointment.user_id.in_(ids33)).delete(synchronize_session=False)
                db.commit()

        # ── notifikasi di dalam app ──
        print("\n[34] notifikasi: booking, batal, pesan, catatan, pengingat sesi, baca")
        jam_asli34 = booking.now_utc
        ids34: list[str] = []
        sockets34: list = []
        try:
            booking.now_utc = lambda: datetime(2026, 12, 10, 3, 0, 0)
            HP34, uid34, _ = user_baru("Pasien Notif")
            ids34.append(uid34)
            anindya_id = dokter_anindya.get("id")
            apt = "/api/appointments"
            notif = "/api/notifications"

            def daftar(h: dict) -> list[dict]:
                rr = c.get(notif, headers=h)
                return rr.json() if rr.status_code == 200 else []

            def jumlah(h: dict) -> int:
                return c.get(f"{notif}/unread-count", headers=h).json().get("count", -1)

            diterima: list[dict] = []
            cl_d = socketio.Client(logger=False, engineio_logger=False)
            cl_d.on("notification", lambda data: diterima.append(data))
            cl_d.connect(BASE, auth={"token": HD["Authorization"].split(" ", 1)[1]}, transports=["websocket"], wait_timeout=10)
            sockets34.append(cl_d)

            awal = jumlah(HD)
            b1 = c.post(apt, headers=HP34, json={"doctorId": anindya_id, "startsAt": "2026-12-10T05:00:00Z"}).json()["id"]
            cek("booking baru: unread dokter +1", jumlah(HD) == awal + 1)
            item = next((n for n in daftar(HD) if n.get("targetId") == b1), {})
            cek("item booking_new menunjuk booking", item.get("kind") == "booking_new" and item.get("targetType") == "appointment", str(item))
            for _ in range(30):
                if diterima:
                    break
                time.sleep(0.1)
            cek("socket dokter menerima event notification", any((d.get("item") or {}).get("targetId") == b1 for d in diterima), str(diterima)[:160])
            cek("event membawa unreadCount", all(isinstance(d.get("unreadCount"), int) for d in diterima))
            b2 = c.post(apt, headers=HP34, json={"doctorId": anindya_id, "startsAt": "2026-12-11T05:00:00Z"}).json()["id"]
            c.delete(f"{apt}/{b2}", headers=HP34)
            kinds = [n["kind"] for n in daftar(HD) if n.get("targetId") == b2]
            cek("batal: dokter dapat booking_cancelled", "booking_cancelled" in kinds, str(kinds))
            cek("pasien tidak dapat notifikasi booking sendiri", jumlah(HP34) == 0, str(jumlah(HP34)))

            # pesan: pasien di room, dokter tidak
            booking.now_utc = lambda: datetime(2026, 12, 10, 5, 5, 0)
            room34 = c.post("/api/chat/rooms", headers=HP34, json={"doctorId": anindya_id}).json().get("id")
            cl_p = socketio.Client(logger=False, engineio_logger=False)
            cl_p.connect(BASE, auth={"token": HP34["Authorization"].split(" ", 1)[1]}, transports=["websocket"], wait_timeout=10)
            sockets34.append(cl_p)
            cl_p.call("joinRoom", {"roomId": room34}, timeout=10)
            for isi in ("satu", "dua", "tiga"):
                cl_p.call("sendMessage", {"roomId": room34, "content": isi}, timeout=10)
            pesan = [n for n in daftar(HD) if n.get("kind") == "message" and n.get("targetId") == room34 and not n.get("read")]
            cek("3 pesan -> 1 notifikasi pesan", len(pesan) == 1, str(len(pesan)))
            cek("isi notifikasi = pesan terakhir", (pesan[0] if pesan else {}).get("body") == "tiga", str(pesan)[:120])
            cek("judul = nama pengirim", (pesan[0] if pesan else {}).get("title") == "Pasien Notif")
            c.post(f"{notif}/read-all", headers=HD)
            cl_d.call("joinRoom", {"roomId": room34}, timeout=10)
            cl_p.call("sendMessage", {"roomId": room34, "content": "empat"}, timeout=10)
            cek("penerima sedang di room: tanpa notifikasi", jumlah(HD) == 0, str(jumlah(HD)))
            cl_d.call("leaveRoom", {"roomId": room34}, timeout=10)
            cl_d.call("sendMessage", {"roomId": room34, "content": "balasan"}, timeout=10)
            cek("pasien di room: balasan dokter tanpa notifikasi", jumlah(HP34) == 0, str(jumlah(HP34)))
            cl_p.call("leaveRoom", {"roomId": room34}, timeout=10)
            cl_d.call("sendMessage", {"roomId": room34, "content": "sudah keluar?"}, timeout=10)
            pp = [n for n in daftar(HP34) if n.get("kind") == "message"]
            cek("pasien keluar room: dapat notifikasi pesan dokter", len(pp) == 1 and pp[0].get("body") == "sudah keluar?", str(pp)[:160])
            c.post(f"{notif}/read-all", headers=HP34)

            # catatan
            c.put(f"/api/doctor/appointments/{b1}/note", headers=HD, json={"subjective": "gatal"})
            cek("simpan draf: pasien tanpa notifikasi", jumlah(HP34) == 0)
            c.post(f"/api/doctor/appointments/{b1}/note/publish", headers=HD)
            np_ = [n for n in daftar(HP34) if n.get("kind") == "note_published"]
            cek("kirim catatan: pasien dapat note_published", len(np_) == 1 and np_[0].get("targetId") == b1, str(np_)[:160])
            c.post(f"/api/doctor/appointments/{b1}/note/publish", headers=HD)
            c.put(f"/api/doctor/appointments/{b1}/note", headers=HD, json={"plan": "salep"})
            cek("kirim ulang + edit: tidak menambah", len([n for n in daftar(HP34) if n.get("kind") == "note_published"]) == 1)

            # pengingat sesi
            booking.now_utc = lambda: datetime(2026, 12, 10, 3, 0, 0)
            b3 = c.post(apt, headers=HP34, json={"doctorId": anindya_id, "startsAt": "2026-12-10T07:00:00Z"}).json()["id"]
            b4 = c.post(apt, headers=HP34, json={"doctorId": anindya_id, "startsAt": "2026-12-10T06:30:00Z"}).json()["id"]
            booking.now_utc = lambda: datetime(2026, 12, 10, 6, 55, 0)  # 5 menit sebelum B3, B4 sudah mulai
            jumlah(HP34)
            jumlah(HP34)
            daftar(HP34)
            sp = [n for n in daftar(HP34) if n.get("kind") == "session_soon"]
            cek("pengingat pasien tepat 1 (B3)", len(sp) == 1 and sp[0].get("targetId") == b3, str([(n.get("targetId"), n.get("kind")) for n in sp]))
            sd = [n for n in daftar(HD) if n.get("kind") == "session_soon" and n.get("targetId") in (b3, b4)]
            cek("pengingat dokter tepat 1 (B3)", len(sd) == 1 and sd[0].get("targetId") == b3, str(len(sd)))
            jumlah(HD)
            cek("refresh dokter tidak menggandakan", len([n for n in daftar(HD) if n.get("kind") == "session_soon" and n.get("targetId") == b3]) == 1)
            booking.now_utc = lambda: datetime(2026, 12, 10, 6, 45, 0)  # di luar jendela B3 (15 menit sebelum)
            HP34b, uid34b, _ = user_baru("Pasien Jendela")
            ids34.append(uid34b)
            b5 = c.post(apt, headers=HP34b, json={"doctorId": anindya_id, "startsAt": "2026-12-10T07:30:00Z"}).json()["id"]
            booking.now_utc = lambda: datetime(2026, 12, 10, 7, 31, 0)  # B5 sudah mulai
            jumlah(HP34b)
            cek("setelah sesi mulai: tanpa pengingat", not [n for n in daftar(HP34b) if n.get("kind") == "session_soon"])
            _ = b5

            # baca
            semua = daftar(HP34)
            sid_n = next((n["id"] for n in semua if not n.get("read")), "")
            r = c.post(f"{notif}/{sid_n}/read", headers=HP34)
            cek("read satu 200", r.status_code == 200, str(r.status_code))
            cek("item jadi read", next((n for n in daftar(HP34) if n["id"] == sid_n), {}).get("read") is True)
            r = c.post(f"{notif}/{sid_n}/read", headers=HD)
            cek("read notifikasi orang lain -> 404", r.status_code == 404, str(r.status_code))
            r = c.post(f"{notif}/read-all", headers=HP34)
            cek("read-all 200 dan count 0", r.status_code == 200 and jumlah(HP34) == 0)
            cek("tanpa token -> 401", c.get(notif).status_code == 401)
        except Exception as exc:  # noqa: BLE001
            cek("notifikasi", False, f"{type(exc).__name__}: {exc}")
        finally:
            booking.now_utc = jam_asli34
            for cl in sockets34:
                try:
                    cl.disconnect()
                except Exception:  # noqa: BLE001
                    pass
            with SessionLocal() as db:
                db.query(Appointment).filter(Appointment.user_id.in_(ids34)).delete(synchronize_session=False)
                db.commit()

        # ── faskes terdekat ──
        print("\n[35] faskes terdekat: radius, urutan jarak, validasi (Jakarta + Tangerang)")
        try:
            HP35, _, _ = user_baru("Pasien Faskes")
            url = "/api/facilities/nearby"
            monas = {"lat": -6.1754, "lng": 106.8272}
            r = c.get(url, headers=HP35, params={**monas, "radiusKm": 10})
            cek("nearby 200", r.status_code == 200, str(r.status_code))
            data = r.json() if r.status_code == 200 else []
            cek("ada hasil di Jakarta Pusat radius 10 km", len(data) >= 3, str(len(data)))
            jarak = [d.get("distanceKm") for d in data]
            cek("urut jarak naik", jarak == sorted(jarak), str(jarak))
            cek("semua di dalam radius", all(j <= 10 for j in jarak), str(jarak))
            cek("item memuat nama, kota, alamat, koordinat", all(
                d.get("name") and d.get("city") and d.get("address") and isinstance(d.get("lat"), float) and isinstance(d.get("lng"), float)
                for d in data
            ), str(data[:1]))
            kecil = c.get(url, headers=HP35, params={**monas, "radiusKm": 1}).json()
            cek("radius 1 km lebih sedikit dari 10 km", len(kecil) < len(data), f"{len(kecil)} vs {len(data)}")
            luas = c.get(url, headers=HP35, params={**monas, "radiusKm": 50}).json()
            kota = {d.get("city") for d in luas}
            cek("radius 50 km mencakup Jakarta dan Tangerang", any("Tangerang" in k for k in kota) and any("Jakarta" in k for k in kota), str(kota))
            jauh = c.get(url, headers=HP35, params={"lat": -7.2575, "lng": 112.7521, "radiusKm": 50})
            cek("Surabaya: di luar cakupan -> daftar kosong", jauh.status_code == 200 and jauh.json() == [], str(jauh.text)[:80])
            cek("radius 0 -> 422", c.get(url, headers=HP35, params={**monas, "radiusKm": 0}).status_code == 422)
            cek("radius 51 -> 422", c.get(url, headers=HP35, params={**monas, "radiusKm": 51}).status_code == 422)
            cek("lat di luar rentang -> 422", c.get(url, headers=HP35, params={"lat": 120, "lng": 106.8, "radiusKm": 5}).status_code == 422)
            cek("tanpa lat/lng -> 422", c.get(url, headers=HP35).status_code == 422)
            cek("radius default 10 km", c.get(url, headers=HP35, params=monas).json() == data)
            cek("tanpa token -> 401", c.get(url, params=monas).status_code == 401)
        except Exception as exc:  # noqa: BLE001
            cek("faskes", False, f"{type(exc).__name__}: {exc}")

    print("\n" + "=" * 64)
    print(f"HASIL: {lolos} lolos, {gagal} gagal")
    print("=" * 64)
    return 0 if gagal == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
