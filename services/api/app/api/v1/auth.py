from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import verify_password, create_access_token
from app.models.user import User
from app.schemas.auth import LoginRequest, TokenResponse, UserResponse
from app.api.v1.deps import get_current_user
from app.services.audit_service import log_audit_event

router = APIRouter()

@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(
        (User.username == payload.username) | (User.email == payload.username)
    ).first()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="गलत प्रयोगकर्ता नाम वा पासवर्ड (Invalid username or password)"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="यो खाता निष्क्रिय गरिएको छ (Account deactivated)"
        )

    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    token = create_access_token({"sub": str(user.id), "role": user.role, "username": user.username})

    log_audit_event(
        db=db,
        user_id=str(user.id),
        username=user.username,
        user_role=user.role,
        action="LOGIN",
        entity_type="user",
        entity_id=str(user.id),
        details={"ip": request.client.host if request.client else "127.0.0.1"}
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user={
            "id": str(user.id),
            "username": user.username,
            "email": user.email,
            "full_name_en": user.full_name_en,
            "full_name_ne": user.full_name_ne,
            "rank_designation": user.rank_designation,
            "role": user.role,
            "badge_number": user.badge_number,
            "department_id": str(user.department_id) if user.department_id else None
        }
    )

@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return {
        "id": str(current_user.id),
        "username": current_user.username,
        "email": current_user.email,
        "full_name_en": current_user.full_name_en,
        "full_name_ne": current_user.full_name_ne,
        "rank_designation": current_user.rank_designation,
        "role": current_user.role,
        "badge_number": current_user.badge_number,
        "department_id": str(current_user.department_id) if current_user.department_id else None
    }

@router.post("/switch-role")
def switch_role(role: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    current_user.role = role
    db.commit()
    return {"success": True, "new_role": role}
