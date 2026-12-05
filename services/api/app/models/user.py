import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, Integer, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import GUID, JSONType, UTCDateTime


class User(Base):
    __tablename__ = "users"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    badge_number = Column(String(64), unique=True, nullable=True)
    username = Column(String(128), unique=True, nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name_en = Column(String(255), nullable=False)
    full_name_ne = Column(String(255), nullable=False)
    rank_designation = Column(String(128), nullable=False, default="Police Officer")
    phone_number = Column(String(32), nullable=False)
    role = Column(String(64), nullable=False, default="department_officer")
    department_id = Column(GUID(), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True)
    office_id = Column(GUID(), ForeignKey("offices.id", ondelete="SET NULL"), nullable=True)
    permissions = Column(JSONType(), nullable=True, default=dict)
    is_active = Column(Boolean, default=True)
    must_change_password = Column(Boolean, nullable=False, default=False)
    token_version = Column(Integer, nullable=False, default=1)
    failed_login_attempts = Column(Integer, nullable=False, default=0)
    locked_until = Column(UTCDateTime(), nullable=True)
    last_login_at = Column(UTCDateTime(), nullable=True)
    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    department = relationship("Department", foreign_keys=[department_id], back_populates="officers")
    office = relationship("Office", foreign_keys=[office_id])
