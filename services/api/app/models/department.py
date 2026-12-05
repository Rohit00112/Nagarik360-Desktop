import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, Text, Integer, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import GUID, UTCDateTime


class Department(Base):
    __tablename__ = "departments"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    code = Column(String(32), unique=True, nullable=False)
    name_en = Column(String(255), nullable=False)
    name_ne = Column(String(255), nullable=False)
    description_en = Column(Text, nullable=True)
    description_ne = Column(Text, nullable=True)
    office_id = Column(GUID(), ForeignKey("offices.id", ondelete="SET NULL"), nullable=True)
    parent_department_id = Column(GUID(), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True)
    hierarchy_level = Column(Integer, nullable=False, default=1)
    display_order = Column(Integer, nullable=False, default=0)
    head_officer_id = Column(GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    officers = relationship("User", foreign_keys="User.department_id", back_populates="department")
    office = relationship("Office", foreign_keys=[office_id])
    parent_department = relationship("Department", remote_side=[id], backref="sub_departments")
