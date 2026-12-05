from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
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
from app.models.request import Request as CaseRequest, RequestStatusHistory, RequestUpdate
from app.models.grievance import Attachment
from app.models.user import User
from app.models.office import Office
from app.schemas.request import RequestCreate, RequestMilestoneUpdate, RequestUpdateSchema
from app.api.v1.deps import get_current_user
from app.services.audit_service import log_audit_event

router = APIRouter()


@router.get("/")
def list_requests(
    status: Optional[str] = Query(None),
    department_id: Optional[str] = Query(None),
    office_id: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(CaseRequest)

    accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
    if accessible_offices is not None:
        if current_user and current_user.role == "super_admin":
            query = query.filter(or_(CaseRequest.office_id.in_(accessible_offices), CaseRequest.office_id == None))
        else:
            query = query.filter(or_(CaseRequest.office_id.in_(accessible_offices), CaseRequest.office_id == None))

    if current_user and not has_permission(current_user, "can_view_all_departments"):
        if has_permission(current_user, "can_view_own_department") and current_user.department_id:
            dept_tree = get_accessible_department_tree(db, current_user.department_id)
            dept_ids = [d.id for d in dept_tree]
            query = query.filter(CaseRequest.department_id.in_(dept_ids))

    if office_id:
        if not is_office_accessible(db, current_user, office_id, allow_null_office=False):
            raise HTTPException(status_code=403, detail="तपाईंको अधिकार क्षेत्र बाहिरको कार्यालय हो।")
        query = query.filter(CaseRequest.office_id == office_id)
    if status and status != 'all':
        query = query.filter(CaseRequest.status == status)
    if department_id:
        query = query.filter(CaseRequest.department_id == department_id)
    if search and search.strip():
        term = f"%{escape_like(search.strip())}%"
        query = query.filter(
            (CaseRequest.case_id.ilike(term, escape="\\")) |
            (CaseRequest.title.ilike(term, escape="\\")) |
            (CaseRequest.citizen_name.ilike(term, escape="\\")) |
            (CaseRequest.description.ilike(term, escape="\\"))
        )

    cases = query.order_by(CaseRequest.created_at.desc()).all()
    offices_by_id = {str(o.id): o for o in db.query(Office).all()}

    results = []
    for c in cases:
        dept_name = c.department.name_ne if c.department else "तोकिएको छैन"
        officer_name = c.assigned_officer.full_name_ne if c.assigned_officer else "तोकिएको छैन"
        off = offices_by_id.get(str(c.office_id)) if c.office_id else None

        results.append({
            "id": str(c.id),
            "case_id": c.case_id,
            "title": c.title,
            "citizen_name": c.citizen_name,
            "citizen_phone": c.citizen_phone,
            "description": c.description,
            "category": c.category,
            "priority": c.priority,
            "status": c.status,
            "office_id": str(c.office_id) if c.office_id else None,
            "office_name": off.name_ne if off else None,
            "department_id": str(c.department_id) if c.department_id else None,
            "department_name": dept_name,
            "assigned_officer_id": str(c.assigned_officer_id) if c.assigned_officer_id else None,
            "assigned_officer_name": officer_name,
            "registration_date_bs": c.registration_date_bs,
            "expected_completion_date": str(c.expected_completion_date) if c.expected_completion_date else None,
            "resolution_details": c.resolution_details,
            "created_at": c.created_at.isoformat() if c.created_at else None
        })

    return {"requests": results, "total": len(results)}


@router.get("/{id}")
def get_case_request(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    case = None
    if "-" in id and len(id) > 10 and not id.startswith("POL-"):
        case = db.query(CaseRequest).filter(CaseRequest.id == id).first()
    else:
        case = db.query(CaseRequest).filter(CaseRequest.case_id == id).first()

    if not case:
        raise HTTPException(status_code=404, detail="केस फेला परेन।")
    if not can_access_record(db, current_user, office_id=case.office_id, department_id=case.department_id):
        raise HTTPException(status_code=403, detail="तपाईंलाई यो केस विवरण हेर्ने वा अद्यावधिक गर्ने अनुमति छैन।")

    dept_name = case.department.name_ne if case.department else "तोकिएको छैन"
    officer_name = case.assigned_officer.full_name_ne if case.assigned_officer else "तोकिएको छैन"

    histories = []
    for h in case.status_history:
        changer_name = h.changed_by.full_name_ne if h.changed_by else "सिस्टम"
        histories.append({
            "id": str(h.id),
            "old_status": h.old_status,
            "new_status": h.new_status,
            "justification": h.justification,
            "changed_by": changer_name,
            "changed_at": h.changed_at.isoformat() if h.changed_at else None
        })

    updates = []
    for u in case.updates:
        updates.append({
            "id": str(u.id),
            "milestone": u.milestone,
            "description": u.description,
            "department_name": u.department_name,
            "next_action": u.next_action,
            "created_at": u.created_at.isoformat() if u.created_at else None
        })

    attachments = db.query(Attachment).filter(Attachment.request_id == case.id).all()

    return {
        "id": str(case.id),
        "case_id": case.case_id,
        "title": case.title,
        "citizen_name": case.citizen_name,
        "citizen_phone": case.citizen_phone,
        "description": case.description,
        "category": case.category,
        "priority": case.priority,
        "status": case.status,
        "department_id": str(case.department_id) if case.department_id else None,
        "department_name": dept_name,
        "assigned_officer_id": str(case.assigned_officer_id) if case.assigned_officer_id else None,
        "assigned_officer_name": officer_name,
        "registration_date_bs": case.registration_date_bs,
        "expected_completion_date": str(case.expected_completion_date) if case.expected_completion_date else None,
        "resolution_details": case.resolution_details,
        "created_at": case.created_at.isoformat() if case.created_at else None,
        "history": histories,
        "updates": updates,
        "attachments": [
            {
                "id": str(a.id),
                "original_filename": a.original_filename,
                "document_category": a.document_category,
                "file_size": a.file_size,
            }
            for a in attachments
        ],
    }


@router.post("/", status_code=201)
def create_case_request(
    payload: RequestCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    count = db.query(CaseRequest).count()
    case_id = f"POL-{datetime.now().year}-{count + 1001:04d}"

    case = CaseRequest(
        case_id=case_id,
        office_id=current_user.office_id if current_user and current_user.office_id else None,
        citizen_name=payload.citizen_name,
        citizen_phone=payload.citizen_phone,
        title=payload.title,
        description=payload.description,
        category=payload.category,
        priority=payload.priority,
        status="registered",
        department_id=payload.department_id,
        assigned_officer_id=payload.assigned_officer_id,
        registration_date_bs=payload.registration_date_bs or "२०८१।०५।३०",
        expected_completion_date=payload.expected_completion_date
    )

    db.add(case)
    db.commit()
    db.refresh(case)

    hist = RequestStatusHistory(
        request_id=case.id,
        old_status=None,
        new_status="registered",
        justification="नागरिक सहायता कक्षबाट उजुरी दर्ता",
        changed_by_id=current_user.id if current_user else None
    )
    db.add(hist)
    db.commit()

    log_audit_event(
        db=db,
        user_id=str(current_user.id) if current_user else None,
        username=current_user.username if current_user else "reception",
        user_role=current_user.role if current_user else "reception_staff",
        action="CASE_REGISTERED",
        entity_type="request",
        entity_id=str(case.id),
        details={"case_id": case.case_id, "title": case.title}
    )

    return {"success": True, "case_id": case.case_id, "id": str(case.id)}


@router.patch("/{id}")
def update_case_request(
    id: str,
    payload: RequestUpdateSchema,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    case = None
    if "-" in id and len(id) > 10 and not id.startswith("POL-"):
        case = db.query(CaseRequest).filter(CaseRequest.id == id).first()
    else:
        case = db.query(CaseRequest).filter(CaseRequest.case_id == id).first()

    if not case:
        raise HTTPException(status_code=404, detail="केस फेला परेन।")
    if not can_access_record(db, current_user, office_id=case.office_id, department_id=case.department_id):
        raise HTTPException(status_code=403, detail="तपाईंलाई यो केस विवरण हेर्ने वा अद्यावधिक गर्ने अनुमति छैन।")

    old_status = case.status
    changed = False

    if payload.title is not None:
        case.title = payload.title
        changed = True
    if payload.description is not None:
        case.description = payload.description
        changed = True
    if payload.priority is not None:
        case.priority = payload.priority
        changed = True
    if payload.department_id is not None:
        case.department_id = payload.department_id
        changed = True
    if payload.assigned_officer_id is not None:
        case.assigned_officer_id = payload.assigned_officer_id
        changed = True
    if payload.resolution_details is not None:
        case.resolution_details = payload.resolution_details
        changed = True
    if payload.expected_completion_date is not None:
        case.expected_completion_date = payload.expected_completion_date
        changed = True

    if payload.status is not None and payload.status != old_status:
        case.status = payload.status
        if payload.status in ["resolved", "closed"]:
            case.closed_at = datetime.now(timezone.utc)

        hist = RequestStatusHistory(
            request_id=case.id,
            old_status=old_status,
            new_status=payload.status,
            justification=payload.justification or f"केस स्थिति {old_status} बाट {payload.status} मा परिवर्तन",
            changed_by_id=current_user.id if current_user else None
        )
        db.add(hist)
        changed = True

    if changed:
        db.commit()
        db.refresh(case)

        log_audit_event(
            db=db,
            user_id=str(current_user.id) if current_user else None,
            username=current_user.username if current_user else "officer",
            user_role=current_user.role if current_user else "department_officer",
            action="CASE_UPDATED",
            entity_type="request",
            entity_id=str(case.id),
            details={
                "case_id": case.case_id,
                "old_status": old_status,
                "new_status": case.status,
                "justification": payload.justification
            }
        )

    return {
        "success": True,
        "case_id": case.case_id,
        "status": case.status,
        "message": f"केस {case.case_id} सफलतापूर्वक अद्यावधिक गरियो।"
    }


@router.post("/{id}/milestones")
def add_case_milestone(
    id: str,
    payload: RequestMilestoneUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    case = None
    if "-" in id and len(id) > 10 and not id.startswith("POL-"):
        case = db.query(CaseRequest).filter(CaseRequest.id == id).first()
    else:
        case = db.query(CaseRequest).filter(CaseRequest.case_id == id).first()

    if not case:
        raise HTTPException(status_code=404, detail="केस फेला परेन।")
    if not can_access_record(db, current_user, office_id=case.office_id, department_id=case.department_id):
        raise HTTPException(status_code=403, detail="तपाईंलाई यो केस विवरण हेर्ने वा अद्यावधिक गर्ने अनुमति छैन।")

    update_entry = RequestUpdate(
        request_id=case.id,
        milestone=payload.milestone,
        description=payload.description,
        officer_id=current_user.id if current_user else None,
        department_name=case.department.name_ne if case.department else "अनुसन्धान शाखा",
        next_action=payload.next_action
    )
    db.add(update_entry)
    db.commit()
    db.refresh(update_entry)

    log_audit_event(
        db=db,
        user_id=str(current_user.id) if current_user else None,
        username=current_user.username if current_user else "officer",
        user_role=current_user.role if current_user else "department_officer",
        action="MILESTONE_ADDED",
        entity_type="request",
        entity_id=str(case.id),
        details={"case_id": case.case_id, "milestone": payload.milestone}
    )

    return {
        "success": True,
        "milestone_id": str(update_entry.id),
        "message": "प्रगति चरण सफलतापूर्वक अभिलेख गरियो।"
    }
