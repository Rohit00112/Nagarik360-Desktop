import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.core.database import get_db
from app.core.security import escape_like
from app.core.permissions import (
    can_access_record,
    get_accessible_office_ids,
    get_accessible_department_tree,
    has_permission,
    is_office_accessible,
)
from app.models.grievance import Grievance, Attachment
from app.models.visitor import VisitorRegister
from app.models.department import Department
from app.models.office import Office
from app.models.user import User
from app.schemas.grievance import GrievanceCreate, GrievanceUpdate
from app.api.v1.deps import get_current_user, require_permissions
from app.services.audit_service import log_audit_event

router = APIRouter()

GRIEVANCE_GIST_CATEGORIES = [
    {"code": "काम ढिलो भयो", "label_ne": "काम ढिलो भयो (Service / Time Delay)", "label_en": "Work / Service Delayed"},
    {"code": "गर्नुपर्ने काम गरेन", "label_ne": "गर्नुपर्ने काम पनि गरेन (Failure to Perform Duty)", "label_en": "Failure / Refusal to Perform Duty"},
    {"code": "अनावश्यक दुःख दियो", "label_ne": "अनावश्यक दुःख दियो (Unnecessary Harassment)", "label_en": "Unnecessary Trouble / Harassment"},
    {"code": "घुस / अनुचित लाभ माग्यो", "label_ne": "घुस / अनुचित लाभ माग्यो (Bribe / Improper Demand)", "label_en": "Bribe / Improper Demand"},
    {"code": "कागजात / प्रक्रियागत अन्योल", "label_ne": "कागजात वा प्रक्रियागत अन्योल (Process Confusion)", "label_en": "Documentation / Process Confusion"},
    {"code": "अन्य व्यवहार सम्बन्धी गुनासो", "label_ne": "अन्य व्यवहार सम्बन्धी गुनासो (Other Conduct)", "label_en": "Other Conduct / Grievance"},
]


@router.get("/categories")
def get_gist_categories():
    return {"categories": GRIEVANCE_GIST_CATEGORIES}


@router.get("/")
def list_grievances(
    status: Optional[str] = Query(None),
    gist_category: Optional[str] = Query(None),
    submission_mode: Optional[str] = Query(None),
    visitor_register_id: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Grievance)
    accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
    if accessible_offices is not None:
        if current_user and current_user.role == "super_admin":
            query = query.filter(or_(Grievance.office_id.in_(accessible_offices), Grievance.office_id == None))
        else:
            query = query.filter(or_(Grievance.office_id.in_(accessible_offices), Grievance.office_id == None))

    if current_user and not has_permission(current_user, "can_view_all_departments") and not has_permission(current_user, "can_manage_grievances"):
        if has_permission(current_user, "can_view_own_department") and current_user.department_id:
            dept_tree = get_accessible_department_tree(db, current_user.department_id)
            dept_ids = [d.id for d in dept_tree]
            query = query.filter(Grievance.department_id.in_(dept_ids))

    if status and status != "all":
        query = query.filter(Grievance.status == status)
    if gist_category and gist_category != "all":
        query = query.filter(Grievance.gist_category == gist_category)
    if submission_mode and submission_mode != "all":
        query = query.filter(Grievance.submission_mode == submission_mode)
    if visitor_register_id:
        query = query.filter(Grievance.visitor_register_id == visitor_register_id)
    if search and search.strip():
        term = f"%{escape_like(search.strip())}%"
        query = query.filter(
            or_(
                Grievance.grievance_code.ilike(term, escape="\\"),
                Grievance.citizen_name.ilike(term, escape="\\"),
                Grievance.citizen_phone.ilike(term, escape="\\"),
                Grievance.gist_category.ilike(term, escape="\\"),
                Grievance.gist_summary.ilike(term, escape="\\"),
            )
        )

    rows = query.order_by(Grievance.created_at.desc()).all()
    offices_by_id = {str(o.id): o for o in db.query(Office).all()}
    visitors_by_id = {str(v.id): v for v in db.query(VisitorRegister).all()}
    att_rows = db.query(Attachment).filter(Attachment.grievance_id != None).all()
    att_by_grievance: dict = {}
    for a in att_rows:
        att_by_grievance.setdefault(str(a.grievance_id), []).append({
            "id": str(a.id),
            "original_filename": a.original_filename,
            "content_type": a.content_type,
            "file_size": a.file_size,
            "document_category": a.document_category,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        })

    results = []
    for g in rows:
        off = offices_by_id.get(str(g.office_id)) if g.office_id else None
        vis = visitors_by_id.get(str(g.visitor_register_id)) if g.visitor_register_id else None
        results.append({
            "id": str(g.id),
            "grievance_code": g.grievance_code,
            "visitor_register_id": str(g.visitor_register_id) if g.visitor_register_id else None,
            "visitor_sn": vis.sn if vis else None,
            "visitor_outcome": vis.outcome_category if vis else None,
            "office_id": str(g.office_id) if g.office_id else None,
            "office_name": off.name_ne if off else None,
            "department_id": str(g.department_id) if g.department_id else None,
            "concerned_department": g.concerned_department,
            "citizen_name": g.citizen_name,
            "citizen_phone": g.citizen_phone,
            "submission_mode": g.submission_mode,
            "gist_category": g.gist_category,
            "gist_summary": g.gist_summary,
            "full_narrative": g.full_narrative,
            "status": g.status,
            "office_justification": g.office_justification,
            "resolution_notes": g.resolution_notes,
            "recorded_by_name": g.recorded_by_name,
            "reviewed_by_name": g.reviewed_by_name,
            "reviewed_at": g.reviewed_at.isoformat() if g.reviewed_at else None,
            "attachments": att_by_grievance.get(str(g.id), []),
            "created_at": g.created_at.isoformat() if g.created_at else None,
        })

    return {"grievances": results, "total": len(results), "categories": GRIEVANCE_GIST_CATEGORIES}


@router.post("/", status_code=201)
def create_grievance(
    payload: GrievanceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    count = db.query(Grievance).count()
    code = f"GUN-{datetime.now().year}-{count + 101:04d}"

    visitor_id = None
    if payload.office_id and not is_office_accessible(db, current_user, payload.office_id, allow_null_office=False):
        raise HTTPException(status_code=403, detail="अधिकार क्षेत्र बाहिरको कार्यालयमा गुनासो दर्ता गर्न मिल्दैन।")
    office_id = payload.office_id or (str(current_user.office_id) if current_user and current_user.office_id else None)
    dept_id = payload.department_id
    dept_name = payload.concerned_department

    if payload.visitor_register_id:
        vis = None
        if payload.visitor_register_id.isdigit():
            vis = db.query(VisitorRegister).filter(VisitorRegister.sn == int(payload.visitor_register_id)).first()
        else:
            try:
                vis = db.query(VisitorRegister).filter(VisitorRegister.id == uuid.UUID(payload.visitor_register_id)).first()
            except ValueError:
                vis = None
        if vis:
            visitor_id = vis.id
            office_id = office_id or (str(vis.office_id) if vis.office_id else None)
            dept_id = dept_id or (str(vis.department_id) if vis.department_id else None)
            dept_name = dept_name or vis.concerned_department

    grievance = Grievance(
        grievance_code=code,
        visitor_register_id=visitor_id,
        office_id=office_id,
        department_id=dept_id,
        concerned_department=dept_name,
        citizen_name=payload.citizen_name.strip(),
        citizen_phone=payload.citizen_phone.strip(),
        submission_mode=payload.submission_mode,
        gist_category=payload.gist_category.strip(),
        gist_summary=payload.gist_summary.strip(),
        full_narrative=payload.full_narrative,
        status="open",
        recorded_by_id=current_user.id if current_user else None,
        recorded_by_name=current_user.full_name_ne if current_user else "नागरिक सहायता कक्ष",
    )
    db.add(grievance)
    db.commit()
    db.refresh(grievance)

    log_audit_event(
        db=db,
        user_id=str(current_user.id) if current_user else None,
        username=current_user.username if current_user else "staff",
        user_role=current_user.role if current_user else "reception_staff",
        action="GRIEVANCE_CREATED",
        entity_type="grievance",
        entity_id=str(grievance.id),
        details={
            "code": code,
            "gist_category": grievance.gist_category,
            "submission_mode": grievance.submission_mode,
        }
    )

    return {
        "success": True,
        "grievance": {
            "id": str(grievance.id),
            "grievance_code": grievance.grievance_code,
            "gist_category": grievance.gist_category,
            "status": grievance.status,
        },
        "message": f"गुनासो नं. {code} सफलतापूर्वक दर्ता भयो।"
    }


@router.patch("/{id}")
def update_grievance(
    id: str,
    payload: GrievanceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_manage_grievances"]))
):
    g = db.query(Grievance).filter((Grievance.id == id) | (Grievance.grievance_code == id)).first()
    if not g:
        raise HTTPException(status_code=404, detail="गुनासो फेला परेन।")
    if not can_access_record(
        db,
        current_user,
        office_id=g.office_id,
        department_id=g.department_id,
        dept_name=g.concerned_department,
        allow_grievance_handlers=True,
    ):
        raise HTTPException(status_code=403, detail="तपाईंलाई यो गुनासो अद्यावधिक गर्ने अनुमति छैन।")

    if payload.status is not None:
        g.status = payload.status
    if payload.office_justification is not None:
        g.office_justification = payload.office_justification
    if payload.resolution_notes is not None:
        g.resolution_notes = payload.resolution_notes
    if payload.gist_category is not None:
        g.gist_category = payload.gist_category
    if payload.gist_summary is not None:
        g.gist_summary = payload.gist_summary

    g.reviewed_by_id = current_user.id
    g.reviewed_by_name = current_user.full_name_ne
    g.reviewed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(g)

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="GRIEVANCE_UPDATED",
        entity_type="grievance",
        entity_id=str(g.id),
        details={"code": g.grievance_code, "status": g.status, "justification": g.office_justification}
    )

    return {"success": True, "grievance": {"id": str(g.id), "status": g.status}, "message": "गुनासो अद्यावधिक गरियो।"}
