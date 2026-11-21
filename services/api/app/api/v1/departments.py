from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.department import Department
from app.models.user import User
from app.schemas.department import DepartmentCreate, DepartmentResponse
from app.api.v1.deps import get_current_user

router = APIRouter()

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
