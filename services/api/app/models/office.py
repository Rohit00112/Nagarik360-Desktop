import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, Integer, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import GUID, UTCDateTime


class Office(Base):
    __tablename__ = "offices"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    code = Column(String(64), unique=True, nullable=False)
    name_en = Column(String(255), nullable=False)
    name_ne = Column(String(255), nullable=False)
    office_type = Column(String(64), nullable=False, default="district")
    hierarchy_level = Column(Integer, nullable=False, default=2)
    parent_office_id = Column(GUID(), ForeignKey("offices.id", ondelete="SET NULL"), nullable=True)
    district_name = Column(String(128), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    parent_office = relationship("Office", remote_side=[id], backref="child_offices")
