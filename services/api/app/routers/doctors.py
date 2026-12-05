"""
Router dokter: daftar dan detail dokter spesialis kulit.

Semua endpoint butuh login. Urutan daftar: dokter online dulu, lalu
rating tertinggi (dipakai doctorService di aplikasi React Native).

@format
"""

from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import booking, schemas
from ..database import get_db
from ..deps import get_current_user
from ..models import Appointment, Doctor, User
from ..schemas import DoctorOut, SlotOut

router = APIRouter(prefix="/api/doctors", tags=["doctors"])


def to_doctor_out(doctor: Doctor) -> DoctorOut:
    """Konversi model ORM Doctor -> skema response camelCase."""
    return DoctorOut(
        id=doctor.id,
        name=doctor.name,
        email=doctor.email,
        avatarUrl=doctor.avatar_url,
        specialization=doctor.specialization,
        hospital=doctor.hospital,
        rating=doctor.rating,
        isOnline=doctor.is_online,
        price=doctor.price,
        bio=doctor.bio,
    )


@router.get("", response_model=list[DoctorOut])
def list_doctors(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Daftar semua dokter: yang online dulu, lalu rating tertinggi."""
    rows = db.scalars(
        select(Doctor).order_by(Doctor.is_online.desc(), Doctor.rating.desc())
    ).all()
    return [to_doctor_out(d) for d in rows]


@router.get("/{doctor_id}/slots", response_model=list[SlotOut])
def list_slots(
    doctor_id: str,
    date: date,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Slot 30 menit pada satu tanggal WIB (hari ini sampai +6 hari)."""
    if db.get(Doctor, doctor_id) is None:
        raise HTTPException(status_code=404, detail="Dokter tidak ditemukan")

    now = booking.now_utc()
    today = booking.today_wib(now)
    if date < today or date > today + timedelta(days=booking.MAX_DAYS_AHEAD):
        raise HTTPException(status_code=400, detail="Tanggal di luar rentang")

    slots = booking.doctor_day_slots(db, doctor_id, date)
    taken = set(
        db.scalars(
            select(Appointment.starts_at).where(
                Appointment.doctor_id == doctor_id,
                Appointment.status == "booked",
                Appointment.starts_at.in_(slots),
            )
        ).all()
    )
    return [
        SlotOut(startsAt=schemas.iso(s), available=s > now and s not in taken)
        for s in slots
    ]


@router.get("/{doctor_id}", response_model=DoctorOut)
def get_doctor(
    doctor_id: str,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Detail satu dokter berdasarkan ID."""
    doctor = db.get(Doctor, doctor_id)
    if doctor is None:
        raise HTTPException(status_code=404, detail="Dokter tidak ditemukan")
    return to_doctor_out(doctor)
