from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from datetime import date, timedelta
from typing import Optional

from database import get_db
from models import DESTINATION_ONLY_LOCATION_CODES, User, Availability, Location
from schemas import AvailabilityCreate, AvailabilityOut, AvailabilityUpdate
from auth import get_current_user

router = APIRouter()


def _to_out(avail: Availability, user: User, location: Location) -> AvailabilityOut:
    return AvailabilityOut(
        id=avail.id,
        user_id=user.id,
        user_name=user.name,
        location_code=location.code,
        location_name=location.name,
        location_color=location.color_class,
        work_site_code=avail.work_site_code,
        date=avail.date,
        is_driver_volunteer=avail.is_driver_volunteer,
        late_departure=avail.late_departure,
    )


@router.get("", response_model=list[AvailabilityOut])
@router.get("/", response_model=list[AvailabilityOut], include_in_schema=False)
async def list_availabilities(
    work_site: str = "ARC",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if start_date is None:
        today = date.today()
        start_date = today - timedelta(days=today.weekday())  # Monday
    if end_date is None:
        end_date = start_date + timedelta(days=14)  # 3 weeks

    conditions = [
        Availability.work_site_code == work_site,
        Availability.date >= start_date,
        Availability.date <= end_date,
        User.is_active == True,
        User.is_admin == False,
    ]
    preferred_work_site = (
        current_user.default_work_site
        if not current_user.is_admin
        else work_site
    )
    if preferred_work_site:
        conditions.append(User.default_work_site == preferred_work_site)

    result = await db.execute(
        select(Availability, User, Location)
        .join(User, Availability.user_id == User.id)
        .join(Location, Availability.location_id == Location.id)
        .where(and_(*conditions))
        .order_by(Availability.date, User.name)
    )
    rows = result.all()
    return [_to_out(a, u, l) for a, u, l in rows]


@router.post("", response_model=AvailabilityOut)
@router.post("/", response_model=AvailabilityOut, include_in_schema=False)
async def set_availability(
    data: AvailabilityCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    target_user_id = data.user_id or current_user.id
    if data.user_id and not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Non puoi modificare le disponibilità di altri utenti")
    if data.location_code.upper() in DESTINATION_ONLY_LOCATION_CODES:
        raise HTTPException(
            status_code=400,
            detail=f"{data.location_code.upper()} è una sede di arrivo e non un luogo di partenza",
        )

    target_result = await db.execute(
        select(User).where(
            User.id == target_user_id,
            User.is_active == True,
            User.is_admin == False,
        )
    )
    target_user = target_result.scalar_one_or_none()
    if not target_user:
        raise HTTPException(status_code=404, detail="Utente partecipante non trovato")

    # Resolve location
    loc_result = await db.execute(select(Location).where(Location.code == data.location_code))
    location = loc_result.scalar_one_or_none()
    if not location:
        raise HTTPException(status_code=400, detail=f"Luogo '{data.location_code}' non trovato")

    # Upsert: delete existing for same user+date+site
    existing = await db.execute(
        select(Availability).where(
            and_(
                Availability.user_id == target_user_id,
                Availability.date == data.date,
                Availability.work_site_code == data.work_site_code,
            )
        )
    )
    old = existing.scalar_one_or_none()
    if old:
        await db.delete(old)

    avail = Availability(
        user_id=target_user_id,
        location_id=location.id,
        work_site_code=data.work_site_code,
        date=data.date,
        is_driver_volunteer=data.is_driver_volunteer,
        late_departure=data.late_departure,
    )
    db.add(avail)
    await db.commit()
    await db.refresh(avail)
    return _to_out(avail, target_user, location)


@router.delete("/{avail_id}", status_code=204)
async def delete_availability(
    avail_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Availability).where(Availability.id == avail_id))
    avail = result.scalar_one_or_none()
    if not avail:
        raise HTTPException(status_code=404, detail="Disponibilità non trovata")
    if not current_user.is_admin and avail.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Non autorizzato")
    await db.delete(avail)
    await db.commit()
