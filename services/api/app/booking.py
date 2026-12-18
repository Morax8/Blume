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

from .models import Appointment, DoctorClosure, DoctorSchedule

SLOT_MINUTES = 30
WIB_OFFSET = timedelta(hours=7)  # Asia/Jakarta, tanpa DST
MAX_DAYS_AHEAD = 6  # hari ini + 6 hari
# Jam praktik default (dokter yang belum mengatur jadwal): 09:00-17:00 WIB setiap hari.
DEFAULT_START_MIN = 9 * 60
DEFAULT_END_MIN = 17 * 60
# Batas jam praktik yang boleh diatur dokter (hingga 24 jam: 00:00–24:00 WIB).
EARLIEST_MIN = 0
LATEST_MIN = 24 * 60
MAX_CLOSURE_DAYS = 30


def now_utc() -> datetime:
    """Waktu UTC naive saat ini."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def today_wib(now: datetime) -> date:
    """Tanggal WIB untuk waktu UTC naive `now`."""
    return (now + WIB_OFFSET).date()


def ends_at(starts_at: datetime) -> datetime:
    return starts_at + timedelta(minutes=SLOT_MINUTES)


def wib_range_slots(day: date, start_minute: int, end_minute: int) -> list[datetime]:
    """Awal slot pada tanggal WIB `day` antara dua menit-sejak-00:00, sebagai UTC naive."""
    midnight_utc = datetime(day.year, day.month, day.day) - WIB_OFFSET
    return [
        midnight_utc + timedelta(minutes=m)
        for m in range(start_minute, end_minute, SLOT_MINUTES)
    ]


def doctor_day_hours(db: Session, doctor_id: str, day: date) -> tuple[int, int] | None:
    """(menit mulai, menit selesai) jam praktik dokter pada tanggal WIB `day`; None bila libur."""
    closed = db.scalar(
        select(DoctorClosure.id).where(DoctorClosure.doctor_id == doctor_id, DoctorClosure.day == day)
    )
    if closed is not None:
        return None
    rows = db.scalars(select(DoctorSchedule).where(DoctorSchedule.doctor_id == doctor_id)).all()
    if not rows:
        return DEFAULT_START_MIN, DEFAULT_END_MIN
    row = next((r for r in rows if r.weekday == day.weekday()), None)
    if row is None or row.end_minute <= row.start_minute:  # hari libur
        return None
    return row.start_minute, row.end_minute


def doctor_day_slots(db: Session, doctor_id: str, day: date) -> list[datetime]:
    """Awal slot praktik dokter pada tanggal WIB `day` (kosong bila libur/tutup)."""
    hours = doctor_day_hours(db, doctor_id, day)
    if hours is None:
        return []
    return wib_range_slots(day, *hours)


def slot_error(db: Session, doctor_id: str, starts_at: datetime, now: datetime) -> str | None:
    """Pesan error bila `starts_at` bukan slot yang boleh dipesan; None bila valid."""
    wib = starts_at + WIB_OFFSET
    if wib.minute % SLOT_MINUTES != 0 or wib.second != 0 or wib.microsecond != 0:
        return "Jam harus tepat di batas 30 menit"
    if starts_at not in doctor_day_slots(db, doctor_id, wib.date()):
        return "Di luar jam praktik dokter"
    if starts_at <= now:
        return "Waktu sudah lewat"
    if wib.date() > today_wib(now) + timedelta(days=MAX_DAYS_AHEAD):
        return "Maksimal 7 hari ke depan"
    return None


NOTE_EDIT_DAYS = 7


def note_window_error(starts_at: datetime, status: str, now: datetime) -> str | None:
    """Pesan error bila catatan tidak boleh ditulis/diubah sekarang; None bila boleh."""
    if status == "cancelled":
        return "Booking dibatalkan"
    if now < starts_at:
        return "Catatan bisa ditulis sejak sesi dimulai"
    if now > note_editable_until(starts_at):
        return "Batas edit catatan 7 hari setelah sesi"
    return None


def note_editable_until(starts_at: datetime) -> datetime:
    return ends_at(starts_at) + timedelta(days=NOTE_EDIT_DAYS)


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
