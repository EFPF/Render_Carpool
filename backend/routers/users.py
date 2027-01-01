import json
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from database import get_db
from models import AdminAuditLog, DESTINATION_ONLY_LOCATION_CODES, Location, User, WorkSite
from schemas import (
    AdminAuditOut,
    AdminCarpoolUpdate,
    PasswordResetOut,
    UserCreate,
    UserOut,
    UserPublicOut,
    UserUpdate,
)
from auth import get_admin_user, get_current_user, hash_password

router = APIRouter()


def add_audit_entry(
    db: AsyncSession,
    actor: User,
    target: User,
    action: str,
    changes: dict,
) -> None:
    db.add(AdminAuditLog(
        actor_id=actor.id,
        target_user_id=target.id,
        action=action,
        changes=json.dumps(changes, ensure_ascii=True),
    ))


@router.get("", response_model=list[UserPublicOut])
@router.get("/", response_model=list[UserPublicOut], include_in_schema=False)
async def list_users(
    work_site: str = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    effective_work_site = work_site
    if not current_user.is_admin:
        effective_work_site = current_user.default_work_site or work_site
    query = select(User).where(User.is_active == True, User.is_admin == False)
    if effective_work_site:
        query = query.where(User.default_work_site == effective_work_site)
    result = await db.execute(
        query.order_by(User.name)
    )
    return result.scalars().all()


@router.get("/admin", response_model=list[UserOut])
async def list_users_for_admin(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    result = await db.execute(
        select(User).where(User.is_admin == False).order_by(User.name)
    )
    return result.scalars().all()


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def create_user(
    data: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_admin_user),
):
    if data.home_location and data.home_location.strip().upper() in DESTINATION_ONLY_LOCATION_CODES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ARC è una sede di arrivo e non un luogo di partenza",
        )
    if data.default_work_site:
        site_result = await db.execute(
            select(WorkSite).where(WorkSite.code == data.default_work_site)
        )
        if site_result.scalar_one_or_none() is None:
            raise HTTPException(status_code=400, detail="Sede di lavoro non trovata")
    user = User(
        email=data.email,
        name=data.name,
        hashed_password=hash_password(data.password),
        has_car=data.has_car,
        max_passengers=data.max_passengers,
        home_location=data.home_location,
        default_work_site=data.default_work_site,
        must_change_password=True,
    )
    db.add(user)
    try:
        await db.flush()
        add_audit_entry(
            db,
            current_admin,
            user,
            "user_created",
            {
                "has_car": {"to": user.has_car},
                "max_passengers": {"to": user.max_passengers},
                "home_location": {"to": user.home_location},
                "default_work_site": {"to": user.default_work_site},
            },
        )
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Esiste già un utente con questa email",
        ) from exc
    await db.refresh(user)
    return user


@router.patch("/admin/{user_id}/deactivate", response_model=UserOut)
async def deactivate_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_admin_user),
):
    if user_id == current_admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Non puoi disattivare il tuo account amministratore",
        )
    result = await db.execute(
        select(User).where(User.id == user_id, User.is_admin == False)
    )
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utente non trovato")
    if user.is_active:
        user.is_active = False
        user.token_version += 1
        add_audit_entry(
            db,
            current_admin,
            user,
            "user_deactivated",
            {"is_active": {"from": True, "to": False}},
        )
        await db.commit()
        await db.refresh(user)
    return user


@router.patch("/admin/{user_id}/activate", response_model=UserOut)
async def activate_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_admin_user),
):
    result = await db.execute(
        select(User).where(User.id == user_id, User.is_admin == False)
    )
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utente non trovato")
    if not user.is_active:
        user.is_active = True
        add_audit_entry(
            db,
            current_admin,
            user,
            "user_reactivated",
            {"is_active": {"from": False, "to": True}},
        )
        await db.commit()
        await db.refresh(user)
    return user


@router.patch("/admin/{user_id}", response_model=UserOut)
async def update_user_carpool_settings(
    user_id: int,
    data: AdminCarpoolUpdate,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_admin_user),
):
    result = await db.execute(
        select(User).where(User.id == user_id, User.is_admin == False)
    )
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utente non trovato")

    if data.home_location in DESTINATION_ONLY_LOCATION_CODES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ARC è una sede di arrivo e non un luogo di partenza",
        )
    if data.home_location:
        location_result = await db.execute(
            select(Location).where(Location.code == data.home_location)
        )
        if location_result.scalar_one_or_none() is None:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Luogo di partenza non trovato")
    if data.default_work_site:
        site_result = await db.execute(
            select(WorkSite).where(WorkSite.code == data.default_work_site)
        )
        if site_result.scalar_one_or_none() is None:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Sede di lavoro non trovata")

    changes = {}
    for field in ("has_car", "max_passengers", "home_location", "default_work_site"):
        new_value = getattr(data, field)
        old_value = getattr(user, field)
        if old_value != new_value:
            changes[field] = {"from": old_value, "to": new_value}
            setattr(user, field, new_value)

    if changes:
        add_audit_entry(db, current_admin, user, "carpool_settings_updated", changes)
        await db.commit()
        await db.refresh(user)
    return user


@router.post("/admin/{user_id}/password-reset", response_model=PasswordResetOut)
async def reset_user_password(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_admin_user),
):
    result = await db.execute(
        select(User).where(
            User.id == user_id,
            User.is_admin == False,
            User.is_active == True,
        )
    )
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utente attivo non trovato")

    temporary_password = secrets.token_urlsafe(12)
    was_required = user.must_change_password
    user.hashed_password = hash_password(temporary_password)
    user.must_change_password = True
    user.token_version += 1
    add_audit_entry(
        db,
        current_admin,
        user,
        "password_reset",
        {"must_change_password": {"from": was_required, "to": True}},
    )
    await db.commit()
    return PasswordResetOut(temporary_password=temporary_password)


@router.get("/admin/{user_id}/audit", response_model=list[AdminAuditOut])
async def list_user_audit(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    target_result = await db.execute(
        select(User.id).where(User.id == user_id, User.is_admin == False)
    )
    if target_result.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utente non trovato")

    result = await db.execute(
        select(AdminAuditLog, User.name)
        .join(User, User.id == AdminAuditLog.actor_id)
        .where(AdminAuditLog.target_user_id == user_id)
        .order_by(AdminAuditLog.created_at.desc(), AdminAuditLog.id.desc())
        .limit(100)
    )
    return [
        AdminAuditOut(
            id=entry.id,
            actor_name=actor_name,
            action=entry.action,
            changes=json.loads(entry.changes),
            created_at=entry.created_at,
        )
        for entry, actor_name in result.all()
    ]


@router.get("/{user_id}", response_model=UserPublicOut)
async def get_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Utente non trovato")
    return user


@router.patch("/me", response_model=UserOut)
async def update_me(
    data: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if data.home_location and data.home_location.strip().upper() in DESTINATION_ONLY_LOCATION_CODES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ARC è una sede di arrivo e non un luogo di partenza",
        )
    if data.default_work_site:
        site_result = await db.execute(
            select(WorkSite).where(WorkSite.code == data.default_work_site)
        )
        if site_result.scalar_one_or_none() is None:
            raise HTTPException(status_code=400, detail="Sede di lavoro non trovata")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(current_user, field, value)
    await db.commit()
    await db.refresh(current_user)
    return current_user
