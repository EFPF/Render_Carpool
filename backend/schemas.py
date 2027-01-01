from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Any, Optional, List
from datetime import date, datetime


# ── Auth ──────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class TokenData(BaseModel):
    user_id: Optional[int] = None


# ── User ──────────────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    email: EmailStr
    name: str
    password: str = Field(min_length=8, max_length=128)
    has_car: bool = True
    max_passengers: int = 5
    home_location: Optional[str] = None
    default_work_site: Optional[str] = None

class UserUpdate(BaseModel):
    name: Optional[str] = None
    has_car: Optional[bool] = None
    max_passengers: Optional[int] = None
    home_location: Optional[str] = None
    default_work_site: Optional[str] = None

class AdminCarpoolUpdate(BaseModel):
    has_car: bool
    max_passengers: int = Field(ge=4, le=5)
    home_location: Optional[str]
    default_work_site: Optional[str]

class UserPublicOut(BaseModel):
    id: int
    email: str
    name: str
    has_car: bool
    max_passengers: int
    home_location: Optional[str]
    default_work_site: Optional[str] = None
    is_active: bool
    is_admin: bool = False

    model_config = {"from_attributes": True}

class UserOut(UserPublicOut):
    must_change_password: bool = False

class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)

class PasswordResetOut(BaseModel):
    temporary_password: str

class AdminAuditOut(BaseModel):
    id: int
    actor_name: str
    action: str
    changes: dict[str, dict[str, Any]]
    created_at: datetime


# ── Location ──────────────────────────────────────────────────────────────────

class LocationOut(BaseModel):
    id: int
    code: str
    name: str
    color_class: str
    hex_color: str

    model_config = {"from_attributes": True}

class LocationCreate(BaseModel):
    code: str = Field(min_length=2, max_length=10, pattern=r"^[A-Z0-9]+$")
    name: str = Field(min_length=1, max_length=80)

    @field_validator("code", mode="before")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return value.strip().upper()

    @field_validator("name", mode="before")
    @classmethod
    def trim_name(cls, value: str) -> str:
        return value.strip()

class LocationUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=80)

    @field_validator("name", mode="before")
    @classmethod
    def trim_name(cls, value: str) -> str:
        return value.strip()

class WorkSiteOut(BaseModel):
    code: str
    name: str

    model_config = {"from_attributes": True}

class WorkSiteCreate(BaseModel):
    code: str = Field(min_length=2, max_length=10, pattern=r"^[A-Z0-9]+$")
    name: str = Field(min_length=1, max_length=80)

    @field_validator("code", mode="before")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return value.strip().upper()

    @field_validator("name", mode="before")
    @classmethod
    def trim_name(cls, value: str) -> str:
        return value.strip()

class WorkSiteUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=80)

    @field_validator("name", mode="before")
    @classmethod
    def trim_name(cls, value: str) -> str:
        return value.strip()


# ── Availability ──────────────────────────────────────────────────────────────

class AvailabilityCreate(BaseModel):
    user_id: Optional[int] = None
    location_code: str
    work_site_code: str
    date: date
    is_driver_volunteer: bool = False
    late_departure: Optional[str] = None  # "HH:MM"

class AvailabilityUpdate(BaseModel):
    location_code: Optional[str] = None
    is_driver_volunteer: Optional[bool] = None
    late_departure: Optional[str] = None

class AvailabilityOut(BaseModel):
    id: int
    user_id: int
    user_name: str
    location_code: str
    location_name: str
    location_color: str
    work_site_code: str
    date: date
    is_driver_volunteer: bool
    late_departure: Optional[str]

    model_config = {"from_attributes": True}


# ── Crews ─────────────────────────────────────────────────────────────────────

class CrewMemberOut(BaseModel):
    user_id: int
    name: str
    has_car: bool
    max_passengers: int
    is_driver_volunteer: bool
    g_factor: float
    is_suggested_driver: bool
    late_departure: Optional[str]

class CrewGroupOut(BaseModel):
    date: date
    location_code: str
    location_name: str
    location_color: str
    work_site_code: str
    members: List[CrewMemberOut]
    suggested_driver_id: Optional[int]
    crew_index: int  # when location > max_pax, multiple crews form

class SaveCrewRequest(BaseModel):
    date: date
    location_code: str
    work_site_code: str
    driver_user_id: int
    member_user_ids: List[int]
    max_size: int = Field(default=5, ge=4, le=5)
    notes: Optional[str] = None

class SavedCrewOut(BaseModel):
    id: int
    date: date
    location_code: str
    work_site_code: str
    driver_user_id: Optional[int]
    saved_at: datetime
    members: List[UserOut]

    model_config = {"from_attributes": True}


# ── Stats ─────────────────────────────────────────────────────────────────────

class UserStats(BaseModel):
    user_id: int
    name: str
    has_car: bool
    times_driven: int
    times_available: int
    g_factor: float          # 0–100 percentage
    weighted_drives: float   # sum of weight factors

class WeekRange(BaseModel):
    start: date
    end: date
    label: str
