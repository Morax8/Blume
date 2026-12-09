"""Verifikasi backend Blume yang sudah di-deploy (Modal / Oracle / mana pun).

Pakai:
    python scripts/verify_modal.py https://xxx.modal.run

Menguji: health, login, scan foto asli (multipart), history, static /uploads,
dan socket.io handshake + kirim pesan.
"""

from __future__ import annotations

import io
import sys
import threading
import time
from datetime import timedelta
from pathlib import Path

import httpx
from PIL import Image, ImageDraw

try:
    import socketio
except ImportError:
    socketio = None

# Aturan booking backend dipakai untuk mencari slot praktik yang valid.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
try:
    from app import booking as bk
    from app.database import SessionLocal
except Exception:  # noqa: BLE001
    bk = None
    SessionLocal = None

BASE = (sys.argv[1] if len(sys.argv) > 1 else "").rstrip("/")
lolos = gagal = 0


def cek(nama: str, kondisi: bool, detail: str = "") -> bool:
    global lolos, gagal
    if kondisi:
        lolos += 1
        print(f"  OK   {nama}" + (f" — {detail}" if detail else ""))
    else:
        gagal += 1
        print(f"  GAGAL {nama}" + (f" — {detail}" if detail else ""))
    return kondisi


def foto() -> bytes:
    """Gambar menyerupai kulit (bukan dummy abu-abu) supaya prediksi masuk akal."""
    img = Image.new("RGB", (720, 720), (212, 170, 156))
    d = ImageDraw.Draw(img)
    for x in range(50, 670, 48):
        for y in range(50, 670, 48):
            d.ellipse([x, y, x + 24, y + 24], fill=(176, 122, 112))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=92)
    return buf.getvalue()


def cari_slot(doctor_id: str):
    """Slot praktik valid berikutnya, memakai aturan booking backend sendiri.

    Dipakai karena chat dijaga booking: room butuh booking, dan pesan hanya
    bisa dikirim selama sesi berlangsung. Sejak portal dokter, validitas slot
    juga bergantung pada jadwal dan tanggal tutup dokter.
    """
    if bk is None or SessionLocal is None:
        return None
    db = SessionLocal()
    try:
        now = bk.now_utc()
        for hari in range(7):
            day = bk.today_wib(now) + timedelta(days=hari)
            for slot in bk.doctor_day_slots(db, doctor_id, day):
                if bk.slot_error(db, doctor_id, slot, now) is None:
                    return slot
        return None
    finally:
        db.close()


def main() -> int:
    if not BASE.startswith("http"):
        print("Pakai: python scripts/verify_modal.py https://xxx.modal.run")
        return 2

    print("=" * 62)
    print(f"VERIFIKASI: {BASE}")
    print("=" * 62)

    t0 = time.perf_counter()
    # Modal kadang menjawab 303 (redirect ke URL regional) saat container
    # baru transisi. Ikuti redirect supaya tidak jadi kegagalan palsu.
    with httpx.Client(base_url=BASE, timeout=180, follow_redirects=True) as c:
        # 1. health (request pertama = cold start kalau container tidur)
        print("\n[1] GET /health  (cold start kalau container baru bangun)")
        r = c.get("/health")
        dt = time.perf_counter() - t0
        h = r.json() if r.status_code == 200 else {}
        cek("status 200", r.status_code == 200, f"{r.status_code} dalam {dt:.1f}s")
        cek("modelMode == real", h.get("modelMode") == "real", str(h.get("modelMode")))
        cek("modelLoaded", h.get("modelLoaded") is True, str(h.get("modelLoaded")))
        cek("numClasses == 22", h.get("numClasses") == 22, str(h.get("numClasses")))
        print(f"     modelPath: {h.get('modelPath')}")
        print(f"     database : {h.get('database')}")

        # 2. login seed user
        print("\n[2] POST /api/auth/login (user seed)")
        r = c.post("/api/auth/login", json={"email": "demo@blume.id", "password": "demo1234"})
        cek("status 200", r.status_code == 200, str(r.status_code))
        token = r.json().get("token") if r.status_code == 200 else None
        if not token:
            print("     ⛔ tanpa token, sisa tes dilewati")
            return 1
        H = {"Authorization": f"Bearer {token}"}

        # 3. scan
        print("\n[3] POST /api/detection (multipart foto)")
        t1 = time.perf_counter()
        r = c.post("/api/detection", headers=H, files={"image": ("kulit.jpg", foto(), "image/jpeg")})
        dt2 = time.perf_counter() - t1
        cek("status 200/201", r.status_code in (200, 201), str(r.status_code))
        det = r.json() if r.status_code in (200, 201) else {}
        cek("modelMode real", det.get("modelMode") == "real", str(det.get("modelMode")))
        cek("diseaseName terisi", bool(det.get("diseaseName")), str(det.get("diseaseName")))
        print(f"     hasil: {det.get('diseaseName')} {det.get('confidence')} | {dt2*1000:.0f} ms")

        # 4. static image
        print("\n[4] GET imageUrl")
        if det.get("imageUrl"):
            path = det["imageUrl"].split(BASE)[-1]
            r = c.get(path)
            cek("status 200", r.status_code == 200, str(r.status_code))
            cek("image/jpeg", r.headers.get("content-type", "").startswith("image/"),
                r.headers.get("content-type", ""))

        # 5. history
        print("\n[5] GET /api/detection/history")
        r = c.get("/api/detection/history", headers=H)
        cek("status 200", r.status_code == 200, str(r.status_code))
        cek("ada isi", len(r.json()) > 0 if r.status_code == 200 else False,
            f"{len(r.json()) if r.status_code == 200 else 0} item")

        # 6. doctors
        print("\n[6] GET /api/doctors")
        r = c.get("/api/doctors", headers=H)
        cek("status 200", r.status_code == 200, str(r.status_code))
        docs = r.json() if r.status_code == 200 else []
        # Penting: respons error berbentuk dict {"detail": ...} juga punya len().
        # Tanpa cek tipe, dict error bisa lolos sebagai "5 dokter".
        cek("respons berupa list", isinstance(docs, list), type(docs).__name__)
        cek(
            ">= 5 dokter ber-id",
            isinstance(docs, list) and len(docs) >= 5 and all("id" in d for d in docs),
            f"{len(docs) if isinstance(docs, list) else '?'} item",
        )

        # 7. booking -> room -> socket
        # Aturan baru backend: room butuh booking, pesan butuh sesi aktif.
        print("\n[7] BOOKING + SOCKET (chat dijaga sesi konsultasi)")
        if socketio is None:
            cek("socketio terinstall", False, "pip install python-socketio")
        elif docs:
            doctor_id = docs[0]["id"]
            slot = cari_slot(doctor_id)
            cek("slot praktik ditemukan", slot is not None, str(slot))

            appt_id = None
            if slot:
                r = c.post(
                    "/api/appointments",
                    headers=H,
                    json={"doctorId": doctor_id, "startsAt": slot.isoformat() + "Z", "note": "tes otomatis"},
                    timeout=45,
                )
                # 409 = slot sudah terpakai tes sebelumnya; tetap bisa lanjut.
                cek("booking dibuat", r.status_code in (201, 409), f"{r.status_code} {r.text[:140]}")
                if r.status_code == 201:
                    appt_id = r.json().get("id")

            # Tanpa booking, endpoint ini menolak dengan 403 "Booking dulu".
            room = c.post("/api/chat/rooms", headers=H, json={"doctorId": doctor_id}, timeout=45)
            room_id = room.json().get("id") if room.status_code in (200, 201) else None
            cek(
                "room dibuat setelah booking",
                bool(room_id),
                str(room_id) if room_id else f"HTTP {room.status_code}: {room.text[:160]}",
            )

            sio = socketio.Client()
            ev = threading.Event()

            @sio.on("receiveMessage")
            def _r(data):  # noqa: ANN001
                ev.set()

            try:
                sio.connect(BASE, auth={"token": token}, transports=["websocket"], wait_timeout=45)
                cek("connect", sio.connected)
                if room_id:
                    sio.emit("joinRoom", {"roomId": room_id})
                    time.sleep(1)
                    ack = sio.call(
                        "sendMessage", {"roomId": room_id, "content": "tes modal"}, timeout=30
                    )
                    sesi_aktif = (
                        slot is not None
                        and bk is not None
                        and slot <= bk.now_utc() < slot + timedelta(minutes=30)
                    )
                    if sesi_aktif:
                        cek("receiveMessage", ev.wait(timeout=30))
                    else:
                        # Slot baru selalu di masa depan, jadi di luar sesi.
                        # Penolakan di sini adalah perilaku yang BENAR.
                        cek(
                            "pesan ditolak di luar sesi (aturan booking)",
                            isinstance(ack, dict) and ack.get("ok") is False,
                            str(ack),
                        )
                sio.disconnect()
            except Exception as exc:  # noqa: BLE001
                cek("socket", False, f"{type(exc).__name__}: {exc}")

            # Bersihkan booking buatan tes supaya slot tidak penuh.
            if appt_id:
                d = c.delete(f"/api/appointments/{appt_id}", headers=H, timeout=30)
                cek("booking tes dibatalkan", d.status_code in (200, 204), str(d.status_code))

    print("\n" + "=" * 62)
    print(f"HASIL: {lolos} lolos, {gagal} gagal")
    print("=" * 62)
    return 0 if gagal == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
