"""
Router autentikasi: register, login, dan profil user.

Semua endpoint berada di bawah prefix /api/auth (dipakai authService
di aplikasi React Native).

@format
"""

import logging
import re
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from PIL import Image
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import schemas
from ..config import settings
from ..database import get_db
from ..deps import get_current_patient, get_current_user, public_base_url
from ..models import ChatRoom, Detection, Doctor, User
from ..schemas import (
    AuthResponse,
    ChangePasswordPayload,
    DeleteAccountPayload,
    LoginPayload,
    RegisterPayload,
    UpdateProfilePayload,
    UserOut,
)
from ..security import create_access_token, hash_password, verify_password

logger = logging.getLogger("blume.auth")

router = APIRouter(prefix="/api/auth", tags=["auth"])

# Ekstensi gambar yang diterima; di luar daftar ini dipaksa jadi .jpg
ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
AVATAR_SUBDIR = "avatars"


def to_user_out(user: User) -> UserOut:
    """Konversi model ORM User -> skema response camelCase.

    Untuk akun dokter, nama dan foto diambil dari profil dokter (yang dilihat
    pasien), supaya tidak ada dua sumber data.
    """
    doctor = user.doctor_profile if user.role == "doctor" else None
    return UserOut(
        id=user.id,
        name=doctor.name if doctor else user.name,
        email=user.email,
        avatarUrl=doctor.avatar_url if doctor else user.avatar_url,
        phone=user.phone,
        createdAt=schemas.iso(user.created_at),
        role=user.role,
        doctorId=doctor.id if doctor else None,
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterPayload, db: Session = Depends(get_db)):
    """Daftar akun baru. Email harus unik; password di-hash dengan PBKDF2."""
    existing = db.scalar(select(User).where(User.email == payload.email))
    doctor_email = db.scalar(select(Doctor.id).where(Doctor.email == payload.email))
    if existing is not None or doctor_email is not None:
        raise HTTPException(status_code=400, detail="Email sudah terdaftar")

    user = User(
        name=payload.name,
        email=payload.email,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    return AuthResponse(token=create_access_token(user.id), user=to_user_out(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginPayload, db: Session = Depends(get_db)):
    """Login dengan email + password; kembalikan JWT dan data user."""
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email atau password salah")

    return AuthResponse(token=create_access_token(user.id), user=to_user_out(user))


@router.get("/profile", response_model=UserOut)
def get_profile(current_user: User = Depends(get_current_user)):
    """Ambil profil user yang sedang login."""
    return to_user_out(current_user)


@router.patch("/profile", response_model=UserOut)
def update_profile(
    payload: UpdateProfilePayload,
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    """Update profil: hanya field yang dikirim (tidak None) yang diubah."""
    if payload.name is not None:
        current_user.name = payload.name
    if payload.phone is not None:
        current_user.phone = payload.phone
    # avatarUrl sengaja diabaikan: avatar hanya diubah lewat POST /auth/avatar,
    # supaya URL yang dikontrol user tidak menentukan file mana yang dihapus server.

    db.commit()
    db.refresh(current_user)
    return to_user_out(current_user)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Ganti password: wajib password lama yang benar, baru harus berbeda."""
    if not verify_password(payload.currentPassword, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Password lama salah")
    if payload.newPassword == payload.currentPassword:
        raise HTTPException(
            status_code=400,
            detail="Password baru harus berbeda dari password lama",
        )
    current_user.password_hash = hash_password(payload.newPassword)
    db.commit()
    return {"success": True}


# Nama file avatar yang dibuat server: uuid4 hex + ekstensi yang diizinkan.
_AVATAR_NAME = re.compile(r"[0-9a-f]{32}\.(?:jpg|jpeg|png|webp|bmp)")


def _avatar_filename(url: str | None) -> str | None:
    """Nama file avatar buatan server dari URL /uploads/avatars/, selain itu None."""
    if url and f"/uploads/{AVATAR_SUBDIR}/" in url:
        name = Path(url).name
        if _AVATAR_NAME.fullmatch(name):
            return name
    return None


def store_avatar(image: UploadFile, request: Request) -> str:
    """Validasi + simpan gambar avatar; kembalikan URL publiknya."""
    if not (image.content_type or "").startswith("image/"):
        raise HTTPException(status_code=400, detail="File harus berupa gambar")
    data = image.file.read()
    if not data:
        raise HTTPException(status_code=400, detail="File harus berupa gambar")
    if len(data) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail=f"Ukuran gambar maksimal {settings.MAX_UPLOAD_MB} MB",
        )
    try:
        Image.open(BytesIO(data)).verify()
    except Exception as exc:  # noqa: BLE001 — isi bukan gambar valid
        raise HTTPException(status_code=400, detail="File harus berupa gambar") from exc

    ext = Path(image.filename or "").suffix.lower()
    if ext not in ALLOWED_EXT:
        ext = ".jpg"
    folder = Path(settings.UPLOAD_DIR) / AVATAR_SUBDIR
    folder.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{ext}"
    (folder / filename).write_bytes(data)
    return f"{public_base_url(request)}/uploads/{AVATAR_SUBDIR}/{filename}"


def remove_avatar_file(url: str | None) -> None:
    """Hapus file avatar lama bila file itu buatan server; URL lain diabaikan."""
    old_name = _avatar_filename(url)
    if old_name:
        try:
            (Path(settings.UPLOAD_DIR) / AVATAR_SUBDIR / old_name).unlink(missing_ok=True)
        except OSError:
            logger.warning("Gagal menghapus avatar lama %s", old_name)


@router.post("/avatar", response_model=UserOut)
def upload_avatar(
    request: Request,
    image: UploadFile = File(...),
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    """Upload foto profil; avatar lama (jika file lokal) dihapus setelah yang baru tersimpan."""
    url = store_avatar(image, request)
    old_url = current_user.avatar_url
    current_user.avatar_url = url
    db.commit()
    db.refresh(current_user)
    remove_avatar_file(old_url)
    return to_user_out(current_user)


@router.delete("/account")
def delete_account(
    payload: DeleteAccountPayload,
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    """Hapus akun permanen: scan + file gambar, avatar, chat room + pesan, lalu user."""
    if not verify_password(payload.password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Password salah")

    scan_files = [
        Path(d.image_path).name
        for d in db.scalars(select(Detection).where(Detection.user_id == current_user.id)).all()
    ]
    avatar_file = _avatar_filename(current_user.avatar_url)

    # ChatRoom/Message tidak punya cascade ORM dari User dan SQLite tidak
    # menegakkan FK secara default, jadi hapus room (cascade ORM ke pesan) eksplisit.
    for room in db.scalars(select(ChatRoom).where(ChatRoom.user_id == current_user.id)).all():
        db.delete(room)
    db.delete(current_user)  # cascade ORM ke detections
    db.commit()

    upload_dir = Path(settings.UPLOAD_DIR)
    targets = [upload_dir / n for n in scan_files]
    if avatar_file:
        targets.append(upload_dir / AVATAR_SUBDIR / avatar_file)
    for path in targets:
        try:
            path.unlink(missing_ok=True)
        except OSError:
            logger.warning("Gagal menghapus file %s", path.name)
    return {"success": True}
