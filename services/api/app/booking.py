"""
Aturan booking konsultasi: slot 30 menit, jam praktik WIB, dan fase sesi.

Semua waktu disimpan sebagai UTC naive (seperti model lain). Jam sekarang
selalu diambil lewat `booking.now_utc()` (dipanggil lewat modul) supaya
smoke test bisa mem-patch-nya.

@format
"""

from datetime import date, datetime, timedelta, timezone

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
