from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.permissions import is_office_accessible
from app.models.department import Department
from app.models.office import Office
from app.models.user import User
from app.schemas.department import DepartmentCreate, DepartmentUpdate
from app.api.v1.deps import get_current_user, require_permissions
from app.services.audit_service import log_audit_event

router = APIRouter()


@router.get("/")
def list_departments(
    office_id: Optional[str] = Query(None),
    include_inactive: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Department)
    if not include_inactive:
        query = query.filter(Department.is_active == True)
    if office_id:
        query = query.filter((Department.office_id == office_id) | (Department.office_id == None))

    depts = query.order_by(Department.hierarchy_level.asc(), Department.display_order.asc(), Department.name_ne.asc()).all()
    all_depts_map = {str(d.id): d for d in db.query(Department).all()}
    all_offices_map = {str(o.id): o for o in db.query(Office).all()}

    results = []
    for d in depts:
        head_name = "तोकिएको छैन"
        if d.head_officer_id:
            head = db.query(User).filter(User.id == d.head_officer_id).first()
            if head:
                head_name = f"{head.full_name_ne} ({head.rank_designation})"

        officer_count = db.query(User).filter(User.department_id == d.id, User.is_active == True).count()
        parent = all_depts_map.get(str(d.parent_department_id)) if d.parent_department_id else None
        office = all_offices_map.get(str(d.office_id)) if d.office_id else None

        results.append({
            "id": str(d.id),
            "code": d.code,
            "name_en": d.name_en,
            "name_ne": d.name_ne,
            "description_en": d.description_en,
            "description_ne": d.description_ne,
            "office_id": str(d.office_id) if d.office_id else None,
            "office_name": office.name_ne if office else "सबै कार्यालय (सामान्य)",
            "parent_department_id": str(d.parent_department_id) if d.parent_department_id else None,
            "parent_department_name": parent.name_ne if parent else None,
            "hierarchy_level": d.hierarchy_level,
            "display_order": d.display_order,
            "head_name": head_name,
            "head_officer_id": str(d.head_officer_id) if d.head_officer_id else None,
            "officer_count": officer_count,
            "is_active": d.is_active
        })
    return {"departments": results}


@router.get("/{id}")
def get_department(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    d = db.query(Department).filter((Department.id == id) | (Department.code == id)).first()
    if not d:
        raise HTTPException(status_code=404, detail="शाखा फेला परेन।")
    if current_user.role != "super_admin" and not is_office_accessible(db, current_user, d.office_id, allow_null_office=True):
        raise HTTPException(status_code=403, detail="तपाईंको अधिकार क्षेत्र बाहिरको शाखा हेर्न मिल्दैन।")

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
        "description_en": d.description_en,
        "description_ne": d.description_ne,
        "office_id": str(d.office_id) if d.office_id else None,
        "parent_department_id": str(d.parent_department_id) if d.parent_department_id else None,
        "hierarchy_level": d.hierarchy_level,
        "display_order": d.display_order,
        "head_name": head_name,
        "head_officer_id": str(d.head_officer_id) if d.head_officer_id else None,
        "officer_count": officer_count,
        "is_active": d.is_active
    }


@router.post("/", status_code=201)
def create_department(
    payload: DepartmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_manage_departments"]))
):
    code_clean = payload.code.strip().upper()
    target_office_id = payload.office_id or (str(current_user.office_id) if current_user.role != "super_admin" and current_user.office_id else None)
    if current_user.role != "super_admin" and not is_office_accessible(db, current_user, target_office_id, allow_null_office=False):
        raise HTTPException(status_code=403, detail="तपाईंको अधिकार क्षेत्र बाहिरको कार्यालयमा शाखा थप्न मिल्दैन।")

    existing = db.query(Department).filter(Department.code == code_clean).first()
    if existing:
        raise HTTPException(status_code=400, detail="शाखा कोड पहिले नै दर्ता छ (Department code already exists)")

    level = payload.hierarchy_level
    if payload.parent_department_id:
        parent = db.query(Department).filter(Department.id == payload.parent_department_id).first()
        if parent:
            level = parent.hierarchy_level + 1

    dept = Department(
        code=code_clean,
        name_en=payload.name_en.strip(),
        name_ne=payload.name_ne.strip(),
        description_en=payload.description_en,
        description_ne=payload.description_ne,
        office_id=target_office_id,
        parent_department_id=payload.parent_department_id or None,
        hierarchy_level=level,
        display_order=payload.display_order,
        head_officer_id=payload.head_officer_id or None,
        is_active=True
    )
    db.add(dept)
    db.commit()
    db.refresh(dept)

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="DEPARTMENT_CREATED",
        entity_type="department",
        entity_id=str(dept.id),
        details={"code": dept.code, "name_ne": dept.name_ne, "level": dept.hierarchy_level}
    )

    return {
        "success": True,
        "department": {
            "id": str(dept.id),
            "code": dept.code,
            "name_ne": dept.name_ne,
            "name_en": dept.name_en,
            "hierarchy_level": dept.hierarchy_level
        }
    }


@router.patch("/{id}")
def update_department(
    id: str,
    payload: DepartmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_manage_departments"]))
):
    d = db.query(Department).filter((Department.id == id) | (Department.code == id)).first()
    if not d:
        raise HTTPException(status_code=404, detail="शाखा फेला परेन।")
    if current_user.role != "super_admin" and not is_office_accessible(db, current_user, d.office_id, allow_null_office=False):
        raise HTTPException(status_code=403, detail="तपाईंको अधिकार क्षेत्र बाहिरको शाखा सम्पादन गर्न मिल्दैन।")
    if payload.office_id is not None and current_user.role != "super_admin":
        if not is_office_accessible(db, current_user, payload.office_id, allow_null_office=False):
            raise HTTPException(status_code=403, detail="अधिकार क्षेत्र बाहिरको कार्यालय तोक्न मिल्दैन।")

    if payload.name_ne is not None:
        d.name_ne = payload.name_ne
    if payload.name_en is not None:
        d.name_en = payload.name_en
    if payload.description_ne is not None:
        d.description_ne = payload.description_ne
    if payload.description_en is not None:
        d.description_en = payload.description_en
    if payload.office_id is not None:
        d.office_id = payload.office_id or None
    if payload.parent_department_id is not None:
        if payload.parent_department_id == str(d.id):
            raise HTTPException(status_code=400, detail="शाखालाई आफ्नै उप-शाखा बनाउन मिल्दैन।")
        d.parent_department_id = payload.parent_department_id or None
        if d.parent_department_id:
            parent = db.query(Department).filter(Department.id == d.parent_department_id).first()
            if parent:
                d.hierarchy_level = parent.hierarchy_level + 1
    if payload.hierarchy_level is not None and payload.parent_department_id is None:
        d.hierarchy_level = payload.hierarchy_level
    if payload.display_order is not None:
        d.display_order = payload.display_order
    if payload.head_officer_id is not None:
        d.head_officer_id = payload.head_officer_id or None
    if payload.is_active is not None:
        d.is_active = payload.is_active

    db.commit()
    db.refresh(d)

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="DEPARTMENT_UPDATED",
        entity_type="department",
        entity_id=str(d.id),
        details={"code": d.code, "name_ne": d.name_ne, "is_active": d.is_active}
    )

    return {"success": True, "department": {"id": str(d.id), "code": d.code, "name_ne": d.name_ne}}
