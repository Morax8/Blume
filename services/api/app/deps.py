"""
Dependency FastAPI: ambil user yang sedang login dari header Authorization.

@format
"""

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models import Doctor, User
from .security import decode_access_token

bearer = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    """Validasi Bearer token lalu kembalikan objek User."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token tidak ditemukan",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = decode_access_token(credentials.credentials)
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token tidak valid atau sudah kedaluwarsa",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User tidak ditemukan",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def get_current_patient(user: User = Depends(get_current_user)) -> User:
    """User login yang berperan pasien; akun dokter ditolak 403."""
    if user.role != "patient":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Khusus akun pasien")
    return user


def get_current_doctor(user: User = Depends(get_current_user)) -> tuple[User, Doctor]:
    """(akun, profil dokter) untuk user login berperan dokter; selain itu 403."""
    if user.role != "doctor" or user.doctor_profile is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Khusus akun dokter")
    return user, user.doctor_profile


def public_base_url(request: Request) -> str:
    """Base URL publik untuk menyusun URL file di /uploads."""
    if settings.PUBLIC_BASE_URL:
        return settings.PUBLIC_BASE_URL
    return str(request.base_url).rstrip("/")
