from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import date
from typing import Optional

from database import get_db
from models import User, Crew, CrewMembership, DrivingRecord, Location
from schemas import CrewGroupOut, SaveCrewRequest, SavedCrewOut
from auth import get_current_user
from carpool_logic import compute_crews, CREW_SIZE_WEIGHTS

router = APIRouter()


@router.get("/suggest", response_model=list[CrewGroupOut])
async def suggest_crews(
    target_date: date,
    work_site: str = "ARC",
    max_passengers: int = 5,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if max_passengers not in (4, 5):
        raise HTTPException(status_code=400, detail="max_passengers deve essere 4 o 5")
    preferred_work_site = (
        current_user.default_work_site
        if not current_user.is_admin
        else work_site
    )
    return await compute_crews(
        target_date,
        work_site,
        db,
        max_passengers,
        preferred_work_site,
    )


@router.post("/save", response_model=dict)
async def save_crew(
    data: SaveCrewRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    member_result = await db.execute(
        select(User).where(
            User.id.in_(data.member_user_ids),
            User.is_active == True,
            User.is_admin == False,
        )
    )
    members = member_result.scalars().all()
    if len(members) != len(set(data.member_user_ids)):
        raise HTTPException(status_code=400, detail="Un amministratore non può partecipare a un equipaggio")
    if data.driver_user_id not in {member.id for member in members}:
        raise HTTPException(status_code=400, detail="Il guidatore deve essere un membro dell'equipaggio")

    crew_size = len(data.member_user_ids)
    driver = next(member for member in members if member.id == data.driver_user_id)
    capacity = min(data.max_size, driver.max_passengers)
    if crew_size > capacity:
        raise HTTPException(
            status_code=400,
            detail=f"L'equipaggio supera la capienza di {capacity} posti del guidatore selezionato",
        )

    crew = Crew(
        date=data.date,
        location_code=data.location_code,
        work_site_code=data.work_site_code,
        driver_user_id=data.driver_user_id,
        max_size=capacity,
        notes=data.notes,
    )
    db.add(crew)
    await db.flush()

    for uid in data.member_user_ids:
        membership = CrewMembership(
            crew_id=crew.id,
            user_id=uid,
            is_driver=(uid == data.driver_user_id),
        )
        db.add(membership)

    # Record the driving event
    weight = CREW_SIZE_WEIGHTS.get(crew_size, 1.0)
    record = DrivingRecord(
        user_id=data.driver_user_id,
        date=data.date,
        crew_size=crew_size,
        location_code=data.location_code,
        work_site_code=data.work_site_code,
        weight=weight,
    )
    db.add(record)

    await db.commit()
    return {"ok": True, "crew_id": crew.id}


@router.get("/history", response_model=list[dict])
async def crew_history(
    work_site: Optional[str] = None,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Crew).order_by(Crew.saved_at.desc()).limit(limit)
    if work_site:
        q = q.where(Crew.work_site_code == work_site)
    result = await db.execute(q)
    crews = result.scalars().all()

    out = []
    for crew in crews:
        mem_result = await db.execute(
            select(CrewMembership, User)
            .join(User, CrewMembership.user_id == User.id)
            .where(CrewMembership.crew_id == crew.id)
        )
        members = [
            {"user_id": u.id, "name": u.name, "is_driver": m.is_driver}
            for m, u in mem_result.all()
        ]
        out.append({
            "id": crew.id,
            "date": crew.date.isoformat(),
            "location_code": crew.location_code,
            "work_site_code": crew.work_site_code,
            "members": members,
            "saved_at": crew.saved_at.isoformat() if crew.saved_at else None,
        })
    return out
