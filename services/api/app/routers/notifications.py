"""
Router notifikasi di dalam app (pasien dan dokter).

Pengingat "sesi segera dimulai" dibuat saat daftar atau jumlah belum dibaca
diminta (app memanggil jumlah tiap 60 detik), jadi tidak perlu scheduler.

@format
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import update
from sqlalchemy.orm import Session

from .. import booking, notify
from ..database import get_db
from ..deps import get_current_user
from ..models import Notification, User
from ..schemas import NotificationOut

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationOut])
def list_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """50 notifikasi terbaru milik akun ini, terbaru dulu."""
    notify.ensure_session_reminders(db, current_user, booking.now_utc())
    return [notify.to_out(n) for n in notify.list_for(db, current_user.id)]


@router.get("/unread-count")
def unread_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Jumlah notifikasi belum dibaca: {count}."""
    notify.ensure_session_reminders(db, current_user, booking.now_utc())
    return {"count": notify.unread_count(db, current_user.id)}


@router.post("/read-all")
def read_all(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Tandai semua notifikasi akun ini sudah dibaca."""
    db.execute(
        update(Notification)
        .where(Notification.user_id == current_user.id, Notification.read_at.is_(None))
        .values(read_at=booking.now_utc())
    )
    db.commit()
    return {"success": True}


@router.post("/{notification_id}/read", response_model=NotificationOut)
def read_one(
    notification_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Tandai satu notifikasi sudah dibaca (404 bila bukan milik akun ini)."""
    n = db.get(Notification, notification_id)
    if n is None or n.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notifikasi tidak ditemukan")
    if n.read_at is None:
        n.read_at = booking.now_utc()
        db.commit()
        db.refresh(n)
    return notify.to_out(n)
