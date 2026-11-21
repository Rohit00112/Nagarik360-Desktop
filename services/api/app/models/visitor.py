import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Text, DateTime
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base

class VisitorRegister(Base):
    __tablename__ = "visitor_register"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    sn = Column(Integer, nullable=False, index=True)
    arrival_date_bs = Column(String(32), nullable=False)
    arrival_time = Column(String(32), nullable=False)
    departure_time = Column(String(32), nullable=True)
    visitor_name = Column(String(255), nullable=False)
    address = Column(String(255), nullable=False)
    mobile_number = Column(String(32), nullable=False, index=True)
    vehicle_used = Column(String(128), nullable=True, default="-")
    work_description = Column(Text, nullable=False)
    concerned_department = Column(String(255), nullable=False)
    concerned_officer = Column(String(255), nullable=True, default="-")
    work_status = Column(String(64), nullable=False, default="काम भएको", index=True)
    delay_reason = Column(Text, nullable=True, default="-")
    follow_up_date_bs = Column(String(32), nullable=True, default="-")
    follow_up_progress = Column(Text, nullable=True, default="-")
    remarks = Column(Text, nullable=True, default="-")
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
