from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.user import User
from app.models.department import Department

router = APIRouter()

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
