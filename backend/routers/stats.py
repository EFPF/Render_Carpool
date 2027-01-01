from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from database import get_db
from models import DESTINATION_ONLY_LOCATION_CODES, Location, User
from schemas import LocationCreate, LocationOut, LocationUpdate, UserStats
from auth import get_admin_user, get_current_user
from carpool_logic import get_g_factor

router = APIRouter()


@router.get("/g-factor", response_model=list[UserStats])
async def all_g_factors(
    work_site: str = "ARC",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    effective_work_site = (
        current_user.default_work_site
        if not current_user.is_admin and current_user.default_work_site
        else work_site
    )
    query = select(User).where(User.is_active == True, User.is_admin == False)
    if not current_user.is_admin:
        query = query.where(User.default_work_site == effective_work_site)
    result = await db.execute(query.order_by(User.name))
    users = result.scalars().all()

    stats = []
    for user in users:
        g, driven, available, weighted = await get_g_factor(
            user.id,
            db,
            effective_work_site,
        )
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
    return [
        {"code": location.code, "name": location.name, "color_class": location.color_class, "hex_color": location.hex_color}
        for location in locs
        if location.code not in DESTINATION_ONLY_LOCATION_CODES
    ]


@router.post("/locations", response_model=LocationOut, status_code=status.HTTP_201_CREATED)
async def create_location(
    data: LocationCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    if data.code in DESTINATION_ONLY_LOCATION_CODES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{data.code} è una sede di arrivo e non un luogo di partenza",
        )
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
    if code.upper() in DESTINATION_ONLY_LOCATION_CODES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{code.upper()} è una sede di arrivo e non un luogo di partenza",
        )
    result = await db.execute(select(Location).where(Location.code == code.upper()))
    location = result.scalar_one_or_none()
    if location is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Luogo non trovato")
    location.name = data.name
    await db.commit()
    await db.refresh(location)
    return location
