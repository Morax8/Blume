"""
Catatan konsultasi: konversi dan status, dipakai router dokter dan pasien.

@format
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import booking, schemas
from .models import Appointment, ConsultationNote
from .schemas import NoteOut

NOTE_FIELDS = ("subjective", "objective", "assessment", "plan", "advice")


def note_for(db: Session, appointment_id: str) -> ConsultationNote | None:
    return db.scalar(
        select(ConsultationNote).where(ConsultationNote.appointment_id == appointment_id)
    )


def note_status(note: ConsultationNote | None) -> str:
    """'none' | 'draft' | 'published'."""
    if note is None:
        return "none"
    return "published" if note.published_at is not None else "draft"


def is_empty(note: ConsultationNote | None) -> bool:
    return note is None or not any((getattr(note, f) or "").strip() for f in NOTE_FIELDS)


def to_note_out(note: ConsultationNote, appt: Appointment) -> NoteOut:
    return NoteOut(
        **{f: getattr(note, f) for f in NOTE_FIELDS},
        status=note_status(note),
        publishedAt=schemas.iso(note.published_at) if note.published_at else None,
        updatedAt=schemas.iso(note.updated_at),
        editableUntil=schemas.iso(booking.note_editable_until(appt.starts_at)),
    )
