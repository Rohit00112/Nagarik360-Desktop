from typing import Optional, Dict, Any
from sqlalchemy.orm import Session
from app.models.audit import AuditLog

def log_audit_event(
    db: Session,
    user_id: Optional[str],
    username: str,
    user_role: str,
    action: str,
    entity_type: str,
    entity_id: str,
    details: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    workstation_name: Optional[str] = None
) -> AuditLog:
    """Writes an immutable audit entry."""
    entry = AuditLog(
        user_id=user_id,
        username=username,
        user_role=user_role,
        actor_id=user_id,
        actor_name=username,
        actor_role=user_role,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        details=details or {},
        ip_address=ip_address or "127.0.0.1",
        workstation_name=workstation_name or "Police-Workstation-01",
        user_agent="Nagarik360 Desktop Tauri 2 Client"
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry
