"""
Router faskes: rumah sakit dengan poli kulit terdekat dari posisi pengguna.

Cakupan data: Jakarta dan Tangerang (data contoh untuk demo). Jarak garis
lurus (Haversine); hasil di dalam radius, diurutkan dari yang terdekat.

@format
"""

from math import asin, cos, radians, sin, sqrt

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Facility, User
from ..schemas import FacilityOut

router = APIRouter(prefix="/api/facilities", tags=["facilities"])

EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Jarak garis lurus dua titik koordinat, dalam kilometer."""
    dlat = radians(lat2 - lat1)
    dlng = radians(lng2 - lng1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlng / 2) ** 2
    return 2 * EARTH_RADIUS_KM * asin(sqrt(a))


@router.get("/nearby", response_model=list[FacilityOut])
def nearby_facilities(
    lat: float = Query(ge=-90, le=90),
    lng: float = Query(ge=-180, le=180),
    radiusKm: float = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Faskes dalam radius (1-50 km) dari titik (lat, lng), terdekat dulu."""
    items: list[FacilityOut] = []
    for f in db.scalars(select(Facility)).all():
        d = haversine_km(lat, lng, f.lat, f.lng)
        if d <= radiusKm:
            items.append(
                FacilityOut(
                    id=f.id,
                    name=f.name,
                    city=f.city,
                    address=f.address,
                    lat=f.lat,
                    lng=f.lng,
                    distanceKm=round(d, 1),
                )
            )
    items.sort(key=lambda i: i.distanceKm)
    return items
