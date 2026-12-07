"""
Router booking konsultasi: pesan slot, lihat jadwal, batalkan.

Chat dengan dokter hanya bisa dipakai selama sesi booking berlangsung
(lihat chat.py dan sockets.py). Fase sesi dihitung server dari jam sekarang.

@format
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import booking, notes, notify, schemas
from ..database import get_db
from ..deps import get_current_patient, public_base_url
from ..models import Appointment, Detection, Doctor, User
from ..schemas import AppointmentCreate, AppointmentOut, DetectionBrief, NoteOut
from .detection import _get_owned as get_owned_detection
from .doctors import to_doctor_out

router = APIRouter(prefix="/api/appointments", tags=["appointments"])


def to_detection_brief(row: Detection | None, base_url: str) -> DetectionBrief | None:
    """Ringkasan scan terlampir, atau None bila tidak ada."""
    if row is None:
        return None
    return DetectionBrief(
        id=row.id,
        diseaseName=row.disease_name,
        confidence=row.confidence,
        imageUrl=f"{base_url}/uploads/{row.image_path}",
    )


def to_appointment_out(appt: Appointment, now: datetime, base_url: str) -> AppointmentOut:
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
        detection=to_detection_brief(appt.detection, base_url),
        hasNote=appt.note_record is not None and appt.note_record.published_at is not None,
    )


def _own_appointment(db: Session, appointment_id: str, user: User) -> Appointment:
    appt = db.get(Appointment, appointment_id)
    if appt is None or appt.user_id != user.id:
        raise HTTPException(status_code=404, detail="Booking tidak ditemukan")
    return appt


@router.post("", response_model=AppointmentOut, status_code=201)
def create_appointment(
    payload: AppointmentCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    """Pesan satu slot 30 menit dengan dokter."""
    if db.get(Doctor, payload.doctorId) is None:
        raise HTTPException(status_code=404, detail="Dokter tidak ditemukan")
    if payload.detectionId:
        get_owned_detection(payload.detectionId, current_user, db)

    starts_at = payload.startsAt
    if starts_at.tzinfo is not None:
        starts_at = starts_at.astimezone(timezone.utc).replace(tzinfo=None)

    now = booking.now_utc()
    error = booking.slot_error(db, payload.doctorId, starts_at, now)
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
        detection_id=payload.detectionId or None,
    )
    db.add(appt)
    try:
        db.commit()
    except IntegrityError:
        # Request lain mengambil slot ini di antara pengecekan dan commit.
        db.rollback()
        raise HTTPException(status_code=409, detail="Slot sudah dipesan")
    db.refresh(appt)
    notify.notify(
        db,
        appt.doctor.user_id,
        "booking_new",
        "Booking baru",
        f"{current_user.name} · {notify.booking_label(appt)}",
        "appointment",
        appt.id,
    )
    return to_appointment_out(appt, now, public_base_url(request))


@router.get("", response_model=list[AppointmentOut])
def list_appointments(
    request: Request,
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
    base = public_base_url(request)
    return [to_appointment_out(a, now, base) for a in rows]


@router.get("/{appointment_id}", response_model=AppointmentOut)
def get_appointment(
    appointment_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    """Satu booking milik user."""
    return to_appointment_out(
        _own_appointment(db, appointment_id, current_user),
        booking.now_utc(),
        public_base_url(request),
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
    notify.notify(
        db,
        appt.doctor.user_id,
        "booking_cancelled",
        "Booking dibatalkan",
        f"{current_user.name} membatalkan {notify.booking_label(appt)}",
        "appointment",
        appt.id,
    )
    return {"success": True}


@router.get("/{appointment_id}/note", response_model=NoteOut)
def get_note(
    appointment_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    """Catatan dokter untuk booking ini; 404 selama belum dikirim ke pasien."""
    appt = _own_appointment(db, appointment_id, current_user)
    note = notes.note_for(db, appt.id)
    if note is None or note.published_at is None:
        raise HTTPException(status_code=404, detail="Catatan belum ada")
    return notes.to_note_out(note, appt)
