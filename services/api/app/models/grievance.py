import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import GUID, UTCDateTime


class Grievance(Base):
    __tablename__ = "grievances"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    grievance_code = Column(String(64), unique=True, nullable=False, index=True)
    visitor_register_id = Column(GUID(), ForeignKey("visitor_register.id", ondelete="SET NULL"), nullable=True, index=True)
    office_id = Column(GUID(), ForeignKey("offices.id", ondelete="SET NULL"), nullable=True, index=True)
    department_id = Column(GUID(), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True)
    concerned_department = Column(String(255), nullable=True)

    citizen_name = Column(String(255), nullable=False)
    citizen_phone = Column(String(32), nullable=False)
    submission_mode = Column(String(32), nullable=False, default="verbal")  # written | verbal
    gist_category = Column(String(128), nullable=False)  # काम ढिलो भयो | गर्नुपर्ने काम गरेन | अनावश्यक दुःख दियो | घुस माग्यो | अन्य
    gist_summary = Column(String(500), nullable=False)
    full_narrative = Column(Text, nullable=True)

    status = Column(String(64), nullable=False, default="open", index=True)  # open | under_review | resolved | justified_closed
    office_justification = Column(Text, nullable=True)
    resolution_notes = Column(Text, nullable=True)

    recorded_by_id = Column(GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    recorded_by_name = Column(String(255), nullable=True)
    reviewed_by_id = Column(GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewed_by_name = Column(String(255), nullable=True)
    reviewed_at = Column(UTCDateTime(), nullable=True)

    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    visitor = relationship("VisitorRegister", foreign_keys=[visitor_register_id])
    office = relationship("Office", foreign_keys=[office_id])
    department = relationship("Department", foreign_keys=[department_id])


class Attachment(Base):
    __tablename__ = "attachments"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    entity_type = Column(String(64), nullable=False, index=True)  # visitor_register | grievance | request | followup
    entity_id = Column(String(128), nullable=False, index=True)
    visitor_register_id = Column(GUID(), ForeignKey("visitor_register.id", ondelete="CASCADE"), nullable=True)
    grievance_id = Column(GUID(), ForeignKey("grievances.id", ondelete="CASCADE"), nullable=True)
    request_id = Column(GUID(), ForeignKey("requests.id", ondelete="CASCADE"), nullable=True)

    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), nullable=False)
    content_type = Column(String(128), nullable=False)
    file_size = Column(Integer, nullable=False)
    document_category = Column(String(64), nullable=False, default="other")  # written_complaint | muchulka | application | evidence | identity | other
    notes = Column(Text, nullable=True)

    uploaded_by_id = Column(GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    uploaded_by_name = Column(String(255), nullable=True)
    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc))
