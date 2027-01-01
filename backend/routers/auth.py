from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import DESTINATION_ONLY_LOCATION_CODES, User, WorkSite
from schemas import LoginRequest, PasswordChangeRequest, Token, UserCreate, UserOut
from auth import (
    create_access_token,
    get_authenticated_user,
    hash_password,
    verify_password,
)

router = APIRouter()


@router.post("/login", response_model=Token)
async def login(data: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()
    if not user or not user.is_active or not verify_password(data.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenziali non valide")
    return Token(access_token=create_access_token(user.id, user.token_version))


@router.post("/register", response_model=UserOut)
async def register(data: UserCreate, db: AsyncSession = Depends(get_db)):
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
    result = await db.execute(select(User).where(User.email == data.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email già registrata")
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
    await db.commit()
    await db.refresh(user)
    return user


@router.get("/me", response_model=UserOut)
async def me(current_user: User = Depends(get_authenticated_user)):
    return current_user


@router.post("/change-password", response_model=Token)
async def change_password(
    data: PasswordChangeRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_authenticated_user),
):
    if not verify_password(data.current_password, current_user.hashed_password):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password attuale non corretta")
    if data.new_password == data.current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La nuova password deve essere diversa da quella attuale",
        )
    current_user.hashed_password = hash_password(data.new_password)
    current_user.must_change_password = False
    current_user.token_version += 1
    await db.commit()
    return Token(access_token=create_access_token(current_user.id, current_user.token_version))
