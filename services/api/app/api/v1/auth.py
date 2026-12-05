import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Deque, Dict, Optional, Tuple
from fastapi import APIRouter, Depends, HTTPException, status, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    validate_password_strength,
)
from app.core.permissions import get_default_permissions_for_role, get_effective_permissions
from app.models.user import User
from app.models.office import Office
from app.models.department import Department
from app.schemas.auth import LoginRequest, TokenResponse
from app.api.v1.deps import (
    get_current_user,
    get_current_user_allow_pw_change,
    get_current_user_with_payload,
)
from app.services.audit_service import log_audit_event

router = APIRouter()

MAX_FAILED_LOGIN_ATTEMPTS = 5
LOCKOUT_MINUTES = 10
MAX_IP_FAILURES_PER_WINDOW = 25
IP_WINDOW_SECONDS = 600

_rate_lock = threading.Lock()
# Per-IP sliding window of failed timestamps to throttle password spraying
_ip_failure_timestamps: Dict[str, Deque[float]] = defaultdict(deque)
# Per-(IP, username) lockout tracker so remote attackers cannot globally lock out legitimate desk IPs
_ip_user_failures: Dict[Tuple[str, str], int] = defaultdict(int)
_ip_user_locked_until: Dict[Tuple[str, str], float] = {}


def clear_login_failures_for_user(username: str) -> None:
    uname = (username or "").strip().lower()
    if not uname:
        return
    with _rate_lock:
        for key in [k for k in _ip_user_failures if k[1] == uname]:
            _ip_user_failures.pop(key, None)
        for key in [k for k in _ip_user_locked_until if k[1] == uname]:
            _ip_user_locked_until.pop(key, None)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class BootstrapAdminRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    email: str = Field(..., min_length=5, max_length=128)
    password: str = Field(..., min_length=10, max_length=128)
    full_name_ne: str = Field(..., min_length=2, max_length=128)
    full_name_en: str = Field(..., min_length=2, max_length=128)
    rank_designation: str = Field(default="प्रमुख प्रशासकीय अधिकृत", max_length=128)
    badge_number: Optional[str] = Field(default=None, max_length=64)


def serialize_user(db: Session, user: User) -> dict:
    office = db.query(Office).filter(Office.id == user.office_id).first() if user.office_id else None
    dept = db.query(Department).filter(Department.id == user.department_id).first() if user.department_id else None
    return {
        "id": str(user.id),
        "username": user.username,
        "email": user.email,
        "full_name_en": user.full_name_en,
        "full_name_ne": user.full_name_ne,
        "rank_designation": user.rank_designation,
        "role": user.role,
        "badge_number": user.badge_number,
        "department_id": str(user.department_id) if user.department_id else None,
        "department_name": dept.name_ne if dept else None,
        "office_id": str(user.office_id) if user.office_id else None,
        "office_name": office.name_ne if office else None,
        "office_name_en": office.name_en if office else None,
        "office_type": office.office_type if office else None,
        "hierarchy_level": office.hierarchy_level if office else None,
        "must_change_password": bool(getattr(user, "must_change_password", False)),
        "permissions": get_effective_permissions(user),
    }


@router.get("/bootstrap-status")
def get_bootstrap_status(db: Session = Depends(get_db)):
    """Check whether initial administrator provisioning is required on a fresh production database."""
    return {"needs_setup": db.query(User).count() == 0}


@router.post("/bootstrap-admin", response_model=TokenResponse, status_code=201)
def bootstrap_initial_admin(
    payload: BootstrapAdminRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """One-time first-boot administrator provisioning when zero user accounts exist."""
    if db.query(User).count() > 0:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="प्रणालीमा प्रशासक खाता पहिले नै दर्ता भइसकेको छ। (Initial setup is already completed.)",
        )

    pw_err = validate_password_strength(
        payload.password,
        username=payload.username,
        badge=payload.badge_number or "",
        role="super_admin",
    )
    if pw_err:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=pw_err)

    hq_office = db.query(Office).order_by(Office.hierarchy_level.asc()).first()
    admin_dept = db.query(Department).filter(Department.code == "ADMIN").first()

    admin_user = User(
        username=payload.username.strip(),
        email=payload.email.strip(),
        password_hash=get_password_hash(payload.password),
        full_name_en=payload.full_name_en.strip(),
        full_name_ne=payload.full_name_ne.strip(),
        rank_designation=payload.rank_designation.strip() or "प्रमुख प्रशासकीय अधिकृत",
        phone_number="९८००००००००",
        role="super_admin",
        badge_number=payload.badge_number.strip() if payload.badge_number and payload.badge_number.strip() else None,
        office_id=hq_office.id if hq_office else None,
        department_id=admin_dept.id if admin_dept else None,
        permissions=get_default_permissions_for_role("super_admin"),
        is_active=True,
        must_change_password=False,
        token_version=1,
    )
    db.add(admin_user)
    db.commit()
    db.refresh(admin_user)

    client_ip = request.client.host if request.client else "127.0.0.1"
    log_audit_event(
        db=db,
        user_id=str(admin_user.id),
        username=admin_user.username,
        user_role=admin_user.role,
        action="INITIAL_ADMIN_PROVISIONED",
        entity_type="user",
        entity_id=str(admin_user.id),
        details={"username": admin_user.username},
        ip_address=client_ip,
    )

    token = create_access_token(
        {
            "sub": str(admin_user.id),
            "role": admin_user.role,
            "username": admin_user.username,
            "tv": admin_user.token_version,
        }
    )
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=serialize_user(db, admin_user),
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    now_utc = datetime.now(timezone.utc)
    now_mono = time.monotonic()
    client_ip = request.client.host if request.client else "127.0.0.1"
    raw_identifier = (payload.username or "").strip()

    with _rate_lock:
        ip_q = _ip_failure_timestamps[client_ip]
        while ip_q and (now_mono - ip_q[0]) > IP_WINDOW_SECONDS:
            ip_q.popleft()
        if len(ip_q) >= MAX_IP_FAILURES_PER_WINDOW:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="अत्यधिक असफल लगइन प्रयासहरू। कृपया केही मिनेट पछि पुनः प्रयास गर्नुहोस्। (Too many failed sign-in attempts.)",
            )

    user = db.query(User).filter(
        (User.username == raw_identifier) | (User.email == raw_identifier)
    ).first()

    pair_key = (client_ip, (user.username if user else raw_identifier).lower())
    with _rate_lock:
        locked_ts = _ip_user_locked_until.get(pair_key)
        if locked_ts and locked_ts > now_mono:
            remaining_min = max(1, int((locked_ts - now_mono) // 60) + 1)
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"धेरै पटक गलत पासवर्ड प्रयास गरियो। कृपया {remaining_min} मिनेट पछि पुनः प्रयास गर्नुहोस्।",
            )
        if locked_ts and locked_ts <= now_mono:
            _ip_user_locked_until.pop(pair_key, None)
            _ip_user_failures.pop(pair_key, None)

    if not user or not verify_password(payload.password, user.password_hash):
        triggered_lockout = False
        with _rate_lock:
            _ip_failure_timestamps[client_ip].append(now_mono)
            _ip_user_failures[pair_key] += 1
            attempts_from_ip = _ip_user_failures[pair_key]
            if attempts_from_ip >= MAX_FAILED_LOGIN_ATTEMPTS:
                _ip_user_locked_until[pair_key] = now_mono + (LOCKOUT_MINUTES * 60)
                triggered_lockout = True

        if user:
            user.failed_login_attempts = int(user.failed_login_attempts or 0) + 1
            if triggered_lockout:
                user.locked_until = now_utc + timedelta(minutes=LOCKOUT_MINUTES)
                log_audit_event(
                    db=db,
                    user_id=str(user.id),
                    username=user.username,
                    user_role=user.role,
                    action="LOGIN_LOCKOUT",
                    entity_type="user",
                    entity_id=str(user.id),
                    details={"failed_attempts": attempts_from_ip, "ip": client_ip},
                    ip_address=client_ip,
                )
            db.commit()

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="गलत प्रयोगकर्ता नाम वा पासवर्ड (Invalid username or password)",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="यो खाता निष्क्रिय गरिएको छ (Account deactivated)",
        )

    with _rate_lock:
        _ip_user_failures.pop(pair_key, None)
        _ip_user_locked_until.pop(pair_key, None)

    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = now_utc
    db.commit()

    tv = int(getattr(user, "token_version", 1) or 1)
    token = create_access_token(
        {"sub": str(user.id), "role": user.role, "username": user.username, "tv": tv}
    )

    log_audit_event(
        db=db,
        user_id=str(user.id),
        username=user.username,
        user_role=user.role,
        action="LOGIN",
        entity_type="user",
        entity_id=str(user.id),
        details={"ip": client_ip},
        ip_address=client_ip,
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=serialize_user(db, user),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_session(
    db: Session = Depends(get_db),
    pair: Tuple[User, dict] = Depends(get_current_user_with_payload),
):
    current_user, payload = pair
    now_ts = int(datetime.now(timezone.utc).timestamp())
    orig_iat = int(payload.get("orig_iat") or payload.get("iat") or now_ts)
    if (now_ts - orig_iat) > (settings.MAX_SESSION_HORIZON_MINUTES * 60):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="सत्रको अधिकतम समयावधि समाप्त भयो। कृपया पुनः लगइन गर्नुहोस्। (Maximum session lifetime reached; please sign in again.)",
        )

    tv = int(getattr(current_user, "token_version", 1) or 1)
    token = create_access_token(
        {
            "sub": str(current_user.id),
            "role": current_user.role,
            "username": current_user.username,
            "tv": tv,
            "orig_iat": orig_iat,
        }
    )
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=serialize_user(db, current_user),
    )


@router.post("/logout")
def logout_session(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_allow_pw_change),
):
    current_user.token_version = int(getattr(current_user, "token_version", 1) or 1) + 1
    db.commit()

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="LOGOUT",
        entity_type="user",
        entity_id=str(current_user.id),
        details={"username": current_user.username},
        ip_address=request.client.host if request.client else "127.0.0.1",
    )
    return {"success": True, "message": "सत्र सुरक्षित रूपमा समाप्त गरियो (Signed out successfully)."}


@router.post("/change-password")
def change_own_password(
    payload: ChangePasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_allow_pw_change),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="हालको पासवर्ड मिलेन (Current password is incorrect).",
        )
    if payload.new_password == payload.current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="नयाँ पासवर्ड हालको पासवर्डभन्दा फरक हुनुपर्छ (New password must differ from current password).",
        )

    pw_err = validate_password_strength(
        payload.new_password,
        username=current_user.username,
        badge=current_user.badge_number or "",
        role=current_user.role,
    )
    if pw_err:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=pw_err)

    current_user.password_hash = get_password_hash(payload.new_password)
    current_user.must_change_password = False
    current_user.failed_login_attempts = 0
    current_user.locked_until = None
    current_user.token_version = int(getattr(current_user, "token_version", 1) or 1) + 1
    db.commit()
    db.refresh(current_user)
    clear_login_failures_for_user(current_user.username)

    new_token = create_access_token(
        {
            "sub": str(current_user.id),
            "role": current_user.role,
            "username": current_user.username,
            "tv": current_user.token_version,
        }
    )

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="PASSWORD_CHANGED",
        entity_type="user",
        entity_id=str(current_user.id),
        details={"username": current_user.username},
        ip_address=request.client.host if request.client else "127.0.0.1",
    )

    return {
        "success": True,
        "message": "पासवर्ड सफलतापूर्वक परिवर्तन गरियो (Password updated successfully).",
        "access_token": new_token,
        "user": serialize_user(db, current_user),
    }


@router.get("/me")
def get_me(db: Session = Depends(get_db), current_user: User = Depends(get_current_user_allow_pw_change)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return serialize_user(db, current_user)
