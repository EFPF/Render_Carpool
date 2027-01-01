"""
Seeds the database with demo data on first run.
"""
from datetime import date, timedelta
from sqlalchemy import select

from database import AsyncSessionLocal
from models import User, Location, WorkSite, Availability, DrivingRecord
from auth import hash_password


LOCATIONS = [
    {"code": "VB", "name": "Voltabarozzo", "color_class": "luogo-VB", "hex_color": "#ede9fe"},
    {"code": "TR", "name": "Trambacche",   "color_class": "luogo-TR", "hex_color": "#fff7ed"},
    {"code": "IS", "name": "Iperscuola",   "color_class": "luogo-IS", "hex_color": "#eff6ff"},
    {"code": "TRI","name": "Trissino",     "color_class": "luogo-TRI","hex_color": "#fdf4ff"},
]

WORK_SITES = [
    {"code": "ARC", "name": "Arcugnano"},
    {"code": "TRI", "name": "Trissino"},
]

DEMO_USERS = [
    {"email": "anna@example.com",   "name": "Anna B.",    "password": "demo1234", "has_car": True,  "max_passengers": 5, "home_location": "VB", "default_work_site": "ARC"},
    {"email": "marco@example.com",  "name": "Marco R.",   "password": "demo1234", "has_car": True,  "max_passengers": 5, "home_location": "VB", "default_work_site": "ARC"},
    {"email": "elena@example.com",  "name": "Elena F.",   "password": "demo1234", "has_car": False, "max_passengers": 5, "home_location": "TR", "default_work_site": "TRI"},
    {"email": "luca@example.com",   "name": "Luca M.",    "password": "demo1234", "has_car": True,  "max_passengers": 4, "home_location": "TR", "default_work_site": "TRI"},
    {"email": "sara@example.com",   "name": "Sara G.",    "password": "demo1234", "has_car": True,  "max_passengers": 5, "home_location": "IS", "default_work_site": "ARC"},
    {"email": "paolo@example.com",  "name": "Paolo C.",   "password": "demo1234", "has_car": True,  "max_passengers": 5, "home_location": "IS", "default_work_site": "ARC"},
    {"email": "giulia@example.com", "name": "Giulia T.",  "password": "demo1234", "has_car": False, "max_passengers": 5, "home_location": "VB", "default_work_site": "ARC"},
    # admin / test account: supervises the system but never participates
    {"email": "admin@carpool.it",   "name": "Admin",      "password": "admin1234","has_car": False, "max_passengers": 5, "home_location": None, "is_admin": True},
]


def _monday_of_week(offset_weeks: int = 0) -> date:
    today = date.today()
    monday = today - timedelta(days=today.weekday())
    return monday + timedelta(weeks=offset_weeks)


async def seed_db():
    async with AsyncSessionLocal() as db:
        admin_result = await db.execute(select(User).where(User.email == "admin@carpool.it"))
        admin = admin_result.scalar_one_or_none()
        if admin and not admin.is_admin:
            admin.is_admin = True
            admin.has_car = False
            admin.home_location = None
            await db.commit()

        for u in DEMO_USERS:
            if u.get("is_admin"):
                continue
            demo_user_result = await db.execute(select(User).where(User.email == u["email"]))
            demo_user = demo_user_result.scalar_one_or_none()
            if demo_user and not demo_user.default_work_site:
                demo_user.default_work_site = u.get("default_work_site")
        await db.commit()

        site_result = await db.execute(select(WorkSite.code))
        existing_site_codes = set(site_result.scalars().all())
        for work_site in WORK_SITES:
            if work_site["code"] not in existing_site_codes:
                db.add(WorkSite(**work_site))

        # Skip if already seeded
        result = await db.execute(select(Location))
        if result.scalars().first():
            await db.commit()
            return

        # Locations
        loc_map = {}
        for l in LOCATIONS:
            loc = Location(**l)
            db.add(loc)
            await db.flush()
            loc_map[l["code"]] = loc

        # Users
        user_map = {}
        for u in DEMO_USERS:
            user = User(
                email=u["email"],
                name=u["name"],
                hashed_password=hash_password(u["password"]),
                has_car=u["has_car"],
                max_passengers=u["max_passengers"],
                home_location=u["home_location"],
                is_admin=u.get("is_admin", False),
                default_work_site=u.get("default_work_site"),
            )
            db.add(user)
            await db.flush()
            user_map[u["email"]] = user

        # Seed 3 weeks of availability (Mon–Fri, site=ARC)
        # Pattern: each user is available Mon–Fri at their home location
        avail_data = [
            # (email, day_offset_from_monday, location_code, is_driver_volunteer)
            ("anna@example.com",   0, "VB",  True),
            ("marco@example.com",  0, "VB",  False),
            ("elena@example.com",  0, "TR",  False),
            ("luca@example.com",   0, "TR",  True),
            ("sara@example.com",   0, "IS",  False),
            ("paolo@example.com",  0, "IS",  True),
            ("anna@example.com",   1, "VB",  False),
            ("marco@example.com",  1, "VB",  True),
            ("luca@example.com",   1, "TR",  False),
            ("sara@example.com",   1, "IS",  True),
            ("giulia@example.com", 1, "VB",  False),
            ("anna@example.com",   2, "VB",  True),
            ("elena@example.com",  2, "TR",  False),
            ("luca@example.com",   2, "TR",  False),
            ("sara@example.com",   2, "IS",  False),
            ("giulia@example.com", 2, "VB",  False),
            ("marco@example.com",  3, "VB",  False),
            ("elena@example.com",  3, "TR",  False),
            ("luca@example.com",   3, "TR",  True),
            ("paolo@example.com",  3, "IS",  False),
            ("giulia@example.com", 3, "VB",  False),
            ("anna@example.com",   4, "VB",  False),
            ("marco@example.com",  4, "VB",  True),
            ("sara@example.com",   4, "IS",  False),
            ("paolo@example.com",  4, "IS",  False),
        ]

        for week_offset in range(3):
            monday = _monday_of_week(week_offset)
            for email, day_offset, loc_code, is_driver in avail_data:
                user = user_map.get(email)
                location = loc_map.get(loc_code)
                if not user or not location:
                    continue
                avail = Availability(
                    user_id=user.id,
                    location_id=location.id,
                    work_site_code="ARC",
                    date=monday + timedelta(days=day_offset),
                    is_driver_volunteer=is_driver,
                    late_departure=None,
                )
                db.add(avail)

        # Seed some past driving records to make G-factor interesting
        driving_history = [
            ("anna@example.com",  5,  "VB", "ARC"),
            ("anna@example.com",  3,  "VB", "ARC"),
            ("marco@example.com", 3,  "VB", "ARC"),
            ("luca@example.com",  7,  "TR", "ARC"),
            ("luca@example.com",  5,  "TR", "ARC"),
            ("sara@example.com",  4,  "IS", "ARC"),
            ("paolo@example.com", 6,  "IS", "ARC"),
            ("paolo@example.com", 4,  "IS", "ARC"),
        ]
        base_date = _monday_of_week(-8)
        for i, (email, crew_size, loc, site) in enumerate(driving_history):
            user = user_map.get(email)
            if not user:
                continue
            from carpool_logic import CREW_SIZE_WEIGHTS
            weight = CREW_SIZE_WEIGHTS.get(crew_size, 1.0)
            db.add(DrivingRecord(
                user_id=user.id,
                date=base_date + timedelta(days=i * 3),
                crew_size=crew_size,
                location_code=loc,
                work_site_code=site,
                weight=weight,
            ))

        await db.commit()
        print("✅ Database seeded with demo data")
