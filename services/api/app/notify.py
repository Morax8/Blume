"""
Notifikasi di dalam app: simpan ke tabel `notifications`, lalu kirim event
Socket.io `notification` ({unreadCount, item}) ke ruang pribadi `user:<id>`.

Handler HTTP berjalan sinkron di threadpool, jadi emit dijadwalkan ke event loop
server (disimpan saat startup lewat `bind_loop`) tanpa menunggu hasilnya.

@format
"""

import asyncio
import logging
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import booking, schemas
from .models import Appointment, Doctor, Notification, User
from .schemas import NotificationOut

logger = logging.getLogger("blume.notify")

KINDS = {"booking_new", "booking_cancelled", "message", "note_published", "session_soon"}
REMINDER_MINUTES = 10
PREVIEW_MAX = 120

_loop: asyncio.AbstractEventLoop | None = None


def bind_loop(loop: asyncio.AbstractEventLoop) -> None:
    """Simpan event loop server (dipanggil saat startup)."""
    global _loop
    _loop = loop


def user_room(user_id: str) -> str:
    return f"user:{user_id}"


def to_out(n: Notification) -> NotificationOut:
    return NotificationOut(
        id=n.id,
        kind=n.kind,
        title=n.title,
        body=n.body,
        targetType=n.target_type,
        targetId=n.target_id,
        read=n.read_at is not None,
        createdAt=schemas.iso(n.updated_at),
    )


def unread_count(db: Session, user_id: str) -> int:
    return db.scalar(
        select(func.count())
        .select_from(Notification)
        .where(Notification.user_id == user_id, Notification.read_at.is_(None))
    ) or 0


def _emit(db: Session, n: Notification) -> None:
    """Kirim event ke klien penerima yang sedang terhubung (bila loop tersedia)."""
    if _loop is None or _loop.is_closed():
        return
    from .sockets import sio  # impor lambat: sockets juga mengimpor modul ini

    payload = {"unreadCount": unread_count(db, n.user_id), "item": to_out(n).model_dump()}
    try:
        asyncio.run_coroutine_threadsafe(
            sio.emit("notification", payload, room=user_room(n.user_id)), _loop
        )
    except RuntimeError:
        logger.warning("Gagal menjadwalkan notifikasi socket untuk %s", n.user_id)


def notify(
    db: Session,
    user_id: str | None,
    kind: str,
    title: str,
    body: str,
    target_type: str | None,
    target_id: str | None,
) -> Notification | None:
    """Buat notifikasi baru (commit) lalu kirim lewat socket. None bila tanpa penerima."""
    if not user_id:
        return None
    now = booking.now_utc()
    n = Notification(
        user_id=user_id,
        kind=kind,
        title=title[:160],
        body=body[:300],
        target_type=target_type,
        target_id=target_id,
        created_at=now,
        updated_at=now,
    )
    db.add(n)
    db.commit()
    db.refresh(n)
    _emit(db, n)
    return n


def notify_message(
    db: Session, recipient_id: str | None, room_id: str, sender_name: str, content: str
) -> Notification | None:
    """Notifikasi pesan; bila sudah ada yang belum dibaca untuk room ini, perbarui saja."""
    if not recipient_id:
        return None
    preview = content if len(content) <= PREVIEW_MAX else content[: PREVIEW_MAX - 1] + "…"
    now = booking.now_utc()
    for _ in range(2):
        existing = db.scalar(
            select(Notification).where(
                Notification.user_id == recipient_id,
                Notification.kind == "message",
                Notification.target_id == room_id,
                Notification.read_at.is_(None),
            )
        )
        if existing is not None:
            existing.title = sender_name[:160]
            existing.body = preview
            existing.updated_at = now
            db.commit()
            db.refresh(existing)
            _emit(db, existing)
            return existing
        try:
            return notify(db, recipient_id, "message", sender_name, preview, "room", room_id)
        except IntegrityError:
            # Pesan lain membuat notifikasi yang sama barusan: perbarui yang itu.
            db.rollback()
    return None


def _wib_hhmm(dt: datetime) -> str:
    wib = dt + booking.WIB_OFFSET
    return f"{wib.hour:02d}:{wib.minute:02d}"


def ensure_session_reminders(db: Session, user: User, now: datetime) -> None:
    """Buat pengingat 'sesi segera dimulai' untuk booking yang mulai dalam <= 10 menit.

    Dibuat untuk pasien dan dokter sekaligus (sekali per orang per booking), siapa pun
    yang memicunya. Setelah sesi mulai, pengingat tidak dibuat lagi.
    """
    window_end = now + timedelta(minutes=REMINDER_MINUTES)
    query = select(Appointment).where(
        Appointment.status == "booked",
        Appointment.starts_at > now,
        Appointment.starts_at <= window_end,
    )
    if user.role == "doctor":
        doctor = user.doctor_profile
        if doctor is None:
            return
        query = query.where(Appointment.doctor_id == doctor.id)
    else:
        query = query.where(Appointment.user_id == user.id)

    for appt in db.scalars(query).all():
        doctor = db.get(Doctor, appt.doctor_id)
        patient = db.get(User, appt.user_id)
        if doctor is None or patient is None:
            continue
        time_text = _wib_hhmm(appt.starts_at)
        targets = [
            (patient.id, f"Konsultasi dengan {doctor.name} mulai pukul {time_text} WIB."),
            (doctor.user_id, f"Konsultasi dengan {patient.name} mulai pukul {time_text} WIB."),
        ]
        for recipient, body in targets:
            if not recipient:
                continue
            exists = db.scalar(
                select(Notification.id).where(
                    Notification.user_id == recipient,
                    Notification.kind == "session_soon",
                    Notification.target_id == appt.id,
                )
            )
            if exists:
                continue
            try:
                notify(db, recipient, "session_soon", "Sesi segera dimulai", body, "appointment", appt.id)
            except IntegrityError:
                db.rollback()  # request lain baru saja membuatnya


def list_for(db: Session, user_id: str, limit: int = 50) -> list[Notification]:
    return list(
        db.scalars(
            select(Notification)
            .where(Notification.user_id == user_id)
            .order_by(Notification.updated_at.desc())
            .limit(limit)
        ).all()
    )


def booking_label(appt: Appointment) -> str:
    """'Kam, 10 Des 12:00 WIB' dari waktu mulai booking."""
    wib = appt.starts_at + booking.WIB_OFFSET
    days = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
    months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
    return f"{days[wib.weekday()]}, {wib.day} {months[wib.month - 1]} {wib.hour:02d}:{wib.minute:02d} WIB"

