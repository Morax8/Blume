"""
Aturan booking konsultasi: slot 30 menit, jam praktik WIB, dan fase sesi.

Semua waktu disimpan sebagai UTC naive (seperti model lain). Jam sekarang
selalu diambil lewat `booking.now_utc()` (dipanggil lewat modul) supaya
smoke test bisa mem-patch-nya.

@format
"""

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Appointment

SLOT_MINUTES = 30
WIB_OFFSET = timedelta(hours=7)  # Asia/Jakarta, tanpa DST
FIRST_SLOT_HOUR = 9  # slot pertama 09:00 WIB
SLOTS_PER_DAY = 16  # 09:00 .. 16:30 WIB
MAX_DAYS_AHEAD = 6  # hari ini + 6 hari


def now_utc() -> datetime:
    """Waktu UTC naive saat ini."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def today_wib(now: datetime) -> date:
    """Tanggal WIB untuk waktu UTC naive `now`."""
    return (now + WIB_OFFSET).date()


def ends_at(starts_at: datetime) -> datetime:
    return starts_at + timedelta(minutes=SLOT_MINUTES)


def wib_day_slots(day: date) -> list[datetime]:
    """Awal semua slot pada tanggal WIB `day`, sebagai UTC naive."""
    first_wib = datetime(day.year, day.month, day.day, FIRST_SLOT_HOUR)
    return [
        first_wib - WIB_OFFSET + timedelta(minutes=SLOT_MINUTES * i)
        for i in range(SLOTS_PER_DAY)
    ]


def slot_error(starts_at: datetime, now: datetime) -> str | None:
    """Pesan error bila `starts_at` bukan slot yang boleh dipesan; None bila valid."""
    wib = starts_at + WIB_OFFSET
    if wib.minute % SLOT_MINUTES != 0 or wib.second != 0 or wib.microsecond != 0:
        return "Jam harus tepat di batas 30 menit"
    day_slots = wib_day_slots(wib.date())
    if starts_at not in day_slots:
        return "Di luar jam praktik (09:00-16:30 WIB)"
    if starts_at <= now:
        return "Waktu sudah lewat"
    if wib.date() > today_wib(now) + timedelta(days=MAX_DAYS_AHEAD):
        return "Maksimal 7 hari ke depan"
    return None


def phase_of(starts_at: datetime, status: str, now: datetime) -> str:
    """'upcoming' | 'active' | 'finished' | 'cancelled'."""
    if status == "cancelled":
        return "cancelled"
    if now < starts_at:
        return "upcoming"
    if now < ends_at(starts_at):
        return "active"
    return "finished"


def has_booking(db: Session, user_id: str, doctor_id: str) -> bool:
    """True bila user punya booking (belum dibatalkan) dengan dokter ini."""
    return (
        db.scalar(
            select(Appointment.id).where(
                Appointment.user_id == user_id,
                Appointment.doctor_id == doctor_id,
                Appointment.status == "booked",
            )
        )
        is not None
    )


def active_appointment(
    db: Session, user_id: str, doctor_id: str, now: datetime
) -> Appointment | None:
    """Booking yang sedang berlangsung (starts_at <= now < ends_at), atau None."""
    window_start = now - timedelta(minutes=SLOT_MINUTES)
    return db.scalar(
        select(Appointment).where(
            Appointment.user_id == user_id,
            Appointment.doctor_id == doctor_id,
            Appointment.status == "booked",
            Appointment.starts_at <= now,
            Appointment.starts_at > window_start,
        )
    )


def reference_appointment(
    db: Session, user_id: str, doctor_id: str, now: datetime
) -> Appointment | None:
    """Booking acuan untuk satu pasangan pasien-dokter (dipakai label room).

    Urutan: yang sedang berlangsung, lalu yang akan datang paling dekat,
    lalu yang terakhir selesai. Booking yang dibatalkan diabaikan.
    """
    active = active_appointment(db, user_id, doctor_id, now)
    if active is not None:
        return active
    base = select(Appointment).where(
        Appointment.user_id == user_id,
        Appointment.doctor_id == doctor_id,
        Appointment.status == "booked",
    )
    upcoming = db.scalar(
        base.where(Appointment.starts_at > now).order_by(Appointment.starts_at.asc()).limit(1)
    )
    if upcoming is not None:
        return upcoming
    return db.scalar(
        base.where(Appointment.starts_at <= now).order_by(Appointment.starts_at.desc()).limit(1)
    )
