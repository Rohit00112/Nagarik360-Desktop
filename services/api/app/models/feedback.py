import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import GUID, JSONType, UTCDateTime


class CitizenFeedback(Base):
    __tablename__ = "citizen_feedback"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    feedback_code = Column(String(64), unique=True, nullable=False, index=True)
    visitor_register_id = Column(GUID(), ForeignKey("visitor_register.id", ondelete="SET NULL"), nullable=True, index=True)
    office_id = Column(GUID(), ForeignKey("offices.id", ondelete="SET NULL"), nullable=True, index=True)
    department_id = Column(GUID(), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True)
    concerned_department = Column(String(255), nullable=True)

    citizen_name = Column(String(255), nullable=False)
    citizen_phone = Column(String(32), nullable=True)
    rating = Column(Integer, nullable=False, default=4)  # 1..5
    satisfaction_level = Column(String(32), nullable=False, default="satisfied")  # satisfied | neutral | dissatisfied
    service_speed = Column(String(32), nullable=False, default="normal")  # fast | normal | slow
    staff_behavior = Column(String(32), nullable=False, default="polite")  # polite | neutral | rude
    feedback_category = Column(String(128), nullable=False, default="सेवा गुणस्तर")
    comments = Column(Text, nullable=False)

    ai_sentiment = Column(String(32), nullable=False, default="positive")  # positive | neutral | negative
    ai_topics = Column(JSONType(), nullable=False, default=list)
    validity_status = Column(String(32), nullable=False, default="pending_review", index=True)  # valid | invalid | pending_review
    validity_reason = Column(Text, nullable=True)
    validated_by_id = Column(GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    validated_by_name = Column(String(255), nullable=True)
    validated_at = Column(UTCDateTime(), nullable=True)
    work_status = Column(String(32), nullable=False, default="not_started")  # not_started | in_progress | completed
    work_progress_pct = Column(Integer, nullable=False, default=0)  # 0..100
    action_taken = Column(Text, nullable=True)

    recorded_by_id = Column(GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    recorded_by_name = Column(String(255), nullable=True)

    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    visitor = relationship("VisitorRegister", foreign_keys=[visitor_register_id])
    office = relationship("Office", foreign_keys=[office_id])
    department = relationship("Department", foreign_keys=[department_id])
