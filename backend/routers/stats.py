from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import User
from schemas import UserStats
from auth import get_current_user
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
    from models import Location
    result = await db.execute(select(Location).order_by(Location.name))
    locs = result.scalars().all()
    return [{"code": l.code, "name": l.name, "color_class": l.color_class, "hex_color": l.hex_color} for l in locs]
