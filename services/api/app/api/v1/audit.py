from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.permissions import get_accessible_office_ids, has_permission
from app.core.security import escape_like
from app.models.audit import AuditLog
from app.models.user import User
from app.api.v1.deps import get_current_user
from app.services.audit_service import verify_audit_chain

router = APIRouter()


@router.get("/")
def get_audit_logs(
    action: Optional[str] = Query(None, max_length=64),
    entity_type: Optional[str] = Query(None, max_length=64),
    username: Optional[str] = Query(None, max_length=128),
    date_from: Optional[str] = Query(None, max_length=32),
    date_to: Optional[str] = Query(None, max_length=32),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve immutable audit trail with office-hierarchy scoping, filtering, and pagination."""
    if current_user.role != "super_admin" and not has_permission(current_user, "can_view_audit"):
        raise HTTPException(status_code=403, detail="तपाईंलाई अडिट अभिलेख हेर्ने अनुमति छैन।")

    query = db.query(AuditLog)
    if current_user.role != "super_admin":
        accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
        if accessible_offices is not None:
            scoped_user_ids = [
                u_id[0]
                for u_id in db.query(User.id).filter(User.office_id.in_(accessible_offices)).all()
            ]
            query = query.filter(AuditLog.user_id.in_(scoped_user_ids))

    if action:
        query = query.filter(AuditLog.action == action)
    if entity_type:
        query = query.filter(AuditLog.entity_type == entity_type)
    if username:
        query = query.filter(AuditLog.username.ilike(f"%{escape_like(username)}%", escape="\\"))

    total = query.count()
    logs = query.order_by(AuditLog.created_at.desc()).offset(offset).limit(limit).all()

    results = []
    for log in logs:
        results.append(
            {
                "id": str(log.id),
                "user_id": str(log.user_id) if log.user_id else None,
                "username": log.username,
                "user_role": log.user_role,
                "action": log.action,
                "entity_type": log.entity_type,
                "entity_id": log.entity_id,
                "details": log.details,
                "ip_address": log.ip_address or "127.0.0.1",
                "workstation_name": log.workstation_name or "Police-Workstation-01",
                "entry_hash": log.entry_hash,
                "chain_seq": log.chain_seq,
                "created_at": log.created_at.isoformat() if log.created_at else None,
            }
        )

    return {
        "logs": results,
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.get("/verify-chain")
def check_audit_chain_integrity(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "super_admin" and not has_permission(current_user, "can_view_audit"):
        raise HTTPException(status_code=403, detail="तपाईंलाई अडिट प्रमाणीकरण गर्ने अनुमति छैन।")
    return verify_audit_chain(db)
