import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Text, DateTime, Date, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.core.database import Base

class Request(Base):
    __tablename__ = "requests"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    case_id = Column(String(64), unique=True, nullable=False, index=True)
    visitor_register_id = Column(UUID(as_uuid=True), ForeignKey("visitor_register.id", ondelete="SET NULL"), nullable=True)
    citizen_name = Column(String(255), nullable=False)
    citizen_phone = Column(String(32), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(64), nullable=False, default="general")
    priority = Column(String(32), nullable=False, default="normal")
    status = Column(String(64), nullable=False, default="registered", index=True)
    department_id = Column(UUID(as_uuid=True), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True)
    assigned_officer_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    registration_date_bs = Column(String(32), nullable=False)
    expected_completion_date = Column(Date, nullable=True)
    resolution_details = Column(Text, nullable=True)
    closed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    department = relationship("Department", foreign_keys=[department_id])
    assigned_officer = relationship("User", foreign_keys=[assigned_officer_id])
    status_history = relationship("RequestStatusHistory", back_populates="request", cascade="all, delete-orphan")
    updates = relationship("RequestUpdate", back_populates="request", cascade="all, delete-orphan")

class RequestStatusHistory(Base):
    __tablename__ = "request_status_history"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    request_id = Column(UUID(as_uuid=True), ForeignKey("requests.id", ondelete="CASCADE"), nullable=False)
    old_status = Column(String(64), nullable=True)
    new_status = Column(String(64), nullable=False)
    justification = Column(Text, nullable=False)
    changed_by_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    changed_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    request = relationship("Request", back_populates="status_history")
    changed_by = relationship("User", foreign_keys=[changed_by_id])

class RequestUpdate(Base):
    __tablename__ = "request_updates"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    request_id = Column(UUID(as_uuid=True), ForeignKey("requests.id", ondelete="CASCADE"), nullable=False)
    milestone = Column(String(64), nullable=False)
    description = Column(Text, nullable=False)
    officer_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    department_name = Column(String(255), nullable=True)
    next_action = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    request = relationship("Request", back_populates="updates")
    officer = relationship("User", foreign_keys=[officer_id])
