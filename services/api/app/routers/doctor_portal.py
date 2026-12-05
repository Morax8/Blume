"""
Router portal dokter: jadwal booking, scan terlampir, room chat, status online.

Semua endpoint di bawah /api/doctor dan hanya untuk akun berperan dokter
(`get_current_doctor`). Booking/scan/room milik dokter lain dibalas 404,
supaya keberadaannya tidak bocor.

@format
"""

from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import booking, notes, notify, schemas
from ..database import get_db
from ..deps import get_current_doctor, public_base_url
from ..models import Appointment, ChatRoom, ConsultationNote, Doctor, DoctorClosure, DoctorSchedule, Message, User
from ..schemas import (
    ChatRoomOut,
    DetectionResult,
    DoctorAppointmentOut,
    DoctorOut,
    DoctorRoomOut,
    DoctorMePayload,
    NoteIn,
    NoteOut,
    PatientBrief,
    PracticeScheduleIn,
    PracticeScheduleOut,
    WeeklyHours,
)
from .appointments import to_detection_brief
from .auth import remove_avatar_file, store_avatar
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
        detection=_visible_detection(appt, base_url),
        noteStatus=notes.note_status(appt.note_record),
    )


def _visible_detection(appt: Appointment, base_url: str):
    """Scan terlampir; disembunyikan bila booking dibatalkan."""
    if appt.status == "cancelled":
        return None
    return to_detection_brief(appt.detection, base_url)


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
    """Booking ke dokter ini (termasuk yang dibatalkan) pada satu tanggal WIB, urut waktu.

    Tanpa `date`, dipakai tanggal hari ini (WIB).
    """
    _, doctor = current
    now = booking.now_utc()
    day = date_key if date_key is not None else booking.today_wib(now)
    start = datetime(day.year, day.month, day.day) - booking.WIB_OFFSET
    query = select(Appointment).where(
        Appointment.doctor_id == doctor.id,
        Appointment.starts_at >= start,
        Appointment.starts_at < start + timedelta(days=1),
    )
    rows = db.scalars(query.order_by(Appointment.starts_at.asc())).all()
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
    if appt.detection is None or appt.status == "cancelled":
        raise HTTPException(status_code=404, detail="Scan tidak dilampirkan")
    return to_detection_result(appt.detection, public_base_url(request))


@router.get("/appointments/{appointment_id}/history", response_model=list[DoctorAppointmentOut])
def get_history(
    appointment_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Booking lain pasien ini ke dokter ini (bukan ke dokter lain), terbaru dulu."""
    appt = _own_appointment(db, appointment_id, current[1])
    rows = db.scalars(
        select(Appointment)
        .where(
            Appointment.user_id == appt.user_id,
            Appointment.doctor_id == appt.doctor_id,
            Appointment.id != appt.id,
        )
        .order_by(Appointment.starts_at.desc())
    ).all()
    now = booking.now_utc()
    base = public_base_url(request)
    return [_to_out(db, a, now, base) for a in rows]


@router.get("/appointments/{appointment_id}/note", response_model=NoteOut)
def get_note(
    appointment_id: str,
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Catatan konsultasi booking ini (draf atau terkirim); 404 bila belum ada."""
    appt = _own_appointment(db, appointment_id, current[1])
    note = notes.note_for(db, appt.id)
    if note is None:
        raise HTTPException(status_code=404, detail="Catatan belum ada")
    return notes.to_note_out(note, appt)


@router.put("/appointments/{appointment_id}/note", response_model=NoteOut)
def save_note(
    appointment_id: str,
    payload: NoteIn,
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Buat/ubah catatan (sejak sesi dimulai sampai 7 hari setelah selesai).

    Menyimpan tidak mengirim apa pun ke pasien; catatan yang sudah terkirim
    langsung menampilkan perubahan.
    """
    appt = _own_appointment(db, appointment_id, current[1])
    now = booking.now_utc()
    error = booking.note_window_error(appt.starts_at, appt.status, now)
    if error:
        raise HTTPException(status_code=400, detail=error)
    note = notes.note_for(db, appt.id)
    if note is None:
        note = ConsultationNote(appointment_id=appt.id, created_at=now)
        db.add(note)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(note, field, (value or "").strip() or None)
    note.updated_at = now
    db.commit()
    db.refresh(note)
    return notes.to_note_out(note, appt)


def publish_note(db: Session, appt: Appointment, now: datetime) -> tuple[ConsultationNote, bool]:
    """Kirim catatan ke pasien; (catatan, True bila baru pertama kali dikirim)."""
    error = booking.note_window_error(appt.starts_at, appt.status, now)
    if error:
        raise HTTPException(status_code=400, detail=error)
    note = notes.note_for(db, appt.id)
    if notes.is_empty(note):
        raise HTTPException(status_code=400, detail="Catatan masih kosong")
    assert note is not None
    first = note.published_at is None
    if first:
        note.published_at = now
        db.commit()
        db.refresh(note)
    return note, first


@router.post("/appointments/{appointment_id}/note/publish", response_model=NoteOut)
def publish(
    appointment_id: str,
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Kirim catatan ke pasien (idempoten: kiriman ulang tidak mengubah apa pun)."""
    _, doctor = current
    appt = _own_appointment(db, appointment_id, doctor)
    note, first = publish_note(db, appt, booking.now_utc())
    if first:
        notify.notify(
            db,
            appt.user_id,
            "note_published",
            "Catatan dokter tersedia",
            f"{doctor.name} mengirim catatan konsultasi {notify.booking_label(appt)}.",
            "appointment",
            appt.id,
        )
        db.refresh(note)
    return notes.to_note_out(note, appt)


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
    out = to_room_out(room)
    ref = booking.reference_appointment(db, appt.user_id, appt.doctor_id, booking.now_utc())
    out.referenceAppointmentId = ref.id if ref else None
    return out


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
def update_me(
    payload: DoctorMePayload,
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Ubah status online, tarif, rumah sakit, atau bio; field yang tidak dikirim tetap.

    Nama dan rating tidak bisa diubah sendiri.
    """
    _, doctor = current
    fields = payload.model_dump(exclude_unset=True)
    if fields.get("isOnline") is not None:
        doctor.is_online = fields["isOnline"]
    if fields.get("price") is not None:
        doctor.price = fields["price"]
    if "hospital" in fields:
        doctor.hospital = (fields["hospital"] or "").strip() or None
    if "bio" in fields:
        doctor.bio = (fields["bio"] or "").strip() or None
    db.commit()
    db.refresh(doctor)
    return to_doctor_out(doctor)


@router.post("/me/avatar", response_model=DoctorOut)
def upload_doctor_avatar(
    request: Request,
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Upload foto dokter (tampil ke pasien); file lama buatan server dihapus."""
    _, doctor = current
    url = store_avatar(image, request)
    old_url = doctor.avatar_url
    doctor.avatar_url = url
    db.commit()
    db.refresh(doctor)
    remove_avatar_file(old_url)
    return to_doctor_out(doctor)


def _hhmm(minute: int) -> str:
    return f"{minute // 60:02d}:{minute % 60:02d}"


def _minutes(value: str) -> int:
    hours, minutes = value.split(":")
    return int(hours) * 60 + int(minutes)


def _schedule_out(db: Session, doctor_id: str, today: date) -> PracticeScheduleOut:
    rows = db.scalars(
        select(DoctorSchedule)
        .where(DoctorSchedule.doctor_id == doctor_id)
        .order_by(DoctorSchedule.weekday.asc())
    ).all()
    closures = db.scalars(
        select(DoctorClosure.day)
        .where(DoctorClosure.doctor_id == doctor_id, DoctorClosure.day >= today)
        .order_by(DoctorClosure.day.asc())
    ).all()
    if rows:
        weekly = [
            WeeklyHours(weekday=r.weekday, start=_hhmm(r.start_minute), end=_hhmm(r.end_minute))
            for r in rows
            if r.end_minute > r.start_minute
        ]
    else:
        weekly = [
            WeeklyHours(
                weekday=d,
                start=_hhmm(booking.DEFAULT_START_MIN),
                end=_hhmm(booking.DEFAULT_END_MIN),
            )
            for d in range(7)
        ]
    return PracticeScheduleOut(
        weekly=weekly, closures=[d.isoformat() for d in closures], isDefault=not rows
    )


def _schedule_error(payload: PracticeScheduleIn, today: date) -> str | None:
    """Pesan error validasi jadwal, atau None bila valid."""
    seen: set[int] = set()
    for item in payload.weekly:
        if item.weekday in seen:
            return "Hari ganda"
        seen.add(item.weekday)
        start, end = _minutes(item.start), _minutes(item.end)
        if start % booking.SLOT_MINUTES or end % booking.SLOT_MINUTES:
            return "Jam harus kelipatan 30 menit"
        if start < booking.EARLIEST_MIN or end > booking.LATEST_MIN:
            return "Jam praktik harus antara 07:00 dan 21:00"
        if end <= start:
            return "Jam selesai harus setelah jam mulai"
    last = today + timedelta(days=booking.MAX_CLOSURE_DAYS)
    for day in payload.closures:
        if day < today or day > last:
            return "Tanggal tutup harus hari ini sampai 30 hari ke depan"
    return None


@router.get("/schedule", response_model=PracticeScheduleOut)
def get_schedule(
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Jam praktik mingguan + tanggal tutup (mulai hari ini). Tanpa jadwal = default."""
    return _schedule_out(db, current[1].id, booking.today_wib(booking.now_utc()))


@router.put("/schedule", response_model=PracticeScheduleOut)
def put_schedule(
    payload: PracticeScheduleIn,
    db: Session = Depends(get_db),
    current: CurrentDoctor = Depends(get_current_doctor),
):
    """Ganti seluruh jadwal praktik. Booking yang sudah ada tidak diubah."""
    _, doctor = current
    today = booking.today_wib(booking.now_utc())
    error = _schedule_error(payload, today)
    if error:
        raise HTTPException(status_code=400, detail=error)
    db.query(DoctorSchedule).filter(DoctorSchedule.doctor_id == doctor.id).delete(
        synchronize_session=False
    )
    db.query(DoctorClosure).filter(DoctorClosure.doctor_id == doctor.id).delete(
        synchronize_session=False
    )
    active = {item.weekday: item for item in payload.weekly}
    for weekday in range(7):
        item = active.get(weekday)
        # Hari libur tetap disimpan (0-0) supaya jadwal tidak kembali ke default.
        db.add(
            DoctorSchedule(
                doctor_id=doctor.id,
                weekday=weekday,
                start_minute=_minutes(item.start) if item else 0,
                end_minute=_minutes(item.end) if item else 0,
            )
        )
    for day in sorted(set(payload.closures)):
        db.add(DoctorClosure(doctor_id=doctor.id, day=day))
    db.commit()
    return _schedule_out(db, doctor.id, today)
