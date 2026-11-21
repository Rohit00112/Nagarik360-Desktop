import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_password_hash
from app.models.user import User
from app.models.department import Department
from app.services.audit_service import log_audit_event

router = APIRouter()

class OfficerCreate(BaseModel):
    username: str
    email: str
    password: str
    full_name_en: str
    full_name_ne: str
    rank_designation: str
    role: str = "department_officer"
    department_id: Optional[str] = None
    badge_number: Optional[str] = None
    phone_number: Optional[str] = None

class OfficerUpdate(BaseModel):
    full_name_ne: Optional[str] = None
    rank_designation: Optional[str] = None
    role: Optional[str] = None
    department_id: Optional[str] = None
    phone_number: Optional[str] = None
    is_active: Optional[bool] = None

@router.get("/")
def list_officers(db: Session = Depends(get_db)):
    users = db.query(User).all()
    results = []
    for u in users:
        dept_name = "सामान्य प्रशासन"
        if u.department_id:
            dept = db.query(Department).filter(Department.id == u.department_id).first()
            if dept:
                dept_name = dept.name_ne

        results.append({
            "id": str(u.id),
            "badge_number": u.badge_number or "N/A",
            "username": u.username,
            "email": u.email,
            "full_name_en": u.full_name_en,
            "full_name_ne": u.full_name_ne,
            "rank_designation": u.rank_designation,
            "role": u.role,
            "department_id": str(u.department_id) if u.department_id else None,
            "department_name": dept_name,
            "phone_number": u.phone_number,
            "is_active": u.is_active
        })
    return {"officers": results}

@router.post("/", status_code=201)
def create_officer(payload: OfficerCreate, db: Session = Depends(get_db)):
    existing = db.query(User).filter((User.username == payload.username) | (User.email == payload.email)).first()
    if existing:
        raise HTTPException(status_code=400, detail="प्रयोगकर्ता नाम वा इमेल पहिले नै दर्ता छ।")

    user = User(
        username=payload.username,
        email=payload.email,
        password_hash=get_password_hash(payload.password),
        full_name_en=payload.full_name_en,
        full_name_ne=payload.full_name_ne,
        rank_designation=payload.rank_designation,
        role=payload.role,
        department_id=payload.department_id,
        badge_number=payload.badge_number,
        phone_number=payload.phone_number or "९८००००००००",
        is_active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    log_audit_event(
        db=db,
        user_id=str(user.id),
        username=user.username,
        user_role=user.role,
        action="OFFICER_CREATED",
        entity_type="user",
        entity_id=str(user.id),
        details={"badge": user.badge_number, "rank": user.rank_designation, "name": user.full_name_ne}
    )

    return {
        "success": True,
        "officer": {
            "id": str(user.id),
            "username": user.username,
            "full_name_ne": user.full_name_ne,
            "rank_designation": user.rank_designation
        },
        "message": f"अधिकृत {user.full_name_ne} सफलतापुर्वक दर्ता गरियो।"
    }
