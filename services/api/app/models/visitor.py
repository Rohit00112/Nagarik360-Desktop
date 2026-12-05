import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Text, Date, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import GUID, JSONType, UTCDateTime


class VisitorRegister(Base):
    __tablename__ = "visitor_register"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    sn = Column(Integer, nullable=False, index=True)
    fiscal_year_bs = Column(String(16), nullable=True, index=True)
    registration_code = Column(String(64), nullable=True, index=True)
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

    # Extended governance, workflow, outcome, and repeat-visit fields
    office_id = Column(GUID(), ForeignKey("offices.id", ondelete="SET NULL"), nullable=True, index=True)
    department_id = Column(GUID(), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True)
    created_by_id = Column(GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    registered_date_ad = Column(Date, nullable=True, index=True)

    # Outcomes: completed | ineligible_closed | legitimate_pending | in_progress
    outcome_category = Column(String(64), nullable=False, default="completed")
    ineligible_reason = Column(Text, nullable=True)
    gate_action = Column(String(64), nullable=False, default="none")  # none | immediate_return | scheduled_followup
    workflow_type = Column(String(64), nullable=False, default="general_service")  # general_service | jaheri_darta | muchulka_field | investigation | recommendation
    expected_days = Column(Integer, nullable=True)
    expected_completion_date_ad = Column(Date, nullable=True)
    actual_completion_date_ad = Column(Date, nullable=True)
    completed_at = Column(UTCDateTime(), nullable=True)
    delay_days = Column(Integer, nullable=False, default=0)

    # Repeat visitor & follow-up chain tracking
    parent_visit_id = Column(GUID(), ForeignKey("visitor_register.id", ondelete="SET NULL"), nullable=True)
    root_visit_id = Column(GUID(), ForeignKey("visitor_register.id", ondelete="SET NULL"), nullable=True, index=True)
    visit_sequence = Column(Integer, nullable=False, default=1)
    is_repeat_visit = Column(Boolean, nullable=False, default=False)

    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    office = relationship("Office", foreign_keys=[office_id])
    department = relationship("Department", foreign_keys=[department_id])
    created_by = relationship("User", foreign_keys=[created_by_id])


class VisitorFollowUpLog(Base):
    __tablename__ = "visitor_followup_logs"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    visitor_register_id = Column(GUID(), ForeignKey("visitor_register.id", ondelete="CASCADE"), nullable=False, index=True)
    stage_name = Column(String(128), nullable=False)  # e.g., जाहेरी दर्ता, स्थलगत मुचुल्का, गेटबाट तत्काल फिर्ता, समाधान
    notes = Column(Text, nullable=False)
    outcome_status = Column(String(64), nullable=False)
    next_follow_up_date_bs = Column(String(32), nullable=True)
    delay_days_snapshot = Column(Integer, nullable=False, default=0)
    logged_by_id = Column(GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    logged_by_name = Column(String(255), nullable=True)
    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc))


class CorrectionRequest(Base):
    __tablename__ = "correction_requests"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    visitor_register_id = Column(GUID(), ForeignKey("visitor_register.id", ondelete="CASCADE"), nullable=False, index=True)
    office_id = Column(GUID(), ForeignKey("offices.id", ondelete="SET NULL"), nullable=True)
    requested_by_id = Column(GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    requested_by_name = Column(String(255), nullable=False)
    requested_by_role = Column(String(64), nullable=False)
    old_values = Column(JSONType(), nullable=False, default=dict)
    proposed_changes = Column(JSONType(), nullable=False, default=dict)
    reason = Column(Text, nullable=False)
    status = Column(String(32), nullable=False, default="pending", index=True)  # pending | approved | rejected | applied

    approved_by_id = Column(GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    approved_by_name = Column(String(255), nullable=True)
    approved_by_designation = Column(String(255), nullable=True)
    approval_remarks = Column(Text, nullable=True)
    approved_at = Column(UTCDateTime(), nullable=True)

    applied_by_id = Column(GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    applied_by_name = Column(String(255), nullable=True)
    applied_at = Column(UTCDateTime(), nullable=True)

    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
