"""
Router portal dokter: jadwal booking, scan terlampir, room chat, status online.

Semua endpoint di bawah /api/doctor dan hanya untuk akun berperan dokter
(`get_current_doctor`). Booking/scan/room milik dokter lain dibalas 404,
supaya keberadaannya tidak bocor.

@format
"""

from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import booking, schemas
from ..database import get_db
from ..deps import get_current_doctor, public_base_url
from ..models import Appointment, ChatRoom, Doctor, Message, User
from ..schemas import (
    ChatRoomOut,
    DetectionResult,
    DoctorAppointmentOut,
    DoctorOut,
    DoctorRoomOut,
    DoctorStatusPayload,
    PatientBrief,
)
from .appointments import to_detection_brief
from .chat import to_room_out
from .detection import to_detection_result
from .doctors import to_doctor_out

router = APIRouter(prefix="/api/doctor", tags=["doctor-portal"])

CurrentDoctor = tuple[User, Doctor]


def _patient_brief(user: User) -> PatientBrief:
    return PatientBrief(id=user.id, name=user.name, avatarUrl=user.avatar_url)


def _room_for(db: Session, user_id: str, doctor_id: str) -> ChatRoom | None:
    return db.scalar(
        select(ChatRoom).where(ChatRoom.user_id == user_id, ChatRoom.doctor_id == doctor_id)
    )


def _to_out(db: Session, appt: Appointment, now: datetime, base_url: str) -> DoctorAppointmentOut:
    room = _room_for(db, appt.user_id, appt.doctor_id)
    return DoctorAppointmentOut(
        id=appt.id,
        startsAt=schemas.iso(appt.starts_at),
        endsAt=schemas.iso(booking.ends_at(appt.starts_at)),
        phase=booking.phase_of(appt.starts_at, appt.status, now),
        status=appt.status,
        note=appt.note,
        serverNow=schemas.iso(now),
        patient=_patient_brief(appt.user),
        roomId=room.id if room else None,
        detection=to_detection_brief(appt.detection, base_url),
    )


def _own_appointment(db: Session, appointment_id: str, doctor: Doctor) -> Appointment:
    appt = db.get(Appointment, appointment_id)
    if appt is None or appt.doctor_id != doctor.id:
        raise HTTPException(status_code=404, detail="Booking tidak ditemukan")
    return appt


@router.get("/appointments", response_model=list[DoctorAppointmentOut])
def list_appointments(
    request: Request,
    date_key: date | None = Query(default=None, alias="date"),
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Booking ke dokter ini (termasuk yang dibatalkan), urut waktu; filter tanggal WIB opsional."""
    _, doctor = current
    query = select(Appointment).where(Appointment.doctor_id == doctor.id)
    if date_key is not None:
        start = datetime(date_key.year, date_key.month, date_key.day) - booking.WIB_OFFSET
        query = query.where(
            Appointment.starts_at >= start,
            Appointment.starts_at < start + timedelta(days=1),
        )
    rows = db.scalars(query.order_by(Appointment.starts_at.asc())).all()
    now = booking.now_utc()
    base = public_base_url(request)
    return [_to_out(db, a, now, base) for a in rows]


@router.get("/appointments/{appointment_id}", response_model=DoctorAppointmentOut)
def get_appointment(
    appointment_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Satu booking ke dokter ini."""
    appt = _own_appointment(db, appointment_id, current[1])
    return _to_out(db, appt, booking.now_utc(), public_base_url(request))


@router.get("/appointments/{appointment_id}/detection", response_model=DetectionResult)
def get_appointment_detection(
    appointment_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Detail scan yang dilampirkan pasien ke booking ini (404 bila tidak ada)."""
    appt = _own_appointment(db, appointment_id, current[1])
    if appt.detection is None:
        raise HTTPException(status_code=404, detail="Scan tidak dilampirkan")
    return to_detection_result(appt.detection, public_base_url(request))


@router.post("/appointments/{appointment_id}/room", response_model=ChatRoomOut)
def open_room(
    appointment_id: str,
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Room chat pasien-dokter untuk booking ini (dibuat bila belum ada)."""
    appt = _own_appointment(db, appointment_id, current[1])
    room = _room_for(db, appt.user_id, appt.doctor_id)
    if room is None:
        room = ChatRoom(user_id=appt.user_id, doctor_id=appt.doctor_id)
        db.add(room)
        db.commit()
        db.refresh(room)
    return to_room_out(room)


@router.get("/rooms", response_model=list[DoctorRoomOut])
def list_rooms(
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Room chat dokter ini + pesan terakhir + booking acuan; pesan terbaru dulu."""
    _, doctor = current
    now = booking.now_utc()
    rooms = db.scalars(select(ChatRoom).where(ChatRoom.doctor_id == doctor.id)).all()
    items: list[tuple[datetime, DoctorRoomOut]] = []
    for room in rooms:
        patient = db.get(User, room.user_id)
        if patient is None:
            continue
        last = db.scalar(
            select(Message)
            .where(Message.room_id == room.id)
            .order_by(Message.created_at.desc())
            .limit(1)
        )
        ref = booking.reference_appointment(db, room.user_id, doctor.id, now)
        items.append(
            (
                last.created_at if last else room.created_at,
                DoctorRoomOut(
                    roomId=room.id,
                    patient=_patient_brief(patient),
                    lastMessage=last.content if last else None,
                    lastMessageAt=schemas.iso(last.created_at) if last else None,
                    appointmentId=ref.id if ref else None,
                    phase=booking.phase_of(ref.starts_at, ref.status, now) if ref else None,
                ),
            )
        )
    items.sort(key=lambda pair: pair[0], reverse=True)
    return [item for _, item in items]


@router.patch("/me", response_model=DoctorOut)
def update_status(
    payload: DoctorStatusPayload,
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Ubah status online dokter (terlihat pasien di daftar dokter)."""
    _, doctor = current
    doctor.is_online = payload.isOnline
    db.commit()
    db.refresh(doctor)
    return to_doctor_out(doctor)
