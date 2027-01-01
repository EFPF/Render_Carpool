"""
Core carpool logic:
- G-factor calculation
- Crew formation algorithm
- Driver suggestion
"""
from typing import List, Dict, Optional
from datetime import date
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from models import User, Availability, Location, DrivingRecord
from schemas import CrewGroupOut, CrewMemberOut


# Weight per crew size: driving 2 people is less effort than 5
CREW_SIZE_WEIGHTS = {1: 0.2, 2: 0.4, 3: 0.6, 4: 0.8, 5: 1.0}


async def get_g_factor(
    user_id: int,
    db: AsyncSession,
    work_site_code: Optional[str] = None,
) -> tuple[float, int, int, float]:
    """
    Returns (g_factor_pct, times_driven, times_available, weighted_drives).

    Formula:
        weighted_drives = SUM(weight_i) for each drive i
        times_available = count of availability records
        g_factor = weighted_drives / times_available * 100
                   (0 if never available)

    The weight per drive is proportional to crew size:
        5 pax → 1.0x   4 pax → 0.8x   3 pax → 0.6x
        2 pax → 0.4x   1 pax → 0.2x
    This makes the score fair: driving a full car counts more.
    """
    # Count availabilities
    avail_query = select(func.count()).where(Availability.user_id == user_id)
    if work_site_code:
        avail_query = avail_query.where(Availability.work_site_code == work_site_code)
    avail_result = await db.execute(avail_query)
    times_available = avail_result.scalar() or 0

    # Sum weighted drives
    drive_query = select(DrivingRecord).where(DrivingRecord.user_id == user_id)
    if work_site_code:
        drive_query = drive_query.where(DrivingRecord.work_site_code == work_site_code)
    drive_result = await db.execute(drive_query)
    records = drive_result.scalars().all()
    times_driven = len(records)
    weighted_drives = sum(r.weight for r in records)

    if times_available == 0:
        g_factor = 0.0
    else:
        g_factor = round(weighted_drives / times_available * 100, 1)

    return g_factor, times_driven, times_available, weighted_drives


async def compute_crews(
    target_date: date,
    work_site_code: str,
    db: AsyncSession,
    max_passengers: int = 5,
    preferred_work_site: Optional[str] = None,
) -> List[CrewGroupOut]:
    """
    Groups users by pickup location for the given date and work site.
    Splits groups > max_passengers into multiple crews.
    Suggests the driver with lowest G-factor who has a car.
    """
    # Load availabilities for this date + site, joining user and location
    conditions = [
        Availability.date == target_date,
        Availability.work_site_code == work_site_code,
        User.is_active == True,
        User.is_admin == False,
    ]
    if preferred_work_site:
        conditions.append(User.default_work_site == preferred_work_site)

    result = await db.execute(
        select(Availability, User, Location)
        .join(User, Availability.user_id == User.id)
        .join(Location, Availability.location_id == Location.id)
        .where(*conditions)
        .order_by(Location.code, User.name)
    )
    rows = result.all()

    # Group by location
    by_location: Dict[str, list] = {}
    for avail, user, location in rows:
        key = location.code
        if key not in by_location:
            by_location[key] = {"location": location, "members": []}
        by_location[key]["members"].append((avail, user))

    crews: List[CrewGroupOut] = []
    for loc_code, group in by_location.items():
        location = group["location"]
        members = group["members"]

        # Split into chunks of max_passengers
        chunks = [members[i:i + max_passengers] for i in range(0, len(members), max_passengers)]

        for idx, chunk in enumerate(chunks):
            member_outs: List[CrewMemberOut] = []
            eligible_drivers: List[tuple] = []  # (g_factor, user_id)

            for avail, user in chunk:
                g, driven, available, weighted = await get_g_factor(
                    user.id,
                    db,
                    work_site_code,
                )
                member_outs.append(CrewMemberOut(
                    user_id=user.id,
                    name=user.name,
                    has_car=user.has_car,
                    max_passengers=user.max_passengers,
                    is_driver_volunteer=avail.is_driver_volunteer,
                    g_factor=g,
                    is_suggested_driver=False,
                    late_departure=avail.late_departure,
                ))
                if user.has_car and user.max_passengers >= len(chunk):
                    eligible_drivers.append((g, user.id, avail.is_driver_volunteer))

            # Pick suggested driver:
            # 1. Prefer explicit volunteers with a car (lowest G among them)
            # 2. Fallback: lowest G among all with a car
            suggested_driver_id: Optional[int] = None
            volunteers = [(g, uid) for g, uid, vol in eligible_drivers if vol]
            if volunteers:
                volunteers.sort()
                suggested_driver_id = volunteers[0][1]
            elif eligible_drivers:
                eligible_drivers.sort()
                suggested_driver_id = eligible_drivers[0][1]

            # Mark the suggested driver
            for m in member_outs:
                m.is_suggested_driver = (m.user_id == suggested_driver_id)

            crews.append(CrewGroupOut(
                date=target_date,
                location_code=loc_code,
                location_name=location.name,
                location_color=location.color_class,
                work_site_code=work_site_code,
                members=member_outs,
                suggested_driver_id=suggested_driver_id,
                crew_index=idx,
            ))

    return crews
