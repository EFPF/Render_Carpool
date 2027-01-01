from sqlalchemy import Column, Integer, String, Boolean, Date, ForeignKey, Float, DateTime, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


DESTINATION_ONLY_LOCATION_CODES = frozenset({"ARC"})


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    hashed_password = Column(String, nullable=False)
    has_car = Column(Boolean, default=True)
    max_passengers = Column(Integer, default=5)  # 4 or 5
    home_location = Column(String, nullable=True)  # VB, TR, IS, ARC, TRI
    default_work_site = Column(String(10), nullable=True)
    is_active = Column(Boolean, default=True)
    is_admin = Column(Boolean, default=False, nullable=False)
    must_change_password = Column(Boolean, default=False, nullable=False)
    token_version = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, server_default=func.now())

    availabilities = relationship("Availability", back_populates="user", cascade="all, delete-orphan")
    crew_memberships = relationship("CrewMembership", back_populates="user")


class AdminAuditLog(Base):
    __tablename__ = "admin_audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    actor_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    target_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    action = Column(String(40), nullable=False)
    changes = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime, server_default=func.now(), nullable=False)


class Location(Base):
    __tablename__ = "locations"

    id = Column(Integer, primary_key=True)
    code = Column(String(10), unique=True, nullable=False)  # VB, TR, IS, ARC, TRI
    name = Column(String, nullable=False)
    color_class = Column(String, nullable=False)  # CSS class name
    hex_color = Column(String, nullable=False)

    availabilities = relationship("Availability", back_populates="location")


class WorkSite(Base):
    __tablename__ = "work_sites"

    id = Column(Integer, primary_key=True)
    code = Column(String(10), unique=True, nullable=False)  # ARC, TRI
    name = Column(String, nullable=False)


class Availability(Base):
    __tablename__ = "availabilities"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    location_id = Column(Integer, ForeignKey("locations.id"), nullable=False)
    work_site_code = Column(String(10), nullable=False)  # ARC or TRI
    date = Column(Date, nullable=False)
    is_driver_volunteer = Column(Boolean, default=False)
    late_departure = Column(String(5), nullable=True)  # HH:MM or null
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    user = relationship("User", back_populates="availabilities")
    location = relationship("Location", back_populates="availabilities")


class Crew(Base):
    __tablename__ = "crews"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, nullable=False)
    location_code = Column(String(10), nullable=False)
    work_site_code = Column(String(10), nullable=False)
    driver_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    max_size = Column(Integer, default=5)
    notes = Column(Text, nullable=True)
    saved_at = Column(DateTime, server_default=func.now())

    memberships = relationship("CrewMembership", back_populates="crew", cascade="all, delete-orphan")


class CrewMembership(Base):
    __tablename__ = "crew_memberships"

    id = Column(Integer, primary_key=True)
    crew_id = Column(Integer, ForeignKey("crews.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    is_driver = Column(Boolean, default=False)

    crew = relationship("Crew", back_populates="memberships")
    user = relationship("User", back_populates="crew_memberships")


class DrivingRecord(Base):
    __tablename__ = "driving_records"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date = Column(Date, nullable=False)
    crew_size = Column(Integer, nullable=False)
    location_code = Column(String(10), nullable=False)
    work_site_code = Column(String(10), nullable=False)
    weight = Column(Float, default=1.0)  # crew-size weight factor
    recorded_at = Column(DateTime, server_default=func.now())
