import uuid
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.request import Request as CaseRequest, RequestStatusHistory, RequestUpdate
from app.models.user import User
from app.models.department import Department
from app.schemas.request import RequestCreate, RequestStatusUpdate, RequestMilestoneUpdate
from app.api.v1.deps import get_current_user
from app.services.audit_service import log_audit_event

router = APIRouter()

@router.get("/")
def list_requests(
    status: Optional[str] = Query(None),
    department_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(CaseRequest)
    if status:
        query = query.filter(CaseRequest.status == status)
    if department_id:
        query = query.filter(CaseRequest.department_id == department_id)

    cases = query.order_by(CaseRequest.created_at.desc()).all()
    results = []
    for c in cases:
        dept_name = c.department.name_ne if c.department else "तोकिएको छैन"
        officer_name = c.assigned_officer.full_name_ne if c.assigned_officer else "तोकिएको छैन"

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
            "department_id": str(c.department_id) if c.department_id else None,
            "department_name": dept_name,
            "assigned_officer_id": str(c.assigned_officer_id) if c.assigned_officer_id else None,
            "assigned_officer_name": officer_name,
            "registration_date_bs": c.registration_date_bs,
            "expected_completion_date": str(c.expected_completion_date) if c.expected_completion_date else None,
            "created_at": c.created_at.isoformat() if c.created_at else None
        })

    return {"requests": results, "total": len(results)}

@router.post("/", status_code=201)
def create_case_request(payload: RequestCreate, request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    count = db.query(CaseRequest).count()
    case_id = f"POL-{datetime.now().year}-{count + 1001:04d}"

    case = CaseRequest(
        case_id=case_id,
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
