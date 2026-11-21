from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.department import Department
from app.models.user import User
from app.schemas.department import DepartmentCreate, DepartmentResponse
from app.api.v1.deps import get_current_user

router = APIRouter()

class DepartmentUpdate(BaseModel):
    name_ne: Optional[str] = None
    name_en: Optional[str] = None
    description_ne: Optional[str] = None
    description_en: Optional[str] = None
    head_officer_id: Optional[str] = None
    is_active: Optional[bool] = None

@router.get("/")
def list_departments(db: Session = Depends(get_db)):
    depts = db.query(Department).all()
    results = []
    for d in depts:
        head_name = "तोकिएको छैन"
        if d.head_officer_id:
            head = db.query(User).filter(User.id == d.head_officer_id).first()
            if head:
                head_name = f"{head.full_name_ne} ({head.rank_designation})"

        officer_count = db.query(User).filter(User.department_id == d.id).count()

        results.append({
            "id": str(d.id),
            "code": d.code,
            "name_en": d.name_en,
            "name_ne": d.name_ne,
            "description_en": d.description_en,
            "description_ne": d.description_ne,
            "head_name": head_name,
            "head_officer_id": str(d.head_officer_id) if d.head_officer_id else None,
            "officer_count": officer_count,
            "is_active": d.is_active
        })
    return {"departments": results}

@router.get("/{id}")
def get_department(id: str, db: Session = Depends(get_db)):
    d = db.query(Department).filter((Department.id == id) | (Department.code == id)).first()
    if not d:
        raise HTTPException(status_code=404, detail="शाखा फेला परेन।")

    head_name = "तोकिएको छैन"
    if d.head_officer_id:
        head = db.query(User).filter(User.id == d.head_officer_id).first()
        if head:
            head_name = f"{head.full_name_ne} ({head.rank_designation})"

    officer_count = db.query(User).filter(User.department_id == d.id).count()
    return {
        "id": str(d.id),
        "code": d.code,
        "name_en": d.name_en,
        "name_ne": d.name_ne,
        "description_ne": d.description_ne,
        "head_name": head_name,
        "head_officer_id": str(d.head_officer_id) if d.head_officer_id else None,
        "officer_count": officer_count,
        "is_active": d.is_active
    }

@router.post("/", status_code=201)
def create_department(payload: DepartmentCreate, db: Session = Depends(get_db)):
    existing = db.query(Department).filter(Department.code == payload.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Department code already exists")
    dept = Department(
        code=payload.code,
        name_en=payload.name_en,
        name_ne=payload.name_ne,
        description_en=payload.description_en,
        description_ne=payload.description_ne
    )
    db.add(dept)
    db.commit()
    db.refresh(dept)
    return {"success": True, "department": {"id": str(dept.id), "code": dept.code, "name_ne": dept.name_ne}}

@router.patch("/{id}")
def update_department(id: str, payload: DepartmentUpdate, db: Session = Depends(get_db)):
    d = db.query(Department).filter((Department.id == id) | (Department.code == id)).first()
    if not d:
        raise HTTPException(status_code=404, detail="शाखा फेला परेन।")

    if payload.name_ne is not None:
        d.name_ne = payload.name_ne
    if payload.name_en is not None:
        d.name_en = payload.name_en
    if payload.description_ne is not None:
        d.description_ne = payload.description_ne
    if payload.description_en is not None:
        d.description_en = payload.description_en
    if payload.head_officer_id is not None:
        d.head_officer_id = payload.head_officer_id
    if payload.is_active is not None:
        d.is_active = payload.is_active

    db.commit()
    db.refresh(d)
    return {"success": True, "department": {"id": str(d.id), "code": d.code, "name_ne": d.name_ne}}
