from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.permissions import get_accessible_office_ids
from app.models.office import Office
from app.models.user import User
from app.api.v1.deps import get_current_user, require_roles
from app.services.audit_service import log_audit_event

router = APIRouter()


class OfficeCreate(BaseModel):
    code: str = Field(..., min_length=2, max_length=64)
    name_en: str = Field(..., min_length=2, max_length=200)
    name_ne: str = Field(..., min_length=2, max_length=200)
    office_type: str = Field(default="district", max_length=64)
    hierarchy_level: int = Field(default=2, ge=0, le=10)
    parent_office_id: Optional[str] = Field(default=None, max_length=64)
    district_name: Optional[str] = Field(default=None, max_length=128)


class OfficeUpdate(BaseModel):
    name_en: Optional[str] = Field(default=None, max_length=200)
    name_ne: Optional[str] = Field(default=None, max_length=200)
    office_type: Optional[str] = Field(default=None, max_length=64)
    hierarchy_level: Optional[int] = Field(default=None, ge=0, le=10)
    parent_office_id: Optional[str] = Field(default=None, max_length=64)
    district_name: Optional[str] = Field(default=None, max_length=128)
    is_active: Optional[bool] = None


def compute_monitoring_steps(offices_by_id: dict, root_office_id: Optional[str], target_id: str) -> Optional[int]:
    if not root_office_id:
        return None
    if root_office_id == target_id:
        return 0
    steps = 0
    curr = offices_by_id.get(target_id)
    while curr and curr.parent_office_id and steps < 10:
        steps += 1
        if str(curr.parent_office_id) == root_office_id:
            return steps
        curr = offices_by_id.get(str(curr.parent_office_id))
    return None


@router.get("/")
def list_offices(
    include_all: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    all_offices = db.query(Office).order_by(Office.hierarchy_level.asc(), Office.name_en.asc()).all()
    offices_by_id = {str(o.id): o for o in all_offices}

    accessible_ids = None
    # Only super_admin may bypass 3-step office scoping via include_all
    if not (include_all and current_user.role == "super_admin"):
        accessible_ids = get_accessible_office_ids(db, current_user, max_steps=3)

    user_office_id = str(current_user.office_id) if current_user and current_user.office_id else None

    results = []
    for o in all_offices:
        if accessible_ids is not None and o.id not in accessible_ids:
            continue
        parent = offices_by_id.get(str(o.parent_office_id)) if o.parent_office_id else None
        child_count = sum(1 for c in all_offices if c.parent_office_id == o.id)
        depth = compute_monitoring_steps(offices_by_id, user_office_id, str(o.id))

        results.append({
            "id": str(o.id),
            "code": o.code,
            "name_en": o.name_en,
            "name_ne": o.name_ne,
            "office_type": o.office_type,
            "hierarchy_level": o.hierarchy_level,
            "parent_office_id": str(o.parent_office_id) if o.parent_office_id else None,
            "parent_office_name": parent.name_ne if parent else None,
            "district_name": o.district_name,
            "child_count": child_count,
            "monitoring_step": depth,
            "is_active": o.is_active,
        })

    return {"offices": results, "current_office_id": user_office_id}


@router.post("/", status_code=201)
def create_office(
    payload: OfficeCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["super_admin"])),
):
    existing = db.query(Office).filter(Office.code == payload.code.strip().upper()).first()
    if existing:
        raise HTTPException(status_code=400, detail="कार्यालय कोड पहिले नै दर्ता छ (Office code already exists)")

    office = Office(
        code=payload.code.strip().upper(),
        name_en=payload.name_en.strip(),
        name_ne=payload.name_ne.strip(),
        office_type=payload.office_type,
        hierarchy_level=payload.hierarchy_level,
        parent_office_id=payload.parent_office_id or None,
        district_name=payload.district_name,
        is_active=True,
    )
    db.add(office)
    db.commit()
    db.refresh(office)

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="OFFICE_CREATED",
        entity_type="office",
        entity_id=str(office.id),
        details={"code": office.code, "name_ne": office.name_ne, "level": office.hierarchy_level},
        ip_address=request.client.host if request.client else "127.0.0.1",
    )

    return {"success": True, "office": {"id": str(office.id), "code": office.code, "name_ne": office.name_ne}}


@router.patch("/{id}")
def update_office(
    id: str,
    payload: OfficeUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["super_admin"])),
):
    office = db.query(Office).filter((Office.id == id) | (Office.code == id)).first()
    if not office:
        raise HTTPException(status_code=404, detail="कार्यालय फेला परेन।")

    if payload.parent_office_id and payload.parent_office_id == str(office.id):
        raise HTTPException(status_code=400, detail="कार्यालयलाई आफ्नै मातहत राख्न मिल्दैन।")

    for field in ["name_en", "name_ne", "office_type", "hierarchy_level", "parent_office_id", "district_name", "is_active"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(office, field, val if val != "" else None)

    db.commit()
    db.refresh(office)

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="OFFICE_UPDATED",
        entity_type="office",
        entity_id=str(office.id),
        details={"code": office.code, "name_ne": office.name_ne, "is_active": office.is_active},
        ip_address=request.client.host if request.client else "127.0.0.1",
    )
    return {"success": True, "office": {"id": str(office.id), "code": office.code, "name_ne": office.name_ne}}
