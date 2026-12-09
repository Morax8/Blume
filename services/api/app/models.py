"""
Model ORM untuk Blume.

Nama kolom di Python pakai snake_case; konversi ke camelCase dilakukan
di schemas.py agar cocok dengan tipe TypeScript di aplikasi React Native.

@format
"""

import uuid
from datetime import datetime, timezone

from datetime import date as Date

from sqlalchemy import (
    Boolean,
    Date as SqlDate,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def new_id() -> str:
    """ID acak 32 karakter hex (aman dipakai di URL)."""
    return uuid.uuid4().hex


def utcnow() -> datetime:
    """Waktu UTC naive (SQLite tidak menyimpan timezone)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(190), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    # 'patient' (daftar sendiri) atau 'doctor' (dibuat seed, tertaut ke doctors.user_id)
    role: Mapped[str] = mapped_column(String(10), default="patient", server_default="patient")

    doctor_profile: Mapped["Doctor | None"] = relationship(
        back_populates="user", uselist=False
    )
    detections: Mapped[list["Detection"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    appointments: Mapped[list["Appointment"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class Doctor(Base):
    __tablename__ = "doctors"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str | None] = mapped_column(String(190), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    specialization: Mapped[str] = mapped_column(String(120))
    hospital: Mapped[str | None] = mapped_column(String(190), nullable=True)
    rating: Mapped[float | None] = mapped_column(Float, nullable=True)
    is_online: Mapped[bool] = mapped_column(Boolean, default=False)
    price: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Bio singkat yang diisi dokter sendiri (tampil ke pasien).
    bio: Mapped[str | None] = mapped_column(String(300), nullable=True)
    # Akun login dokter (users.role == 'doctor'); null bila belum punya akun.
    user_id: Mapped[str | None] = mapped_column(
        ForeignKey("users.id"), nullable=True, unique=True
    )

    user: Mapped["User | None"] = relationship(back_populates="doctor_profile")


class Facility(Base):
    """Faskes (rumah sakit) dengan poli kulit, untuk fitur Faskes Terdekat.

    Data contoh untuk demo (Jakarta + Tangerang), koordinat perkiraan.
    """

    __tablename__ = "facilities"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(160))
    city: Mapped[str] = mapped_column(String(60))
    address: Mapped[str] = mapped_column(String(240))
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)


class Detection(Base):
    __tablename__ = "detections"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    image_path: Mapped[str] = mapped_column(String(500))
    disease_name: Mapped[str] = mapped_column(String(120))
    confidence: Mapped[float] = mapped_column(Float)
    is_healthy: Mapped[bool] = mapped_column(Boolean, default=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    recommendations: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON array
    status: Mapped[str] = mapped_column(String(20), default="completed")
    model_mode: Mapped[str] = mapped_column(String(20), default="real")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    user: Mapped["User"] = relationship(back_populates="detections")


class ChatRoom(Base):
    __tablename__ = "chat_rooms"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    doctor_id: Mapped[str] = mapped_column(ForeignKey("doctors.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    messages: Mapped[list["Message"]] = relationship(
        back_populates="room", cascade="all, delete-orphan"
    )


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    room_id: Mapped[str] = mapped_column(ForeignKey("chat_rooms.id", ondelete="CASCADE"), index=True)
    sender_id: Mapped[str] = mapped_column(String(32))
    content: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    room: Mapped["ChatRoom"] = relationship(back_populates="messages")


class Appointment(Base):
    """Booking konsultasi: satu slot 30 menit dengan satu dokter."""

    __tablename__ = "appointments"
    # Satu dokter tidak bisa punya dua booking aktif di slot yang sama (dijaga DB,
    # bukan hanya pengecekan aplikasi, supaya request bersamaan tidak lolos dua-duanya).
    __table_args__ = (
        Index(
            "uq_appointments_active_slot",
            "doctor_id",
            "starts_at",
            unique=True,
            sqlite_where=text("status = 'booked'"),
        ),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    doctor_id: Mapped[str] = mapped_column(ForeignKey("doctors.id", ondelete="CASCADE"))
    starts_at: Mapped[datetime] = mapped_column(DateTime)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(12), default="booked")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    # Hasil scan yang dilampirkan pasien (opsional); dikosongkan saat scan dihapus.
    detection_id: Mapped[str | None] = mapped_column(
        ForeignKey("detections.id"), nullable=True
    )

    user: Mapped["User"] = relationship(back_populates="appointments")
    doctor: Mapped["Doctor"] = relationship()
    detection: Mapped["Detection | None"] = relationship()
    note_record: Mapped["ConsultationNote | None"] = relationship(
        uselist=False, cascade="all, delete-orphan"
    )


class DoctorSchedule(Base):
    """Jam praktik mingguan dokter: satu baris per hari aktif (menit sejak 00:00 WIB).

    Dokter tanpa baris sama sekali memakai jam default (setiap hari 09:00-17:00).
    Setelah dokter menyimpan jadwal, ketujuh hari selalu punya baris; hari libur
    disimpan dengan start_minute == end_minute == 0.
    """

    __tablename__ = "doctor_schedules"
    __table_args__ = (UniqueConstraint("doctor_id", "weekday", name="uq_doctor_schedule_day"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    doctor_id: Mapped[str] = mapped_column(ForeignKey("doctors.id", ondelete="CASCADE"), index=True)
    weekday: Mapped[int] = mapped_column(Integer)  # 0 = Senin .. 6 = Minggu
    start_minute: Mapped[int] = mapped_column(Integer)
    end_minute: Mapped[int] = mapped_column(Integer)


class DoctorClosure(Base):
    """Tanggal WIB saat dokter tidak praktik (di luar pola mingguan)."""

    __tablename__ = "doctor_closures"
    __table_args__ = (UniqueConstraint("doctor_id", "day", name="uq_doctor_closure_day"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    doctor_id: Mapped[str] = mapped_column(ForeignKey("doctors.id", ondelete="CASCADE"), index=True)
    day: Mapped[Date] = mapped_column(SqlDate)


class ConsultationNote(Base):
    """Catatan konsultasi dokter untuk satu booking (SOAP + saran pengobatan).

    Draf sampai `published_at` diisi ("Kirim ke pasien"); hanya yang terkirim terlihat pasien.
    """

    __tablename__ = "consultation_notes"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    appointment_id: Mapped[str] = mapped_column(
        ForeignKey("appointments.id", ondelete="CASCADE"), unique=True
    )
    subjective: Mapped[str | None] = mapped_column(Text, nullable=True)
    objective: Mapped[str | None] = mapped_column(Text, nullable=True)
    assessment: Mapped[str | None] = mapped_column(Text, nullable=True)
    plan: Mapped[str | None] = mapped_column(Text, nullable=True)
    advice: Mapped[str | None] = mapped_column(Text, nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Notification(Base):
    """Notifikasi di dalam app untuk satu akun (pasien atau dokter)."""

    __tablename__ = "notifications"
    __table_args__ = (
        # Pengingat sesi: satu per orang per booking (aman dari request bersamaan).
        Index(
            "uq_notifications_session_soon",
            "user_id",
            "target_id",
            unique=True,
            sqlite_where=text("kind = 'session_soon'"),
        ),
        # Pesan: paling banyak satu notifikasi belum dibaca per room.
        Index(
            "uq_notifications_unread_message",
            "user_id",
            "target_id",
            unique=True,
            sqlite_where=text("kind = 'message' AND read_at IS NULL"),
        ),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(24))
    title: Mapped[str] = mapped_column(String(160))
    body: Mapped[str] = mapped_column(String(300))
    target_type: Mapped[str | None] = mapped_column(String(16), nullable=True)
    target_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    read_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
