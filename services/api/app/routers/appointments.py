"""
Router booking konsultasi: pesan slot, lihat jadwal, batalkan.

Chat dengan dokter hanya bisa dipakai selama sesi booking berlangsung
(lihat chat.py dan sockets.py). Fase sesi dihitung server dari jam sekarang.

@format
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import booking, schemas
from ..database import get_db
from ..deps import get_current_patient
from ..models import Appointment, Doctor, User
from ..schemas import AppointmentCreate, AppointmentOut
from .doctors import to_doctor_out

router = APIRouter(prefix="/api/appointments", tags=["appointments"])


def to_appointment_out(appt: Appointment, now: datetime) -> AppointmentOut:
    """Konversi ORM Appointment -> skema response camelCase (fase dihitung dari `now`)."""
    return AppointmentOut(
        id=appt.id,
        doctorId=appt.doctor_id,
        doctor=to_doctor_out(appt.doctor),
        startsAt=schemas.iso(appt.starts_at),
        endsAt=schemas.iso(booking.ends_at(appt.starts_at)),
        note=appt.note,
        status=appt.status,
        phase=booking.phase_of(appt.starts_at, appt.status, now),
        serverNow=schemas.iso(now),
    )


def _own_appointment(db: Session, appointment_id: str, user: User) -> Appointment:
    appt = db.get(Appointment, appointment_id)
    if appt is None or appt.user_id != user.id:
        raise HTTPException(status_code=404, detail="Booking tidak ditemukan")
    return appt


@router.post("", response_model=AppointmentOut, status_code=201)
def create_appointment(
    payload: AppointmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    """Pesan satu slot 30 menit dengan dokter."""
    if db.get(Doctor, payload.doctorId) is None:
        raise HTTPException(status_code=404, detail="Dokter tidak ditemukan")

    starts_at = payload.startsAt
    if starts_at.tzinfo is not None:
        starts_at = starts_at.astimezone(timezone.utc).replace(tzinfo=None)

    now = booking.now_utc()
    error = booking.slot_error(starts_at, now)
    if error:
        raise HTTPException(status_code=400, detail=error)

    taken = db.scalar(
        select(Appointment.id).where(
            Appointment.doctor_id == payload.doctorId,
            Appointment.starts_at == starts_at,
            Appointment.status == "booked",
        )
    )
    if taken:
        raise HTTPException(status_code=409, detail="Slot sudah dipesan")

    appt = Appointment(
        user_id=current_user.id,
        doctor_id=payload.doctorId,
        starts_at=starts_at,
        note=(payload.note or "").strip() or None,
    )
    db.add(appt)
    try:
        db.commit()
    except IntegrityError:
        # Request lain mengambil slot ini di antara pengecekan dan commit.
        db.rollback()
        raise HTTPException(status_code=409, detail="Slot sudah dipesan")
    db.refresh(appt)
    return to_appointment_out(appt, now)


@router.get("", response_model=list[AppointmentOut])
def list_appointments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    """Semua booking milik user, urut waktu naik."""
    now = booking.now_utc()
    rows = db.scalars(
        select(Appointment)
        .where(Appointment.user_id == current_user.id)
        .order_by(Appointment.starts_at.asc())
    ).all()
    return [to_appointment_out(a, now) for a in rows]


@router.get("/{appointment_id}", response_model=AppointmentOut)
def get_appointment(
    appointment_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    """Satu booking milik user."""
    return to_appointment_out(
        _own_appointment(db, appointment_id, current_user), booking.now_utc()
    )


@router.delete("/{appointment_id}")
def cancel_appointment(
    appointment_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    """Batalkan booking yang belum dimulai (status jadi 'cancelled')."""
    appt = _own_appointment(db, appointment_id, current_user)
    now = booking.now_utc()
    if booking.phase_of(appt.starts_at, appt.status, now) != "upcoming":
        raise HTTPException(status_code=400, detail="Sesi sudah dimulai atau selesai")
    appt.status = "cancelled"
    db.commit()
    return {"success": True}
