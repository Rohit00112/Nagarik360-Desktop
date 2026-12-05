from typing import List, Optional, Tuple
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import decode_access_token
from app.core.permissions import has_permission
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)


def get_current_user_with_payload(
    db: Session = Depends(get_db),
    token: Optional[str] = Depends(oauth2_scheme),
) -> Tuple[User, dict]:
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="प्रमाणीकरण टोकन आवश्यक छ (Authentication required)",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="अवैध वा म्याद सकिएको टोकन (Invalid or expired token)",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token subject")

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User inactive or not found")

    expected_tv = int(getattr(user, "token_version", 1) or 1)
    token_tv = payload.get("tv")
    if token_tv is None or int(token_tv) != expected_tv:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="सत्र समाप्त भइसकेको छ। कृपया पुनः लगइन गर्नुहोस्। (Session revoked; please sign in again.)",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user, payload


def get_current_user_allow_pw_change(
    pair: Tuple[User, dict] = Depends(get_current_user_with_payload),
) -> User:
    return pair[0]


def get_current_user(
    user: User = Depends(get_current_user_allow_pw_change),
) -> User:
    if bool(getattr(user, "must_change_password", False)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="प्रणाली प्रयोग गर्नुअघि कृपया आफ्नो अस्थायी पासवर्ड परिवर्तन गर्नुहोस्। (Password change required before accessing the system.)",
        )
    return user


def require_roles(allowed_roles: List[str]):
    def role_checker(current_user: User = Depends(get_current_user)):
        if not current_user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
        if current_user.role not in allowed_roles and current_user.role != "super_admin":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Permission denied")
        return current_user
    return role_checker


def require_permissions(required_perms: List[str]):
    def perm_checker(current_user: User = Depends(get_current_user)):
        if not current_user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
        if current_user.role == "super_admin":
            return current_user
        if not any(has_permission(current_user, p) for p in required_perms):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="तपाईंलाई यो कार्य गर्ने अनुमति छैन (Permission denied)",
            )
        return current_user
    return perm_checker
