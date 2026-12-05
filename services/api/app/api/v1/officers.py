import uuid
from typing import Optional, Dict
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_password_hash, validate_password_strength
from app.api.v1.auth import clear_login_failures_for_user
from app.core.permissions import (
    PERMISSION_DEFINITIONS,
    ROLE_DEFAULT_PERMISSIONS,
    get_accessible_office_ids,
    get_default_permissions_for_role,
    get_effective_permissions,
)
from app.models.user import User
from app.models.department import Department
from app.models.office import Office
from app.api.v1.deps import get_current_user, require_permissions
from app.services.audit_service import log_audit_event

router = APIRouter()


class OfficerCreate(BaseModel):
    username: str
    email: str
    password: str = Field(..., min_length=8, max_length=128)
    full_name_en: str
    full_name_ne: str
    rank_designation: str
    role: str = "department_officer"
    department_id: Optional[str] = None
    office_id: Optional[str] = None
    badge_number: Optional[str] = None
    phone_number: Optional[str] = None
    must_change_password: bool = True
    permissions: Optional[Dict[str, bool]] = None


class OfficerUpdate(BaseModel):
    full_name_ne: Optional[str] = None
    full_name_en: Optional[str] = None
    rank_designation: Optional[str] = None
    role: Optional[str] = None
    department_id: Optional[str] = None
    office_id: Optional[str] = None
    phone_number: Optional[str] = None
    badge_number: Optional[str] = None
    is_active: Optional[bool] = None
    permissions: Optional[Dict[str, bool]] = None


class ResetOfficerPasswordRequest(BaseModel):
    new_password: str = Field(..., min_length=8, max_length=128)
    must_change_password: bool = True


def _resolve_user(db: Session, id_or_username: str) -> Optional[User]:
    try:
        uid = uuid.UUID(id_or_username)
        found = db.query(User).filter(User.id == uid).first()
        if found:
            return found
    except ValueError:
        pass
    return db.query(User).filter(User.username == id_or_username).first()


def _parse_optional_uuid(raw: Optional[str], field_name: str) -> Optional[uuid.UUID]:
    if not raw or not raw.strip():
        return None
    try:
        return uuid.UUID(raw.strip())
    except ValueError:
        raise HTTPException(status_code=400, detail=f"अवैध {field_name} आईडी")


@router.get("/")
def list_officers(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(User)
    if current_user.role != "super_admin":
        accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
        if accessible_offices is not None:
            query = query.filter(User.office_id.in_(accessible_offices))

    users = query.order_by(User.created_at.asc()).all()
    depts_by_id = {str(d.id): d for d in db.query(Department).all()}
    offices_by_id = {str(o.id): o for o in db.query(Office).all()}

    results = []
    for u in users:
        dept = depts_by_id.get(str(u.department_id)) if u.department_id else None
        office = offices_by_id.get(str(u.office_id)) if u.office_id else None

        results.append(
            {
                "id": str(u.id),
                "badge_number": u.badge_number or "N/A",
                "username": u.username,
                "email": u.email,
                "full_name_en": u.full_name_en,
                "full_name_ne": u.full_name_ne,
                "rank_designation": u.rank_designation,
                "role": u.role,
                "department_id": str(u.department_id) if u.department_id else None,
                "department_name": dept.name_ne if dept else "सामान्य प्रशासन",
                "office_id": str(u.office_id) if u.office_id else None,
                "office_name": office.name_ne if office else "केन्द्रीय कार्यालय",
                "phone_number": u.phone_number,
                "is_active": u.is_active,
                "must_change_password": bool(getattr(u, "must_change_password", False)),
                "permissions": get_effective_permissions(u),
            }
        )

    return {
        "officers": results,
        "permission_catalog": PERMISSION_DEFINITIONS,
        "role_defaults": ROLE_DEFAULT_PERMISSIONS,
    }


@router.post("/", status_code=201)
def create_officer(
    payload: OfficerCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_manage_users"])),
):
    if payload.role == "super_admin" and current_user.role != "super_admin":
        raise HTTPException(status_code=403, detail="सुपर एडमिन भूमिका प्रदान गर्ने अधिकार छैन।")

    target_office_id = _parse_optional_uuid(payload.office_id, "office") or current_user.office_id
    if current_user.role != "super_admin":
        accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
        if accessible_offices is not None and target_office_id not in accessible_offices:
            raise HTTPException(status_code=403, detail="तपाईंको अधिकार क्षेत्र बाहिरको कार्यालयमा कर्मचारी थप्न मिल्दैन।")

    existing = db.query(User).filter(
        (User.username == payload.username.strip()) | (User.email == payload.email.strip())
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="प्रयोगकर्ता नाम वा इमेल पहिले नै दर्ता छ।")

    pw_err = validate_password_strength(
        payload.password,
        username=payload.username,
        badge=payload.badge_number or "",
        role=payload.role,
    )
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)

    perms = get_default_permissions_for_role(payload.role)
    if payload.permissions:
        for k, v in payload.permissions.items():
            if k in perms:
                perms[k] = bool(v)

    dept_uuid = _parse_optional_uuid(payload.department_id, "department")
    user = User(
        username=payload.username.strip(),
        email=payload.email.strip(),
        password_hash=get_password_hash(payload.password),
        full_name_en=payload.full_name_en.strip(),
        full_name_ne=payload.full_name_ne.strip(),
        rank_designation=payload.rank_designation.strip(),
        role=payload.role,
        department_id=dept_uuid,
        office_id=target_office_id,
        badge_number=payload.badge_number.strip() if payload.badge_number and payload.badge_number.strip() else None,
        phone_number=payload.phone_number or "९८००००००००",
        permissions=perms,
        is_active=True,
        must_change_password=bool(payload.must_change_password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="OFFICER_CREATED",
        entity_type="user",
        entity_id=str(user.id),
        details={"badge": user.badge_number, "rank": user.rank_designation, "name": user.full_name_ne, "role": user.role},
        ip_address=request.client.host if request.client else "127.0.0.1",
    )

    return {
        "success": True,
        "officer": {
            "id": str(user.id),
            "username": user.username,
            "full_name_ne": user.full_name_ne,
            "rank_designation": user.rank_designation,
            "role": user.role,
            "must_change_password": bool(user.must_change_password),
            "permissions": get_effective_permissions(user),
        },
        "message": f"अधिकृत {user.full_name_ne} सफलतापूर्वक दर्ता गरियो।",
    }


@router.patch("/{id}")
def update_officer(
    id: str,
    payload: OfficerUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_manage_users"])),
):
    user = _resolve_user(db, id)
    if not user:
        raise HTTPException(status_code=404, detail="अधिकृत फेला परेन।")

    if current_user.role != "super_admin":
        if user.role == "super_admin" or payload.role == "super_admin":
            raise HTTPException(status_code=403, detail="सुपर एडमिन खाता सम्पादन गर्ने अधिकार छैन।")
        accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
        if accessible_offices is not None and user.office_id not in accessible_offices:
            raise HTTPException(status_code=403, detail="यो कर्मचारी तपाईंको अधिकार क्षेत्र बाहिर छ।")

    revoke_sessions = False
    if payload.full_name_ne is not None:
        user.full_name_ne = payload.full_name_ne
    if payload.full_name_en is not None:
        user.full_name_en = payload.full_name_en
    if payload.rank_designation is not None:
        user.rank_designation = payload.rank_designation
    if payload.role is not None:
        old_role = user.role
        user.role = payload.role
        if old_role != payload.role:
            revoke_sessions = True
        if payload.permissions is None and old_role != payload.role:
            user.permissions = get_default_permissions_for_role(payload.role)
    if payload.department_id is not None:
        user.department_id = _parse_optional_uuid(payload.department_id, "department")
    if payload.office_id is not None:
        new_office_uuid = _parse_optional_uuid(payload.office_id, "office")
        if current_user.role != "super_admin" and new_office_uuid is not None:
            accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
            if accessible_offices is not None and new_office_uuid not in accessible_offices:
                raise HTTPException(status_code=403, detail="अधिकार क्षेत्र बाहिरको कार्यालय तोक्न मिल्दैन।")
        user.office_id = new_office_uuid
    if payload.phone_number is not None:
        user.phone_number = payload.phone_number
    if payload.badge_number is not None:
        user.badge_number = payload.badge_number.strip() if payload.badge_number.strip() else None
    if payload.is_active is not None:
        if user.is_active and not payload.is_active:
            revoke_sessions = True
        user.is_active = payload.is_active
    if payload.permissions is not None:
        base = get_default_permissions_for_role(user.role)
        for k, v in payload.permissions.items():
            if k in base:
                base[k] = bool(v)
        user.permissions = base

    if revoke_sessions:
        user.token_version = int(getattr(user, "token_version", 1) or 1) + 1

    db.commit()
    db.refresh(user)

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="USER_PERMISSIONS_UPDATED",
        entity_type="user",
        entity_id=str(user.id),
        details={
            "target_username": user.username,
            "role": user.role,
            "enabled_permissions": [k for k, v in get_effective_permissions(user).items() if v],
        },
        ip_address=request.client.host if request.client else "127.0.0.1",
    )

    return {
        "success": True,
        "officer": {
            "id": str(user.id),
            "username": user.username,
            "role": user.role,
            "permissions": get_effective_permissions(user),
        },
        "message": "अधिकृतको विवरण तथा अधिकार सफलतापूर्वक अद्यावधिक गरियो।",
    }


@router.post("/{id}/reset-password")
def reset_officer_password(
    id: str,
    payload: ResetOfficerPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_manage_users"])),
):
    target = _resolve_user(db, id)
    if not target:
        raise HTTPException(status_code=404, detail="अधिकृत फेला परेन।")

    if current_user.role != "super_admin":
        if target.role == "super_admin":
            raise HTTPException(status_code=403, detail="सुपर एडमिनको पासवर्ड रिसेट गर्ने अधिकार छैन।")
        accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
        if accessible_offices is not None and target.office_id not in accessible_offices:
            raise HTTPException(status_code=403, detail="यो कर्मचारी तपाईंको अधिकार क्षेत्र बाहिर छ।")

    pw_err = validate_password_strength(
        payload.new_password,
        username=target.username,
        badge=target.badge_number or "",
        role=target.role,
    )
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)

    target.password_hash = get_password_hash(payload.new_password)
    target.must_change_password = bool(payload.must_change_password)
    target.failed_login_attempts = 0
    target.locked_until = None
    target.token_version = int(getattr(target, "token_version", 1) or 1) + 1
    db.commit()
    clear_login_failures_for_user(target.username)

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="OFFICER_PASSWORD_RESET",
        entity_type="user",
        entity_id=str(target.id),
        details={"target_username": target.username},
        ip_address=request.client.host if request.client else "127.0.0.1",
    )

    return {
        "success": True,
        "message": f"{target.full_name_ne} को पासवर्ड सफलतापूर्वक रिसेट गरियो।",
    }
