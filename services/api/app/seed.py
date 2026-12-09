"""
Seed data awal: satu user demo dan lima dokter spesialis kulit.

Idempotent — hanya mengisi kalau tabel masih kosong, jadi aman dipanggil
setiap startup (lihat lifespan di app/main.py).

@format
"""

import logging

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import Doctor, Facility, User
from .security import hash_password

logger = logging.getLogger("blume.seed")

# Password demo semua akun dokter (dicatat di README).
DOCTOR_PASSWORD = "dokter1234"

# Lima dokter spesialis kulit Indonesia (data dummy untuk demo)
DOCTORS: list[dict] = [
    {
        "name": "dr. Anindya Prameswari, Sp.KK",
        "email": "anindya@blume.id",
        "specialization": "Spesialis Kulit dan Kelamin",
        "hospital": "RS Cipto Mangunkusumo, Jakarta",
        "rating": 4.9,
        "is_online": True,
        "price": 150000,
    },
    {
        "name": "dr. Bagas Wirawan, Sp.DVE",
        "email": "bagas@blume.id",
        "specialization": "Dermatologi, Venereologi, dan Estetika",
        "hospital": "RS Sardjito, Yogyakarta",
        "rating": 4.8,
        "is_online": True,
        "price": 100000,
    },
    {
        "name": "dr. Catharina Ayu, Sp.KK",
        "email": "catharina@blume.id",
        "specialization": "Spesialis Kulit dan Kelamin",
        "hospital": "RSUD Dr. Soetomo, Surabaya",
        "rating": 4.7,
        "is_online": False,
        "price": 75000,
    },
    {
        "name": "dr. Dimas Saputra, Sp.DVE",
        "email": "dimas@blume.id",
        "specialization": "Dermatologi, Venereologi, dan Estetika",
        "hospital": "RSUP Prof. Ngoerah, Denpasar",
        "rating": 4.6,
        "is_online": True,
        "price": 60000,
    },
    {
        "name": "dr. Eliza Rahmawati, Sp.KK",
        "email": "eliza@blume.id",
        "specialization": "Spesialis Kulit dan Kelamin",
        "hospital": "RS Hasan Sadikin, Bandung",
        "rating": 4.5,
        "is_online": False,
        "price": 50000,
    },
]


# Faskes dengan poli kulit, Jakarta dan Tangerang. DATA CONTOH untuk demo:
# koordinat perkiraan, bukan data resmi. (nama, kota, alamat, lat, lng)
FACILITIES: list[tuple[str, str, str, float, float]] = [
    ("RSUPN Dr. Cipto Mangunkusumo", "Jakarta Pusat", "Jl. Diponegoro No. 71, Senen", -6.1966, 106.8465),
    ("RSPAD Gatot Soebroto", "Jakarta Pusat", "Jl. Abdul Rahman Saleh No. 24", -6.1793, 106.8369),
    ("RS Husada", "Jakarta Pusat", "Jl. Raya Mangga Besar No. 137", -6.1496, 106.8277),
    ("RS Hermina Kemayoran", "Jakarta Pusat", "Jl. Selang Tengah Raya, Kemayoran", -6.1656, 106.8444),
    ("RS Islam Jakarta Cempaka Putih", "Jakarta Pusat", "Jl. Cempaka Putih Tengah I", -6.1727, 106.8715),
    ("RS Siloam Semanggi", "Jakarta Selatan", "Jl. Garnisun Dalam No. 2-3, Karet Semanggi", -6.2216, 106.8165),
    ("RS Mayapada Kuningan", "Jakarta Selatan", "Jl. Mega Kuningan Barat Kav. E4", -6.2285, 106.8288),
    ("RS Medistra", "Jakarta Selatan", "Jl. Jend. Gatot Subroto Kav. 59", -6.2312, 106.8285),
    ("RS Pusat Pertamina", "Jakarta Selatan", "Jl. Kyai Maja No. 43, Kebayoran Baru", -6.2490, 106.7958),
    ("RS Pondok Indah - Pondok Indah", "Jakarta Selatan", "Jl. Metro Duta Kav. UE, Pondok Indah", -6.2766, 106.7834),
    ("RSUP Fatmawati", "Jakarta Selatan", "Jl. RS Fatmawati Raya No. 4", -6.2920, 106.7943),
    ("RS Siloam TB Simatupang", "Jakarta Selatan", "Jl. R.A. Kartini, Cilandak", -6.2894, 106.7855),
    ("RS Premier Jatinegara", "Jakarta Timur", "Jl. Raya Jatinegara Barat No. 126", -6.2133, 106.8710),
    ("RSUD Pasar Rebo", "Jakarta Timur", "Jl. Tarum Barat, Pasar Rebo", -6.3062, 106.8815),
    ("RS Pondok Indah - Puri Indah", "Jakarta Barat", "Jl. Puri Indah Raya Blok S-2, Kembangan", -6.1881, 106.7342),
    ("RS Siloam Kebon Jeruk", "Jakarta Barat", "Jl. Raya Perjuangan Kav. 8, Kebon Jeruk", -6.1946, 106.7704),
    ("RS Pluit", "Jakarta Utara", "Jl. Raya Pluit Selatan No. 2", -6.1273, 106.7933),
    ("RS Mitra Keluarga Kelapa Gading", "Jakarta Utara", "Jl. Bukit Gading Raya Kav. 2", -6.1546, 106.9053),
    ("RS Siloam Lippo Village", "Kota Tangerang", "Jl. Siloam No. 6, Lippo Karawaci", -6.2262, 106.6078),
    ("RS Sari Asih Ciledug", "Kota Tangerang", "Jl. Otto Iskandardinata, Ciledug", -6.2315, 106.7123),
    ("RS Omni Alam Sutera", "Tangerang Selatan", "Jl. Jalur Sutera Barat Kav. 16, Alam Sutera", -6.2430, 106.6483),
    ("RS Eka Hospital BSD", "Tangerang Selatan", "BSD Sektor XIV, Jl. Boulevard BSD Raya", -6.3025, 106.6493),
    ("RS Premier Bintaro", "Tangerang Selatan", "Jl. MH. Thamrin Sektor 7, Bintaro Jaya", -6.2690, 106.7283),
    ("RSUD Kabupaten Tangerang", "Kabupaten Tangerang", "Jl. Raya Curug-Tigaraksa", -6.2574, 106.4789),
]


def seed_facilities(db: Session) -> None:
    """Isi tabel faskes kalau masih kosong (idempoten)."""
    if (db.scalar(select(func.count()).select_from(Facility)) or 0) == 0:
        db.add_all(
            Facility(name=n, city=c, address=a, lat=la, lng=lo)
            for n, c, a, la, lo in FACILITIES
        )
        db.commit()


def seed(db: Session) -> None:
    """Isi data awal kalau tabel users/doctors masih kosong."""
    user_count = db.scalar(select(func.count()).select_from(User)) or 0
    if user_count == 0:
        db.add(
            User(
                name="Demo Blume",
                email="demo@blume.id",
                password_hash=hash_password("demo1234"),
            )
        )

    doctor_count = db.scalar(select(func.count()).select_from(Doctor)) or 0
    if doctor_count == 0:
        db.add_all([Doctor(**data) for data in DOCTORS])

    db.commit()
    seed_facilities(db)
    link_doctor_accounts(db)


def link_doctor_accounts(db: Session) -> None:
    """Buat akun login (role doctor) untuk dokter yang belum punya.

    Idempoten per dokter: dokter yang sudah tertaut tidak disentuh (password
    tidak di-reset). Bila email dokter sudah dipakai akun lain (mis. pasien
    mendaftar sebelum fitur ini ada), dokter itu dilewati supaya akun pasien
    tidak berubah jadi dokter.
    """
    doctors = db.scalars(
        select(Doctor).where(Doctor.user_id.is_(None), Doctor.email.is_not(None))
    ).all()
    for doctor in doctors:
        taken = db.scalar(select(User).where(User.email == doctor.email))
        if taken is not None:
            logger.warning(
                "Akun dokter %s dilewati: email %s sudah dipakai akun lain",
                doctor.name,
                doctor.email,
            )
            continue
        user = User(
            role="doctor",
            name=doctor.name,
            email=doctor.email,
            password_hash=hash_password(DOCTOR_PASSWORD),
        )
        db.add(user)
        db.flush()
        doctor.user_id = user.id
    db.commit()
