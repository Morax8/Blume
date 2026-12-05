"""
Server Socket.io untuk chat realtime.

Dipasang di path /socket.io (di luar prefix /api) lewat socketio.ASGIApp
di app/main.py. Autentikasi memakai JWT yang sama dengan HTTP: client
mengirim {"token": "..."} di auth saat handshake, atau fallback lewat
query string ?token=...

Event yang didukung:
  connect       -> validasi token, simpan user_id di session
  joinRoom      -> masuk room {roomId}
  leaveRoom     -> keluar room {roomId}
  sendMessage   -> simpan pesan {roomId, content} + broadcast receiveMessage;
                   lawan bicara yang tidak sedang di room mendapat notifikasi
Setiap koneksi juga masuk ruang pribadi `user:<id>` untuk event `notification`.
  disconnect    -> log saja

@format
"""

import logging
from urllib.parse import parse_qs

import socketio

from . import booking, notify, schemas
from .database import SessionLocal
from .models import ChatRoom, Doctor, Message, User
from .security import decode_access_token

logger = logging.getLogger("blume.socket")

sio = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins="*")


def _token_from_query(environ: dict) -> str | None:
    """Ambil token dari query string handshake (?token=...)."""
    query = parse_qs(environ.get("QUERY_STRING", "") or "")
    values = query.get("token")
    return values[0] if values else None


@sio.event
async def connect(sid: str, environ: dict, auth: dict | None):
    """Validasi JWT sebelum koneksi diterima; return False -> connect_error."""
    token = auth.get("token") if isinstance(auth, dict) else None
    if not token:
        token = _token_from_query(environ)

    user_id = decode_access_token(token) if token else None
    if not user_id:
        logger.warning("Koneksi socket ditolak (token invalid): sid=%s", sid)
        return False

    # Role dan id profil dokter dibaca sekali saat connect (akses room dua arah).
    db = SessionLocal()
    try:
        user = db.get(User, user_id)
        if user is None:
            logger.warning("Koneksi socket ditolak (user tidak ada): sid=%s", sid)
            return False
        doctor = user.doctor_profile if user.role == "doctor" else None
        session = {
            "user_id": user_id,
            "role": user.role,
            "doctor_id": doctor.id if doctor else None,
        }
    finally:
        db.close()

    await sio.save_session(sid, session)
    await sio.enter_room(sid, notify.user_room(user_id))
    logger.info("Socket terhubung: sid=%s user=%s", sid, user_id)


MAX_MESSAGE_LENGTH = 2000


def _fail(code: str) -> dict:
    return {"ok": False, "error": code}


async def _session(sid: str) -> dict:
    return await sio.get_session(sid) or {}


def _can_access(room: ChatRoom | None, session: dict) -> bool:
    """Pasien pemilik room, atau dokter yang menjadi lawan bicara room."""
    if room is None or not session.get("user_id"):
        return False
    if session.get("role") == "doctor":
        return session.get("doctor_id") is not None and room.doctor_id == session["doctor_id"]
    return room.user_id == session["user_id"]


@sio.on("joinRoom")
async def join_room(sid: str, data):
    """Masuk ke room chat; hanya pasien pemilik room atau dokternya.
    Ack: {ok} / {ok:false, error}."""
    session = await _session(sid)
    room_id = data.get("roomId") if isinstance(data, dict) else None
    if not session.get("user_id") or not room_id:
        return _fail("room_tidak_valid")

    db = SessionLocal()
    try:
        if not _can_access(db.get(ChatRoom, room_id), session):
            return _fail("room_tidak_valid")
    finally:
        db.close()

    await sio.enter_room(sid, room_id)
    logger.info("joinRoom: sid=%s room=%s", sid, room_id)
    return {"ok": True}


@sio.on("leaveRoom")
async def leave_room(sid: str, data):
    """Keluar dari room chat."""
    room_id = data.get("roomId") if isinstance(data, dict) else None
    if not room_id:
        return _fail("room_tidak_valid")
    await sio.leave_room(sid, room_id)
    logger.info("leaveRoom: sid=%s room=%s", sid, room_id)
    return {"ok": True}


@sio.on("sendMessage")
async def send_message(sid: str, data):
    """Simpan pesan lalu broadcast 'receiveMessage'; hanya pasien pemilik room
    atau dokternya, dan hanya saat sesi booking berlangsung.
    Ack: {ok} / {ok:false, error}."""
    session = await _session(sid)
    user_id = session.get("user_id")
    if not user_id or not isinstance(data, dict):
        return _fail("room_tidak_valid")

    room_id = data.get("roomId")
    content = str(data.get("content") or "").strip()
    if not room_id:
        return _fail("room_tidak_valid")
    if not content:
        return _fail("pesan_kosong")
    if len(content) > MAX_MESSAGE_LENGTH:
        return _fail("pesan_terlalu_panjang")

    db = SessionLocal()
    try:
        room = db.get(ChatRoom, room_id)
        if not _can_access(room, session):
            return _fail("room_tidak_valid")
        if booking.active_appointment(db, room.user_id, room.doctor_id, booking.now_utc()) is None:
            return _fail("sesi_belum_dibuka_atau_selesai")

        message = Message(room_id=room_id, sender_id=user_id, content=content)
        db.add(message)
        db.commit()
        db.refresh(message)

        payload = {
            "id": message.id,
            "roomId": message.room_id,
            "senderId": message.sender_id,
            "content": message.content,
            "createdAt": schemas.iso(message.created_at),
            "status": "sent",
        }
        if session.get("role") == "doctor":
            recipient_id = room.user_id
        else:
            room_doctor = db.get(Doctor, room.doctor_id)
            recipient_id = room_doctor.user_id if room_doctor else None
        sender = db.get(User, user_id)
        sender_name = (
            sender.doctor_profile.name
            if sender is not None and sender.role == "doctor" and sender.doctor_profile
            else (sender.name if sender else "Pesan baru")
        )
        await sio.emit("receiveMessage", payload, room=room_id)
        if recipient_id and not await _in_room(room_id, recipient_id):
            notify.notify_message(db, recipient_id, room_id, sender_name, content)
    finally:
        db.close()

    return {"ok": True}


async def _in_room(room_id: str, user_id: str) -> bool:
    """True bila salah satu koneksi milik `user_id` sedang berada di room chat ini."""
    for sid, _eio_sid in sio.manager.get_participants("/", room_id):
        session = await sio.get_session(sid) or {}
        if session.get("user_id") == user_id:
            return True
    return False


@sio.event
async def disconnect(sid: str):
    """Client terputus: cukup dicatat di log."""
    logger.info("Socket terputus: sid=%s", sid)
