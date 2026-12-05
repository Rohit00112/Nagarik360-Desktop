import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.core.database import get_db
from app.core.permissions import (
    can_access_record,
    get_accessible_office_ids,
    get_accessible_department_tree,
    has_permission,
    is_office_accessible,
)
from app.models.feedback import CitizenFeedback
from app.models.visitor import VisitorRegister
from app.models.office import Office
from app.models.user import User
from app.schemas.feedback import FeedbackCreate, FeedbackActionUpdate
from app.api.v1.deps import get_current_user
from app.services.ai_service import analyze_feedback_sentiment
from app.services.audit_service import log_audit_event

router = APIRouter()

FEEDBACK_CATEGORIES = [
    {"code": "सेवा गुणस्तर", "label_ne": "सेवा गुणस्तर (Service Quality)", "label_en": "Service Quality"},
    {"code": "समयपालना", "label_ne": "समयपालना तथा छिटो सेवा (Timeliness)", "label_en": "Timeliness & Speed"},
    {"code": "प्रहरी व्यवहार", "label_ne": "प्रहरी व्यवहार तथा सहजीकरण (Staff Conduct)", "label_en": "Staff Behavior & Courtesy"},
    {"code": "प्रक्रिया स्पष्टता", "label_ne": "प्रक्रिया तथा कागजात जानकारी (Process Clarity)", "label_en": "Process & Documentation Clarity"},
    {"code": "सुधार सुझाव", "label_ne": "सुधारका लागि सुझाव (Improvement Suggestion)", "label_en": "Improvement Suggestion"},
]


def _normalize_work_fields(work_status: Optional[str], work_progress_pct: Optional[int], default_status: str = "not_started", default_pct: int = 0) -> tuple[str, int]:
    status = work_status if work_status in {"not_started", "in_progress", "completed"} else default_status
    pct = default_pct if work_progress_pct is None else max(0, min(100, int(work_progress_pct)))

    if work_status == "completed" and work_progress_pct is None:
        pct = 100
    elif work_status == "not_started" and work_progress_pct is None:
        pct = 0
    elif work_status == "in_progress" and (work_progress_pct is None or pct in (0, 100)):
        pct = 50
    elif work_progress_pct is not None and work_status is None:
        status = "completed" if pct == 100 else ("in_progress" if pct > 0 else "not_started")

    return status, pct


def _serialize_feedback(f: CitizenFeedback, offices_map: dict, visitors_map: dict) -> dict:
    off = offices_map.get(str(f.office_id)) if f.office_id else None
    vis = visitors_map.get(str(f.visitor_register_id)) if f.visitor_register_id else None
    return {
        "id": str(f.id),
        "feedback_code": f.feedback_code,
        "visitor_register_id": str(f.visitor_register_id) if f.visitor_register_id else None,
        "visitor_sn": vis.sn if vis else None,
        "linked_case_status": vis.work_status if vis else None,
        "linked_case_outcome": vis.outcome_category if vis else None,
        "office_id": str(f.office_id) if f.office_id else None,
        "office_name": off.name_ne if off else None,
        "department_id": str(f.department_id) if f.department_id else None,
        "concerned_department": f.concerned_department,
        "citizen_name": f.citizen_name,
        "citizen_phone": f.citizen_phone,
        "rating": f.rating,
        "satisfaction_level": f.satisfaction_level,
        "service_speed": f.service_speed,
        "staff_behavior": f.staff_behavior,
        "feedback_category": f.feedback_category,
        "comments": f.comments,
        "ai_sentiment": f.ai_sentiment,
        "ai_topics": f.ai_topics or [],
        "validity_status": f.validity_status or "pending_review",
        "validity_reason": f.validity_reason,
        "validated_by_name": f.validated_by_name,
        "validated_at": f.validated_at.isoformat() if f.validated_at else None,
        "work_status": f.work_status or "not_started",
        "work_progress_pct": f.work_progress_pct if f.work_progress_pct is not None else 0,
        "action_taken": f.action_taken,
        "recorded_by_name": f.recorded_by_name,
        "created_at": f.created_at.isoformat() if f.created_at else None,
    }


@router.get("/")
def list_feedback(
    sentiment: Optional[str] = Query(None),
    validity_status: Optional[str] = Query(None),
    visitor_register_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(CitizenFeedback)
    accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
    if accessible_offices is not None:
        query = query.filter(or_(CitizenFeedback.office_id.in_(accessible_offices), CitizenFeedback.office_id == None))

    if current_user and not has_permission(current_user, "can_view_all_departments") and not has_permission(current_user, "can_manage_grievances"):
        if has_permission(current_user, "can_view_own_department") and current_user.department_id:
            dept_tree = get_accessible_department_tree(db, current_user.department_id)
            dept_ids = [d.id for d in dept_tree]
            query = query.filter(CitizenFeedback.department_id.in_(dept_ids))

    all_scoped = query.order_by(CitizenFeedback.created_at.desc()).all()

    filtered = all_scoped
    if sentiment and sentiment != "all":
        filtered = [f for f in filtered if f.ai_sentiment == sentiment]
    if validity_status and validity_status != "all":
        filtered = [f for f in filtered if (f.validity_status or "pending_review") == validity_status]
    if visitor_register_id:
        filtered = [f for f in filtered if str(f.visitor_register_id) == visitor_register_id]

    offices_map = {str(o.id): o for o in db.query(Office).all()}
    visitors_map = {str(v.id): v for v in db.query(VisitorRegister).all()}

    items = [_serialize_feedback(f, offices_map, visitors_map) for f in filtered]
    avg_rating = round(sum(f.rating for f in all_scoped) / len(all_scoped), 2) if all_scoped else 0.0

    valid_rows = [f for f in all_scoped if f.validity_status == "valid"]
    invalid_rows = [f for f in all_scoped if f.validity_status == "invalid"]
    pending_review_rows = [f for f in all_scoped if (f.validity_status or "pending_review") == "pending_review"]
    valid_avg_pct = (
        int(round(sum((f.work_progress_pct or 0) for f in valid_rows) / len(valid_rows)))
        if valid_rows
        else 0
    )

    return {
        "feedbacks": items,
        "total": len(items),
        "avg_rating": avg_rating,
        "valid_count": len(valid_rows),
        "invalid_count": len(invalid_rows),
        "pending_review_count": len(pending_review_rows),
        "valid_avg_work_progress_pct": valid_avg_pct,
        "valid_completed_count": sum(1 for f in valid_rows if f.work_status == "completed" or (f.work_progress_pct or 0) >= 100),
        "valid_in_progress_count": sum(1 for f in valid_rows if f.work_status == "in_progress" and 0 < (f.work_progress_pct or 0) < 100),
        "valid_not_started_count": sum(1 for f in valid_rows if (f.work_status or "not_started") == "not_started" and (f.work_progress_pct or 0) == 0),
        "categories": FEEDBACK_CATEGORIES,
    }


@router.post("/", status_code=201)
def create_feedback(
    payload: FeedbackCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not payload.comments.strip():
        raise HTTPException(status_code=400, detail="प्रतिक्रिया विवरण अनिवार्य छ।")

    visitor_id = None
    vis = None
    if payload.office_id and not is_office_accessible(db, current_user, payload.office_id, allow_null_office=False):
        raise HTTPException(status_code=403, detail="अधिकार क्षेत्र बाहिरको कार्यालयमा प्रतिक्रिया दर्ता गर्न मिल्दैन।")
    office_id = payload.office_id or (str(current_user.office_id) if current_user and current_user.office_id else None)
    dept_id = payload.department_id
    dept_name = payload.concerned_department

    if payload.visitor_register_id:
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

    satisfaction = payload.satisfaction_level
    if not satisfaction:
        satisfaction = "satisfied" if payload.rating >= 4 else ("dissatisfied" if payload.rating <= 2 else "neutral")

    ai_eval = analyze_feedback_sentiment(
        rating=payload.rating,
        satisfaction_level=satisfaction,
        service_speed=payload.service_speed,
        staff_behavior=payload.staff_behavior,
        comments=payload.comments,
    )

    validity = payload.validity_status if payload.validity_status in {"valid", "invalid", "pending_review"} else None
    if not validity:
        validity = "valid" if vis is not None else "pending_review"

    validity_reason = (payload.validity_reason or "").strip() or (
        f"दर्ता क्र.सं. {vis.sn} सँग प्रमाणित सेवाग्राही प्रतिक्रिया।" if vis is not None else "दर्ता नं. प्रमाणीकरण समीक्षा बाँकी।"
    )

    default_work_status = "not_started"
    default_work_pct = 0
    if validity == "valid" and ai_eval["sentiment"] == "positive" and vis is not None and vis.work_status == "काम भएको":
        default_work_status = "completed"
        default_work_pct = 100

    work_status, work_pct = _normalize_work_fields(
        payload.work_status,
        payload.work_progress_pct,
        default_status=default_work_status,
        default_pct=default_work_pct,
    )

    count = db.query(CitizenFeedback).count()
    code = f"FB-{datetime.now().year}-{count + 101:04d}"

    fb = CitizenFeedback(
        feedback_code=code,
        visitor_register_id=visitor_id,
        office_id=office_id,
        department_id=dept_id,
        concerned_department=dept_name,
        citizen_name=payload.citizen_name.strip(),
        citizen_phone=payload.citizen_phone.strip() if payload.citizen_phone else None,
        rating=payload.rating,
        satisfaction_level=satisfaction,
        service_speed=payload.service_speed,
        staff_behavior=payload.staff_behavior,
        feedback_category=payload.feedback_category,
        comments=payload.comments.strip(),
        ai_sentiment=ai_eval["sentiment"],
        ai_topics=ai_eval["topics"],
        validity_status=validity,
        validity_reason=validity_reason,
        validated_by_id=current_user.id if (current_user and validity in {"valid", "invalid"}) else None,
        validated_by_name=current_user.full_name_ne if (current_user and validity in {"valid", "invalid"}) else None,
        validated_at=datetime.now(timezone.utc) if validity in {"valid", "invalid"} else None,
        work_status=work_status,
        work_progress_pct=work_pct,
        recorded_by_id=current_user.id if current_user else None,
        recorded_by_name=current_user.full_name_ne if current_user else "नागरिक सहायता कक्ष",
    )
    db.add(fb)
    db.commit()
    db.refresh(fb)

    log_audit_event(
        db=db,
        user_id=str(current_user.id) if current_user else None,
        username=current_user.username if current_user else "staff",
        user_role=current_user.role if current_user else "reception_staff",
        action="LOG_FEEDBACK",
        entity_type="citizen_feedback",
        entity_id=str(fb.id),
        details={"code": code, "rating": fb.rating, "sentiment": fb.ai_sentiment, "validity": validity},
    )

    offices_map = {str(o.id): o for o in db.query(Office).all()}
    visitors_map = {str(v.id): v for v in db.query(VisitorRegister).all()}
    return {
        "success": True,
        "feedback": _serialize_feedback(fb, offices_map, visitors_map),
        "message": f"नागरिक प्रतिक्रिया ({code}) सफलतापूर्वक अभिलेख गरियो।",
    }


@router.patch("/{feedback_id}")
def update_feedback_action(
    feedback_id: str,
    payload: FeedbackActionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    fb = db.query(CitizenFeedback).filter(CitizenFeedback.id == feedback_id).first()
    if not fb:
        raise HTTPException(status_code=404, detail="प्रतिक्रिया फेला परेन")
    if current_user.role != "super_admin" and not (
        has_permission(current_user, "can_manage_grievances")
        or has_permission(current_user, "can_update_followup")
    ):
        raise HTTPException(status_code=403, detail="प्रतिक्रिया प्रमाणीकरण वा अद्यावधिक गर्ने अनुमति छैन।")
    if not can_access_record(
        db,
        current_user,
        office_id=fb.office_id,
        department_id=fb.department_id,
        dept_name=fb.concerned_department,
        allow_grievance_handlers=True,
    ):
        raise HTTPException(status_code=403, detail="तपाईंको अधिकार क्षेत्र बाहिरको प्रतिक्रिया सम्पादन गर्न मिल्दैन।")

    if payload.action_taken is not None:
        fb.action_taken = payload.action_taken.strip()
        if payload.work_status is None and payload.work_progress_pct is None and fb.work_progress_pct == 0 and fb.action_taken:
            fb.work_status = "in_progress"
            fb.work_progress_pct = 50

    if payload.validity_status in {"valid", "invalid", "pending_review"}:
        fb.validity_status = payload.validity_status
        fb.validated_by_id = current_user.id if current_user else None
        fb.validated_by_name = current_user.full_name_ne if current_user else "अधिकृत"
        fb.validated_at = datetime.now(timezone.utc)

    if payload.validity_reason is not None:
        fb.validity_reason = payload.validity_reason.strip()

    if payload.work_status is not None or payload.work_progress_pct is not None:
        wk_status, wk_pct = _normalize_work_fields(
            payload.work_status,
            payload.work_progress_pct,
            default_status=fb.work_status or "not_started",
            default_pct=fb.work_progress_pct or 0,
        )
        fb.work_status = wk_status
        fb.work_progress_pct = wk_pct

    db.commit()
    db.refresh(fb)

    log_audit_event(
        db=db,
        user_id=str(current_user.id) if current_user else None,
        username=current_user.username if current_user else "staff",
        user_role=current_user.role if current_user else "super_admin",
        action="FEEDBACK_ACTION",
        entity_type="citizen_feedback",
        entity_id=str(fb.id),
        details={
            "code": fb.feedback_code,
            "validity_status": fb.validity_status,
            "work_status": fb.work_status,
            "work_progress_pct": fb.work_progress_pct,
            "action_taken": fb.action_taken,
        },
    )
    offices_map = {str(o.id): o for o in db.query(Office).all()}
    visitors_map = {str(v.id): v for v in db.query(VisitorRegister).all()}
    return {"success": True, "feedback": _serialize_feedback(fb, offices_map, visitors_map)}
