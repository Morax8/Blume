"""
Setup database: engine, session, dan Base untuk model ORM.

Default pakai SQLite (file blume.db) supaya bisa langsung jalan.
Untuk produksi tinggal set DATABASE_URL ke PostgreSQL.

@format
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings


def _normalisasi_url(url: str) -> str:
    """Samakan format URL database dari penyedia cloud.

    Supabase/Aiven/HF memberi `postgres://` atau `postgresql://` tanpa driver.
    SQLAlchemy 2.x butuh driver eksplisit, kalau tidak akan error
    "No module named 'psycopg2'" saat pertama kali connect.
    """
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg2://", 1)
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg2://", 1)
    return url


DATABASE_URL = _normalisasi_url(settings.DATABASE_URL)

connect_args = {}
if DATABASE_URL.startswith("sqlite"):
    # SQLite butuh ini agar bisa dipakai lintas thread (FastAPI + socket.io)
    connect_args = {"check_same_thread": False}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    """Base declarative untuk semua model."""


def get_db():
    """Dependency FastAPI: buka sesi, tutup otomatis setelah request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
