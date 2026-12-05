import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.core.database import get_db
from app.core.permissions import get_accessible_office_ids, get_nepal_today, is_office_accessible
from app.models.visitor import VisitorRegister, CorrectionRequest
from app.models.department import Department
from app.models.office import Office
from app.models.user import User
from app.schemas.visitor import CorrectionRequestCreate, CorrectionReviewSchema, CorrectionApplySchema
from app.api.v1.deps import get_current_user, require_permissions
from app.services.audit_service import log_audit_event

router = APIRouter()

ALLOWED_CORRECTION_FIELDS = {
    "visitor_name",
    "address",
    "mobile_number",
    "vehicle_used",
    "work_description",
    "arrival_date_bs",
    "arrival_time",
    "departure_time",
    "concerned_department",
    "concerned_officer",
    "work_status",
    "delay_reason",
    "follow_up_date_bs",
    "follow_up_progress",
    "remarks",
    "outcome_category",
    "ineligible_reason",
}


@router.get("/")
def list_correction_requests(
    status: Optional[str] = Query(None),
    visitor_register_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(CorrectionRequest)
    accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
    if accessible_offices is not None:
        if current_user and current_user.role == "super_admin":
            query = query.filter(or_(CorrectionRequest.office_id.in_(accessible_offices), CorrectionRequest.office_id == None))
        else:
            query = query.filter(or_(CorrectionRequest.office_id.in_(accessible_offices), CorrectionRequest.office_id == None))

    if status and status != "all":
        query = query.filter(CorrectionRequest.status == status)
    if visitor_register_id:
        query = query.filter(CorrectionRequest.visitor_register_id == visitor_register_id)

    rows = query.order_by(CorrectionRequest.created_at.desc()).all()
    visitors_by_id = {str(v.id): v for v in db.query(VisitorRegister).all()}
    offices_by_id = {str(o.id): o for o in db.query(Office).all()}

    results = []
    for c in rows:
        vis = visitors_by_id.get(str(c.visitor_register_id))
        off = offices_by_id.get(str(c.office_id)) if c.office_id else None
        results.append({
            "id": str(c.id),
            "visitor_register_id": str(c.visitor_register_id),
            "visitor_sn": vis.sn if vis else None,
            "visitor_name": vis.visitor_name if vis else "-",
            "office_id": str(c.office_id) if c.office_id else None,
            "office_name": off.name_ne if off else None,
            "requested_by_name": c.requested_by_name,
            "requested_by_role": c.requested_by_role,
            "old_values": c.old_values or {},
            "proposed_changes": c.proposed_changes or {},
            "reason": c.reason,
            "status": c.status,
            "approved_by_name": c.approved_by_name,
            "approved_by_designation": c.approved_by_designation,
            "approval_remarks": c.approval_remarks,
            "approved_at": c.approved_at.isoformat() if c.approved_at else None,
            "applied_by_name": c.applied_by_name,
            "applied_at": c.applied_at.isoformat() if c.applied_at else None,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        })

    return {"corrections": results, "total": len(results)}


@router.post("/", status_code=201)
def create_correction_request(
    payload: CorrectionRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_request_correction"]))
):
    if not payload.reason or len(payload.reason.strip()) < 3:
        raise HTTPException(status_code=400, detail="संशोधनको स्पष्ट कारण उल्लेख गर्नुहोस्।")

    entry = None
    if payload.visitor_register_id.isdigit():
        entry = db.query(VisitorRegister).filter(VisitorRegister.sn == int(payload.visitor_register_id)).first()
    else:
        try:
            uid = uuid.UUID(payload.visitor_register_id)
            entry = db.query(VisitorRegister).filter(VisitorRegister.id == uid).first()
        except ValueError:
            entry = None

    if not entry:
        raise HTTPException(status_code=404, detail="सम्बन्धित दर्ता अभिलेख फेला परेन।")
    if not is_office_accessible(db, current_user, entry.office_id):
        raise HTTPException(status_code=403, detail="तपाईंको अधिकार क्षेत्र बाहिरको अभिलेखमा संशोधन अनुरोध गर्न मिल्दैन।")

    cleaned_changes = {}
    old_values = {}
    for k, v in payload.proposed_changes.items():
        if k in ALLOWED_CORRECTION_FIELDS and v is not None:
            current_val = getattr(entry, k, None)
            if str(current_val or "") != str(v):
                cleaned_changes[k] = v
                old_values[k] = current_val

    if not cleaned_changes:
        raise HTTPException(status_code=400, detail="कुनै परिवर्तन गरिएको विवरण फेला परेन।")

    corr = CorrectionRequest(
        visitor_register_id=entry.id,
        office_id=entry.office_id or (current_user.office_id if current_user else None),
        requested_by_id=current_user.id if current_user else None,
        requested_by_name=current_user.full_name_ne if current_user else "प्रणाली प्रयोगकर्ता",
        requested_by_role=current_user.role if current_user else "reception_staff",
        old_values=old_values,
        proposed_changes=cleaned_changes,
        reason=payload.reason.strip(),
        status="pending",
    )
    db.add(corr)
    db.commit()
    db.refresh(corr)

    log_audit_event(
        db=db,
        user_id=str(current_user.id) if current_user else None,
        username=current_user.username if current_user else "staff",
        user_role=current_user.role if current_user else "reception_staff",
        action="CORRECTION_REQUESTED",
        entity_type="correction_request",
        entity_id=str(corr.id),
        details={
            "sn": entry.sn,
            "reason": corr.reason,
            "fields": list(cleaned_changes.keys()),
        }
    )

    return {
        "success": True,
        "correction_id": str(corr.id),
        "status": corr.status,
        "message": f"दर्ता क्र.सं. {entry.sn} को संशोधन अनुरोध कार्यालय प्रमुखको स्वीकृतिका लागि पठाइयो।"
    }


@router.post("/{id}/review")
def review_correction_request(
    id: str,
    payload: CorrectionReviewSchema,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_approve_correction"]))
):
    corr = db.query(CorrectionRequest).filter(CorrectionRequest.id == id).first()
    if not corr:
        raise HTTPException(status_code=404, detail="संशोधन अनुरोध फेला परेन।")
    if not is_office_accessible(db, current_user, corr.office_id):
        raise HTTPException(status_code=403, detail="यो संशोधन अनुरोध तपाईंको अधिकार क्षेत्र बाहिर छ।")
    if (
        current_user.role != "super_admin"
        and corr.requested_by_id
        and str(corr.requested_by_id) == str(current_user.id)
    ):
        raise HTTPException(
            status_code=403,
            detail="आफैँले पठाएको संशोधन अनुरोध आफैँले स्वीकृत गर्न मिल्दैन (Self-approval is not permitted).",
        )
    if corr.status != "pending":
        raise HTTPException(status_code=400, detail="यो अनुरोध पहिले नै निर्णय भइसकेको छ।")
    if payload.decision not in ["approved", "rejected"]:
        raise HTTPException(status_code=400, detail="निर्णय approved वा rejected हुनुपर्छ।")

    corr.status = payload.decision
    corr.approved_by_id = current_user.id
    corr.approved_by_name = current_user.full_name_ne
    corr.approved_by_designation = current_user.rank_designation
    corr.approval_remarks = payload.approval_remarks or (
        "कार्यालय प्रमुखबाट संशोधन स्वीकृत" if payload.decision == "approved" else "संशोधन अस्वीकृत"
    )
    corr.approved_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(corr)

    entry = db.query(VisitorRegister).filter(VisitorRegister.id == corr.visitor_register_id).first()
    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="CORRECTION_APPROVED" if payload.decision == "approved" else "CORRECTION_REJECTED",
        entity_type="correction_request",
        entity_id=str(corr.id),
        details={
            "sn": entry.sn if entry else None,
            "reason": corr.reason,
            "approved_by": current_user.full_name_ne,
            "approval_remarks": corr.approval_remarks,
        }
    )

    return {
        "success": True,
        "status": corr.status,
        "message": "संशोधन अनुरोध स्वीकृत गरियो। अब IT/प्रशासकले अन्तिम अद्यावधिक लागू गर्न सक्नुहुन्छ।"
        if payload.decision == "approved"
        else "संशोधन अनुरोध अस्वीकृत गरियो।"
    }


@router.post("/{id}/apply")
def apply_correction_request(
    id: str,
    payload: Optional[CorrectionApplySchema] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_apply_approved_correction"]))
):
    corr = db.query(CorrectionRequest).filter(CorrectionRequest.id == id).first()
    if not corr:
        raise HTTPException(status_code=404, detail="संशोधन अनुरोध फेला परेन।")
    if not is_office_accessible(db, current_user, corr.office_id):
        raise HTTPException(status_code=403, detail="यो संशोधन अनुरोध तपाईंको अधिकार क्षेत्र बाहिर छ।")
    if corr.status != "approved":
        raise HTTPException(
            status_code=400,
            detail="अथोरिटी (कार्यालय प्रमुख) बाट स्वीकृत नभएसम्म अन्तिम संशोधन लागू गर्न मिल्दैन।"
        )

    entry = db.query(VisitorRegister).filter(VisitorRegister.id == corr.visitor_register_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="दर्ता अभिलेख फेला परेन।")

    for field, new_val in (corr.proposed_changes or {}).items():
        if field in ALLOWED_CORRECTION_FIELDS:
            setattr(entry, field, new_val)

    if "concerned_department" in (corr.proposed_changes or {}):
        matched_dept = db.query(Department).filter(
            Department.name_ne.ilike(f"%{entry.concerned_department.split('(')[0].strip()}%")
        ).first()
        if matched_dept:
            entry.department_id = matched_dept.id

    if entry.work_status == "काम भएको":
        entry.outcome_category = "completed"
        if not entry.actual_completion_date_ad:
            entry.actual_completion_date_ad = get_nepal_today()
            entry.completed_at = datetime.now(timezone.utc)

    corr.status = "applied"
    corr.applied_by_id = current_user.id
    corr.applied_by_name = current_user.full_name_ne
    corr.applied_at = datetime.now(timezone.utc)
    if payload and payload.apply_notes:
        corr.approval_remarks = f"{corr.approval_remarks or ''} | लागू कैफियत: {payload.apply_notes}".strip(" |")

    db.commit()
    db.refresh(entry)
    db.refresh(corr)

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="CORRECTION_APPLIED",
        entity_type="visitor_register",
        entity_id=str(entry.id),
        details={
            "sn": entry.sn,
            "correction_id": str(corr.id),
            "approved_by": corr.approved_by_name,
            "approved_by_designation": corr.approved_by_designation,
            "reason": corr.reason,
            "old_values": corr.old_values,
            "new_values": corr.proposed_changes,
        }
    )

    return {
        "success": True,
        "status": "applied",
        "message": f"क्र.सं. {entry.sn} मा स्वीकृत अन्तिम संशोधन सफलतापूर्वक लागू गरियो।"
    }
