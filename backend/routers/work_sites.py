from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_admin_user, get_current_user
from database import get_db
from models import User, WorkSite
from schemas import WorkSiteCreate, WorkSiteOut, WorkSiteUpdate

router = APIRouter()


@router.get("", response_model=list[WorkSiteOut])
async def list_work_sites(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(WorkSite).order_by(WorkSite.name))
    return result.scalars().all()


@router.post("", response_model=WorkSiteOut, status_code=status.HTTP_201_CREATED)
async def create_work_site(
    data: WorkSiteCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    work_site = WorkSite(code=data.code, name=data.name)
    db.add(work_site)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Esiste già una sede con il codice {data.code}",
        ) from exc
    await db.refresh(work_site)
    return work_site


@router.patch("/{code}", response_model=WorkSiteOut)
async def rename_work_site(
    code: str,
    data: WorkSiteUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    result = await db.execute(select(WorkSite).where(WorkSite.code == code.upper()))
    work_site = result.scalar_one_or_none()
    if work_site is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sede non trovata")
    work_site.name = data.name
    await db.commit()
    await db.refresh(work_site)
    return work_site
