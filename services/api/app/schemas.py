"""
Skema Pydantic (request & response) untuk Blume API.

Nama field response memakai camelCase supaya langsung cocok dengan tipe
TypeScript di aplikasi React Native (lihat src/types/*.ts).

@format
"""

from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


# ─────────────────────────────────────────────────────────────
# Helper
# ─────────────────────────────────────────────────────────────
def iso(dt: Optional[datetime]) -> str:
    """Format datetime jadi ISO 8601 dengan sufiks Z."""
    if dt is None:
        return ""
    return dt.isoformat() + "Z"


# ─────────────────────────────────────────────────────────────
# Auth
# ─────────────────────────────────────────────────────────────
class RegisterPayload(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class LoginPayload(BaseModel):
    email: EmailStr
    password: str


class UpdateProfilePayload(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    avatarUrl: Optional[str] = Field(default=None, max_length=500)


class ChangePasswordPayload(BaseModel):
    currentPassword: str
    newPassword: str = Field(min_length=6, max_length=128)


class DeleteAccountPayload(BaseModel):
    password: str


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    avatarUrl: Optional[str] = None
    phone: Optional[str] = None
    createdAt: Optional[str] = None
    role: str = "patient"
    # Id profil dokter (tabel doctors) untuk akun dokter; null untuk pasien.
    doctorId: Optional[str] = None


class AuthResponse(BaseModel):
    token: str
    user: UserOut


# ─────────────────────────────────────────────────────────────
# Doctor
# ─────────────────────────────────────────────────────────────
class DoctorOut(BaseModel):
    id: str
    name: str
    email: Optional[str] = None
    avatarUrl: Optional[str] = None
    specialization: str
    hospital: Optional[str] = None
    rating: Optional[float] = None
    isOnline: Optional[bool] = None
    price: Optional[int] = None
    bio: Optional[str] = None


class FacilityOut(BaseModel):
    id: str
    name: str
    city: str
    address: str
    lat: float
    lng: float
    distanceKm: float


# ─────────────────────────────────────────────────────────────
# Booking konsultasi
# ─────────────────────────────────────────────────────────────
class SlotOut(BaseModel):
    startsAt: str
    available: bool


class DetectionBrief(BaseModel):
    """Ringkasan scan yang dilampirkan ke booking."""

    id: str
    diseaseName: str
    confidence: float
    imageUrl: str


class AppointmentCreate(BaseModel):
    doctorId: str
    startsAt: datetime
    note: Optional[str] = Field(default=None, max_length=500)
    # Scan milik pasien yang dilampirkan (opsional).
    detectionId: Optional[str] = None


class AppointmentOut(BaseModel):
    id: str
    doctorId: str
    doctor: DoctorOut
    startsAt: str
    endsAt: str
    note: Optional[str] = None
    status: str
    phase: str
    serverNow: str
    detection: Optional[DetectionBrief] = None
    # True bila dokter sudah mengirim catatan konsultasi.
    hasNote: bool = False


# ─────────────────────────────────────────────────────────────
# Catatan konsultasi
# ─────────────────────────────────────────────────────────────
class NoteIn(BaseModel):
    """Field yang dikirim saja yang diubah."""

    subjective: Optional[str] = Field(default=None, max_length=2000)
    objective: Optional[str] = Field(default=None, max_length=2000)
    assessment: Optional[str] = Field(default=None, max_length=2000)
    plan: Optional[str] = Field(default=None, max_length=2000)
    advice: Optional[str] = Field(default=None, max_length=2000)


class NotificationOut(BaseModel):
    id: str
    kind: str  # booking_new | booking_cancelled | message | note_published | session_soon
    title: str
    body: str
    targetType: Optional[str] = None  # 'appointment' | 'room'
    targetId: Optional[str] = None
    read: bool
    createdAt: str


class NoteOut(BaseModel):
    subjective: Optional[str] = None
    objective: Optional[str] = None
    assessment: Optional[str] = None
    plan: Optional[str] = None
    advice: Optional[str] = None
    status: str  # 'draft' | 'published'
    publishedAt: Optional[str] = None
    updatedAt: str
    editableUntil: str


# ─────────────────────────────────────────────────────────────
# Portal dokter
# ─────────────────────────────────────────────────────────────
class PatientBrief(BaseModel):
    id: str
    name: str
    avatarUrl: Optional[str] = None


class DoctorAppointmentOut(BaseModel):
    id: str
    startsAt: str
    endsAt: str
    phase: str
    status: str
    note: Optional[str] = None
    serverNow: str
    patient: PatientBrief
    roomId: Optional[str] = None
    detection: Optional[DetectionBrief] = None
    noteStatus: str = "none"  # 'none' | 'draft' | 'published'


class DoctorRoomOut(BaseModel):
    roomId: str
    patient: PatientBrief
    lastMessage: Optional[str] = None
    lastMessageAt: Optional[str] = None
    # Booking acuan room (aktif -> akan datang -> terakhir selesai).
    appointmentId: Optional[str] = None
    phase: Optional[str] = None


class WeeklyHours(BaseModel):
    weekday: int = Field(ge=0, le=6)  # 0 = Senin .. 6 = Minggu
    start: str = Field(pattern=r"^\d{2}:\d{2}$")  # HH:MM WIB
    end: str = Field(pattern=r"^\d{2}:\d{2}$")


class PracticeScheduleIn(BaseModel):
    weekly: list[WeeklyHours] = Field(default_factory=list, max_length=7)
    closures: list[date] = Field(default_factory=list, max_length=31)


class PracticeScheduleOut(BaseModel):
    weekly: list[WeeklyHours]
    closures: list[str]
    isDefault: bool


class DoctorMePayload(BaseModel):
    """PATCH /api/doctor/me: hanya field yang dikirim yang diubah.

    Tarif tidak termasuk: dikelola admin (field `price` dari klien diabaikan).
    """

    isOnline: Optional[bool] = None
    hospital: Optional[str] = Field(default=None, max_length=190)
    bio: Optional[str] = Field(default=None, max_length=300)


# ─────────────────────────────────────────────────────────────
# Detection
# ─────────────────────────────────────────────────────────────
class DetectionResult(BaseModel):
    id: str
    imageUrl: str
    diseaseName: str
    confidence: float
    isHealthy: bool
    description: Optional[str] = None
    recommendations: Optional[list[str]] = None
    status: Optional[str] = "completed"
    createdAt: str
    # Field tambahan (tidak ada di tipe RN, aman diabaikan)
    severity: Optional[str] = None
    topPredictions: Optional[list["PredictionOut"]] = None
    modelMode: Optional[str] = None


class PredictionOut(BaseModel):
    diseaseName: str
    confidence: float


class DetectionHistoryItem(BaseModel):
    id: str
    imageUrl: str
    diseaseName: str
    confidence: float
    isHealthy: bool
    scannedAt: str


# ─────────────────────────────────────────────────────────────
# Chat
# ─────────────────────────────────────────────────────────────
class ChatMessageOut(BaseModel):
    id: str
    roomId: str
    senderId: str
    content: str
    createdAt: str
    status: Optional[str] = "sent"
    isMine: Optional[bool] = None


class ChatRoomOut(BaseModel):
    id: str
    userId: str
    doctorId: str
    createdAt: str
    # Hanya diisi portal dokter: booking acuan room (aktif -> akan datang -> terakhir selesai).
    referenceAppointmentId: Optional[str] = None


class HealthOut(BaseModel):
    status: str
    modelMode: str
    modelLoaded: bool
    modelPath: str
    numClasses: int
    database: str
