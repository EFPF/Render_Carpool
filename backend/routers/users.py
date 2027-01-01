from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from database import get_db
from models import DESTINATION_ONLY_LOCATION_CODES, User, WorkSite
from schemas import UserCreate, UserOut, UserUpdate
from auth import get_admin_user, get_current_user, hash_password

router = APIRouter()


@router.get("", response_model=list[UserOut])
@router.get("/", response_model=list[UserOut], include_in_schema=False)
async def list_users(
    work_site: str = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    effective_work_site = (
        current_user.default_work_site
        if not current_user.is_admin and current_user.default_work_site
        else work_site
    )
    query = select(User).where(User.is_active == True, User.is_admin == False)
    if not current_user.is_admin and effective_work_site:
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
    _: User = Depends(get_admin_user),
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
    )
    db.add(user)
    try:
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
    user.is_active = False
    await db.commit()
    await db.refresh(user)
    return user


@router.get("/{user_id}", response_model=UserOut)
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
