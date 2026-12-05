import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String
from app.core.database import Base
from app.core.db_types import GUID, JSONType, UTCDateTime

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    user_id = Column(GUID(), nullable=True)
    username = Column(String(128), nullable=True)
    user_role = Column(String(64), nullable=True)
    actor_id = Column(GUID(), nullable=True)
    actor_name = Column(String(255), nullable=True, default="Police Operator")
    actor_role = Column(String(64), nullable=True, default="super_admin")
    action = Column(String(64), nullable=False)
    entity_type = Column(String(64), nullable=False)
    entity_id = Column(String(128), nullable=False)
    details = Column(JSONType(), nullable=True)
    ip_address = Column(String(64), nullable=True)
    workstation_name = Column(String(128), nullable=True)
    user_agent = Column(String, nullable=True)
    prev_hash = Column(String(64), nullable=True)
    entry_hash = Column(String(64), nullable=True, index=True)
    chain_seq = Column(Integer, nullable=True, index=True)
    hmac_sig = Column(String(64), nullable=True)
    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc), index=True)
