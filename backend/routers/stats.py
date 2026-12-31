from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from database import get_db
from models import Location, User
from schemas import LocationCreate, LocationOut, LocationUpdate, UserStats
from auth import get_admin_user, get_current_user
from carpool_logic import get_g_factor

router = APIRouter()


@router.get("/g-factor", response_model=list[UserStats])
async def all_g_factors(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(User).where(User.is_active == True, User.is_admin == False).order_by(User.name))
    users = result.scalars().all()

    stats = []
    for user in users:
        g, driven, available, weighted = await get_g_factor(user.id, db)
        stats.append(UserStats(
            user_id=user.id,
            name=user.name,
            has_car=user.has_car,
            times_driven=driven,
            times_available=available,
            g_factor=g,
            weighted_drives=round(weighted, 2),
        ))

    # Sort by g_factor ascending (lowest first = next to drive)
    stats.sort(key=lambda s: s.g_factor)
    return stats


@router.get("/locations")
async def get_locations(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Location).order_by(Location.name))
    locs = result.scalars().all()
    return [{"code": l.code, "name": l.name, "color_class": l.color_class, "hex_color": l.hex_color} for l in locs]


@router.post("/locations", response_model=LocationOut, status_code=status.HTTP_201_CREATED)
async def create_location(
    data: LocationCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    location = Location(
        code=data.code,
        name=data.name,
        color_class="luogo-custom",
        hex_color="#e5e7eb",
    )
    db.add(location)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Esiste già un luogo con il codice {data.code}",
        ) from exc
    await db.refresh(location)
    return location


@router.patch("/locations/{code}", response_model=LocationOut)
async def rename_location(
    code: str,
    data: LocationUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    result = await db.execute(select(Location).where(Location.code == code.upper()))
    location = result.scalar_one_or_none()
    if location is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Luogo non trovato")
    location.name = data.name
    await db.commit()
    await db.refresh(location)
    return location
