import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from app.core.database import get_db
from app.core.security import compute_qr_verification_tag, escape_like
from app.core.permissions import (
    get_nepal_today,
    has_permission,
    is_office_accessible,
    is_same_day_entry,
    get_accessible_office_ids,
    get_accessible_department_tree,
)
from app.models.visitor import VisitorRegister, VisitorFollowUpLog, CorrectionRequest
from app.models.department import Department
from app.models.office import Office
from app.models.grievance import Grievance, Attachment
from app.models.feedback import CitizenFeedback
from app.models.user import User
from app.schemas.visitor import VisitorRegisterCreate, VisitorRegisterUpdate, VisitorFollowUpCreate
from app.api.v1.deps import get_current_user, require_permissions
from app.services.ai_service import analyze_case_progress
from app.services.audit_service import log_audit_event

router = APIRouter()

CORE_REGISTRATION_FIELDS = {
    "visitor_name",
    "address",
    "mobile_number",
    "vehicle_used",
    "work_description",
    "arrival_date_bs",
    "arrival_time",
    "concerned_department",
    "concerned_officer",
    "department_id",
}

NEPALI_DIGIT_MAP = str.maketrans("०१२३४५६७८९", "0123456789")
ASCII_TO_NEPALI_MAP = str.maketrans("0123456789", "०१२३४५६७८९")


def normalize_digits(val: str) -> str:
    return (val or "").translate(NEPALI_DIGIT_MAP).strip()


def to_nepali_digits_str(val: str) -> str:
    return (val or "").translate(ASCII_TO_NEPALI_MAP).strip()


def normalize_bs_date_iso(bs_raw: Optional[str]) -> Optional[str]:
    """Convert BS strings like '२०८३।०८।१२' or '2083/8/2' into sortable '2083-08-12'."""
    if not bs_raw:
        return None
    ascii_str = normalize_digits(bs_raw)
    for sep in ("।", "/", ".", " "):
        ascii_str = ascii_str.replace(sep, "-")
    parts = [p for p in ascii_str.split("-") if p.isdigit()]
    if len(parts) != 3:
        return None
    y, m, d = int(parts[0]), int(parts[1]), int(parts[2])
    if y < 2000 or m < 1 or m > 12 or d < 1 or d > 32:
        return None
    return f"{y:04d}-{m:02d}-{d:02d}"


def derive_fiscal_year_bs(bs_raw: Optional[str]) -> str:
    """Nepali Fiscal Year starts on Shrawan 1 (month 4): e.g. 2083-04..2084-03 -> '2083/84'."""
    iso = normalize_bs_date_iso(bs_raw)
    if not iso:
        return "2083/84"
    parts = iso.split("-")
    year, month = int(parts[0]), int(parts[1])
    start_year = year if month >= 4 else year - 1
    end_short = (start_year + 1) % 100
    return f"{start_year}/{end_short:02d}"


def build_registration_code(office: Optional[Office], fiscal_year_bs: str, sn: int) -> str:
    prefix = (office.code if office and office.code else "NP").upper().replace("DIST-", "").replace("AREA-", "")[:8]
    fy_compact = fiscal_year_bs.replace("/", "")
    return f"{prefix}-{fy_compact}-{sn:04d}"


def apply_visitor_scope(query, db: Session, current_user: Optional[User], requested_office_id: Optional[str] = None):
    accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
    if accessible_offices is not None:
        if requested_office_id:
            try:
                req_uuid = uuid.UUID(requested_office_id)
            except ValueError:
                raise HTTPException(status_code=400, detail="अवैध कार्यालय आईडी")
            if req_uuid not in accessible_offices:
                raise HTTPException(status_code=403, detail="तपाईंलाई यो कार्यालयको विवरण हेर्ने अनुमति छैन।")
            query = query.filter(VisitorRegister.office_id == req_uuid)
        else:
            if current_user and current_user.role == "super_admin":
                query = query.filter(or_(VisitorRegister.office_id.in_(accessible_offices), VisitorRegister.office_id == None))
            else:
                query = query.filter(VisitorRegister.office_id.in_(accessible_offices))
    elif requested_office_id:
        query = query.filter(VisitorRegister.office_id == requested_office_id)

    # Department-level scoping for non-office-wide users
    if current_user and not has_permission(current_user, "can_view_all_departments"):
        if has_permission(current_user, "can_view_own_department") and current_user.department_id:
            dept_tree = get_accessible_department_tree(db, current_user.department_id)
            dept_ids = [d.id for d in dept_tree]
            dept_names = [d.name_ne for d in dept_tree if d.name_ne]
            conditions = [VisitorRegister.department_id.in_(dept_ids)]
            for name in dept_names:
                conditions.append(VisitorRegister.concerned_department.ilike(f"%{name}%"))
            query = query.filter(or_(*conditions))
        else:
            query = query.filter(VisitorRegister.id == None)

    return query


def resolve_visitor_by_id_or_sn(db: Session, id_str: str) -> Optional[VisitorRegister]:
    if id_str.isdigit():
        return db.query(VisitorRegister).filter(VisitorRegister.sn == int(id_str)).first()
    try:
        uid = uuid.UUID(id_str)
        return db.query(VisitorRegister).filter(VisitorRegister.id == uid).first()
    except ValueError:
        return None


def compute_delay_days(entry: VisitorRegister, db: Optional[Session] = None) -> int:
    today = get_nepal_today()
    ref_date = entry.expected_completion_date_ad or entry.registered_date_ad
    if entry.root_visit_id and entry.root_visit_id != entry.id and db is not None:
        root_row = db.query(VisitorRegister).filter(VisitorRegister.id == entry.root_visit_id).first()
        if root_row:
            ref_date = root_row.expected_completion_date_ad or root_row.registered_date_ad or ref_date
    if not ref_date:
        return entry.delay_days or 0
    end_date = entry.actual_completion_date_ad or today
    diff = (end_date - ref_date).days
    return max(0, diff)


def serialize_visitor(
    db: Session,
    r: VisitorRegister,
    current_user: Optional[User],
    offices_map: dict,
    att_counts: dict,
    griev_counts: dict,
    corr_map: dict
) -> dict:
    same_day = is_same_day_entry(r)
    can_direct_edit = bool(
        same_day
        and current_user
        and (current_user.role == "super_admin" or has_permission(current_user, "can_edit_same_day"))
    )
    can_log_followup = bool(
        current_user
        and has_permission(current_user, "can_update_followup")
        and r.work_status != "काम भएको"
        and r.outcome_category != "ineligible_closed"
    )
    office = offices_map.get(str(r.office_id)) if r.office_id else None
    corr_info = corr_map.get(str(r.id), {"pending": 0, "applied": 0, "latest_applied": None})

    live_delay = r.delay_days or 0
    if r.work_status != "काम भएको" and r.outcome_category != "ineligible_closed":
        live_delay = compute_delay_days(r, db)

    fy_bs = r.fiscal_year_bs or derive_fiscal_year_bs(r.arrival_date_bs)
    reg_code = r.registration_code or build_registration_code(office, fy_bs, r.sn)

    return {
        "id": str(r.id),
        "sn": r.sn,
        "fiscal_year_bs": fy_bs,
        "registration_code": reg_code,
        "qr_verification_tag": compute_qr_verification_tag(str(r.id), reg_code, r.sn),
        "arrival_date_bs": r.arrival_date_bs,
        "arrival_time": r.arrival_time,
        "departure_time": r.departure_time,
        "visitor_name": r.visitor_name,
        "address": r.address,
        "mobile_number": r.mobile_number,
        "vehicle_used": r.vehicle_used or "-",
        "work_description": r.work_description,
        "concerned_department": r.concerned_department,
        "concerned_officer": r.concerned_officer or "-",
        "work_status": r.work_status,
        "delay_reason": r.delay_reason or "-",
        "follow_up_date_bs": r.follow_up_date_bs or "-",
        "follow_up_progress": r.follow_up_progress or "-",
        "remarks": r.remarks or "-",
        "office_id": str(r.office_id) if r.office_id else None,
        "office_name": office.name_ne if office else None,
        "department_id": str(r.department_id) if r.department_id else None,
        "created_by_id": str(r.created_by_id) if r.created_by_id else None,
        "registered_date_ad": r.registered_date_ad.isoformat() if r.registered_date_ad else None,
        "outcome_category": r.outcome_category or "completed",
        "ineligible_reason": r.ineligible_reason,
        "gate_action": r.gate_action or "none",
        "workflow_type": r.workflow_type or "general_service",
        "expected_days": r.expected_days,
        "expected_completion_date_ad": r.expected_completion_date_ad.isoformat() if r.expected_completion_date_ad else None,
        "actual_completion_date_ad": r.actual_completion_date_ad.isoformat() if r.actual_completion_date_ad else None,
        "completed_at": r.completed_at.isoformat() if r.completed_at else None,
        "delay_days": live_delay,
        "parent_visit_id": str(r.parent_visit_id) if r.parent_visit_id else None,
        "root_visit_id": str(r.root_visit_id) if r.root_visit_id else None,
        "visit_sequence": r.visit_sequence or 1,
        "is_repeat_visit": bool(r.is_repeat_visit),
        "is_same_day": same_day,
        "can_direct_edit": can_direct_edit,
        "can_log_followup": can_log_followup,
        "attachment_count": att_counts.get(str(r.id), 0),
        "grievance_count": griev_counts.get(str(r.id), 0),
        "pending_correction_count": corr_info["pending"],
        "applied_correction_count": corr_info["applied"],
        "latest_approved_correction": corr_info["latest_applied"],
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


@router.get("/")
def get_visitor_register(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    office_id: Optional[str] = Query(None),
    outcome_category: Optional[str] = Query(None),
    repeat_only: Optional[bool] = Query(False),
    fiscal_year_bs: Optional[str] = Query(None),
    date_from_bs: Optional[str] = Query(None),
    date_to_bs: Optional[str] = Query(None),
    due_today_bs: Optional[str] = Query(None),
    overdue_only: Optional[bool] = Query(False),
    page: Optional[int] = Query(None, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    scoped_base = apply_visitor_scope(db.query(VisitorRegister), db, current_user, office_id)

    total = scoped_base.count()
    done = scoped_base.filter(VisitorRegister.work_status == "काम भएको").count()
    not_done = scoped_base.filter(VisitorRegister.work_status == "काम नभएको").count()
    in_progress = scoped_base.filter(VisitorRegister.work_status == "प्रक्रियामा").count()
    on_premises = scoped_base.filter(
        or_(VisitorRegister.departure_time == None, VisitorRegister.departure_time == "-", VisitorRegister.departure_time == "")
    ).count()
    ineligible_closed = scoped_base.filter(VisitorRegister.outcome_category == "ineligible_closed").count()
    repeat_visits = scoped_base.filter(VisitorRegister.is_repeat_visit == True).count()
    immediate_returns = scoped_base.filter(VisitorRegister.gate_action == "immediate_return").count()

    query = scoped_base
    if search and search.strip():
        raw_term = search.strip()
        norm_term = normalize_digits(raw_term)
        nep_term = to_nepali_digits_str(raw_term)
        term = f"%{escape_like(raw_term)}%"
        norm_like = f"%{escape_like(norm_term)}%"
        nep_like = f"%{escape_like(nep_term)}%"
        query = query.filter(
            or_(
                VisitorRegister.visitor_name.ilike(term, escape="\\"),
                VisitorRegister.mobile_number.ilike(term, escape="\\"),
                VisitorRegister.mobile_number.ilike(norm_like, escape="\\"),
                VisitorRegister.mobile_number.ilike(nep_like, escape="\\"),
                VisitorRegister.address.ilike(term, escape="\\"),
                VisitorRegister.work_description.ilike(term, escape="\\"),
                VisitorRegister.concerned_officer.ilike(term, escape="\\"),
                VisitorRegister.concerned_department.ilike(term, escape="\\"),
            )
        )

    if status and status.strip():
        query = query.filter(VisitorRegister.work_status == status.strip())
    if department and department.strip():
        query = query.filter(VisitorRegister.concerned_department.ilike(f"%{escape_like(department.strip())}%", escape="\\"))
    if outcome_category and outcome_category.strip():
        query = query.filter(VisitorRegister.outcome_category == outcome_category.strip())
    if repeat_only:
        query = query.filter(VisitorRegister.is_repeat_visit == True)  # noqa: E712
    if fiscal_year_bs and fiscal_year_bs.strip():
        fy_clean = fiscal_year_bs.strip()
        query = query.filter(VisitorRegister.fiscal_year_bs == fy_clean)
    if due_today_bs and due_today_bs.strip():
        query = query.filter(
            VisitorRegister.follow_up_date_bs == due_today_bs.strip(),
            VisitorRegister.work_status != "काम भएको",
            VisitorRegister.outcome_category != "ineligible_closed",
        )
    if overdue_only:
        today_ad = get_nepal_today()
        query = query.filter(
            VisitorRegister.work_status != "काम भएको",
            VisitorRegister.outcome_category != "ineligible_closed",
            VisitorRegister.expected_completion_date_ad != None,  # noqa: E711
            VisitorRegister.expected_completion_date_ad < today_ad,
        )

    all_ordered = query.order_by(VisitorRegister.sn.desc()).all()

    # Optional BS date-range filtering (handles both Devanagari and ASCII BS strings accurately)
    from_iso = normalize_bs_date_iso(date_from_bs)
    to_iso = normalize_bs_date_iso(date_to_bs)
    if from_iso or to_iso:
        filtered_rows = []
        for row in all_ordered:
            row_iso = normalize_bs_date_iso(row.arrival_date_bs)
            if not row_iso:
                continue
            if from_iso and row_iso < from_iso:
                continue
            if to_iso and row_iso > to_iso:
                continue
            filtered_rows.append(row)
        all_ordered = filtered_rows

    filtered_total = len(all_ordered)
    if page is not None:
        start_idx = (page - 1) * page_size
        records = all_ordered[start_idx : start_idx + page_size]
    else:
        records = all_ordered

    offices_map = {str(o.id): o for o in db.query(Office).all()}
    record_ids = [r.id for r in records]

    att_counts: dict = {}
    griev_counts: dict = {}
    corr_map: dict = {}

    if record_ids:
        att_rows = (
            db.query(Attachment.visitor_register_id, func.count(Attachment.id))
            .filter(Attachment.visitor_register_id.in_(record_ids))
            .group_by(Attachment.visitor_register_id)
            .all()
        )
        att_counts = {str(vid): cnt for vid, cnt in att_rows}

        griev_rows = (
            db.query(Grievance.visitor_register_id, func.count(Grievance.id))
            .filter(Grievance.visitor_register_id.in_(record_ids))
            .group_by(Grievance.visitor_register_id)
            .all()
        )
        griev_counts = {str(vid): cnt for vid, cnt in griev_rows}

        corr_rows = (
            db.query(CorrectionRequest)
            .filter(CorrectionRequest.visitor_register_id.in_(record_ids))
            .order_by(CorrectionRequest.applied_at.desc())
            .all()
        )
        for c in corr_rows:
            vid = str(c.visitor_register_id)
            entry = corr_map.setdefault(vid, {"pending": 0, "applied": 0, "latest_applied": None})
            if c.status == "pending":
                entry["pending"] += 1
            elif c.status == "applied":
                entry["applied"] += 1
                if not entry["latest_applied"]:
                    entry["latest_applied"] = {
                        "id": str(c.id),
                        "reason": c.reason,
                        "approved_by_name": c.approved_by_name,
                        "approved_by_designation": c.approved_by_designation,
                        "applied_by_name": c.applied_by_name,
                        "applied_at": c.applied_at.isoformat() if c.applied_at else None,
                    }

    results = [serialize_visitor(db, r, current_user, offices_map, att_counts, griev_counts, corr_map) for r in records]

    total_pages = max(1, (filtered_total + page_size - 1) // page_size) if page is not None else 1
    return {
        "records": results,
        "total": total,
        "filtered_total": filtered_total,
        "page": page or 1,
        "page_size": page_size if page is not None else filtered_total,
        "total_pages": total_pages,
        "stats": {
            "total": total,
            "done": done,
            "notDone": not_done,
            "inProgress": in_progress,
            "onPremises": on_premises,
            "ineligibleClosed": ineligible_closed,
            "repeatVisits": repeat_visits,
            "immediateGateReturns": immediate_returns,
        },
    }


@router.get("/lookup-previous")
def lookup_previous_visitors(
    mobile: Optional[str] = Query(None),
    name: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Detect prior visits by phone number or name so returning citizens can be linked as repeat follow-ups."""
    if not (mobile and mobile.strip()) and not (name and name.strip()):
        return {"matches": []}

    query = apply_visitor_scope(db.query(VisitorRegister), db, current_user)
    conditions = []
    if mobile and len(mobile.strip()) >= 3:
        norm = escape_like(normalize_digits(mobile))
        nep = escape_like(to_nepali_digits_str(mobile))
        conditions.append(VisitorRegister.mobile_number.ilike(f"%{norm}%", escape="\\"))
        conditions.append(VisitorRegister.mobile_number.ilike(f"%{nep}%", escape="\\"))
    if name and len(name.strip()) >= 2:
        safe_name = escape_like(name.strip())
        conditions.append(VisitorRegister.visitor_name.ilike(f"%{safe_name}%", escape="\\"))

    if not conditions:
        return {"matches": []}

    matches = query.filter(or_(*conditions)).order_by(VisitorRegister.sn.desc()).limit(10).all()
    return {
        "matches": [
            {
                "id": str(m.id),
                "sn": m.sn,
                "visitor_name": m.visitor_name,
                "address": m.address,
                "mobile_number": m.mobile_number,
                "arrival_date_bs": m.arrival_date_bs,
                "work_description": m.work_description,
                "concerned_department": m.concerned_department,
                "concerned_officer": m.concerned_officer,
                "work_status": m.work_status,
                "outcome_category": m.outcome_category,
                "delay_reason": m.delay_reason,
                "follow_up_date_bs": m.follow_up_date_bs,
                "root_visit_id": str(m.root_visit_id) if m.root_visit_id else str(m.id),
                "visit_sequence": m.visit_sequence or 1,
            }
            for m in matches
        ]
    }


@router.post("/", status_code=201)
def create_register_entry(
    payload: VisitorRegisterCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_register_visitor"]))
):
    # Fiscal-year & office-scoped serial number + human-readable registration code
    arrival_date_bs = payload.arrival_date_bs or "२०८३।०८।१२"
    fy_bs = derive_fiscal_year_bs(arrival_date_bs)
    office_id = payload.office_id or (str(current_user.office_id) if current_user and current_user.office_id else None)
    if payload.office_id and not is_office_accessible(db, current_user, payload.office_id, allow_null_office=False):
        raise HTTPException(status_code=403, detail="तपाईंको अधिकार क्षेत्र बाहिरको कार्यालयमा दर्ता गर्न मिल्दैन।")
    office_obj = None
    if office_id:
        try:
            office_obj = db.query(Office).filter(Office.id == uuid.UUID(str(office_id))).first()
        except ValueError:
            office_obj = None

    sn_query = db.query(func.max(VisitorRegister.sn))
    if office_obj is not None:
        fy_count = db.query(func.count(VisitorRegister.id)).filter(
            VisitorRegister.office_id == office_obj.id,
            VisitorRegister.fiscal_year_bs == fy_bs,
        ).scalar() or 0
        if fy_count > 0:
            max_sn = (
                sn_query.filter(
                    VisitorRegister.office_id == office_obj.id,
                    VisitorRegister.fiscal_year_bs == fy_bs,
                ).scalar()
                or 0
            )
        else:
            # Fallback to existing office/global max when legacy rows have null fiscal_year_bs
            max_sn = sn_query.scalar() or 0
    else:
        max_sn = sn_query.scalar() or 0
    next_sn = max_sn + 1
    registration_code = build_registration_code(office_obj, fy_bs, next_sn)

    now = datetime.now()
    hrs = now.hour
    time_str = f"{hrs - 12 if hrs > 12 else (12 if hrs == 0 else hrs)}:{now.minute:02d} {'pm' if hrs >= 12 else 'am'}"
    arrival_time = payload.arrival_time or time_str

    reg_date = payload.registered_date_ad or get_nepal_today()

    # Determine outcome_category & validation
    work_status = payload.work_status or "काम भएको"
    outcome_category = payload.outcome_category
    if not outcome_category:
        if work_status == "काम भएको":
            outcome_category = "completed"
        elif work_status == "प्रक्रियामा":
            outcome_category = "in_progress"
        else:
            outcome_category = "legitimate_pending"

    if outcome_category == "ineligible_closed":
        if not payload.ineligible_reason or not payload.ineligible_reason.strip():
            raise HTTPException(
                status_code=400,
                detail="नहुनुपर्ने काम भनी बन्द गर्दा कारण अनिवार्य उल्लेख गर्नुपर्छ।"
            )
        work_status = "काम नभएको"
        delay_reason = payload.ineligible_reason.strip()
    else:
        delay_reason = payload.delay_reason or "-"

    # Resolve department
    dept_id = payload.department_id
    if not dept_id and payload.concerned_department:
        matched_dept = db.query(Department).filter(
            Department.name_ne.ilike(f"%{payload.concerned_department.split('(')[0].strip()}%")
        ).first()
        if matched_dept:
            dept_id = str(matched_dept.id)

    # Handle repeat-visit linking
    parent_visit_id = None
    root_visit_id = None
    visit_sequence = 1
    is_repeat_visit = False
    expected_completion_date_ad = None
    if payload.expected_days and payload.expected_days > 0:
        expected_completion_date_ad = reg_date + timedelta(days=payload.expected_days)

    if payload.parent_visit_id:
        parent = resolve_visitor_by_id_or_sn(db, payload.parent_visit_id)
        if not parent:
            raise HTTPException(status_code=404, detail="पहिलेको दर्ता अभिलेख फेला परेन।")
        parent_visit_id = parent.id
        root_visit_id = parent.root_visit_id or parent.id
        max_seq = db.query(func.max(VisitorRegister.visit_sequence)).filter(
            or_(VisitorRegister.root_visit_id == root_visit_id, VisitorRegister.id == root_visit_id)
        ).scalar() or 1
        visit_sequence = max_seq + 1
        is_repeat_visit = True

    completed_at = None
    actual_completion_date_ad = None
    delay_days = 0
    if outcome_category == "completed" or work_status == "काम भएको":
        completed_at = datetime.now(timezone.utc)
        actual_completion_date_ad = get_nepal_today()
        if parent_visit_id:
            root_entry = db.query(VisitorRegister).filter(VisitorRegister.id == root_visit_id).first()
            if root_entry:
                ref_date = root_entry.expected_completion_date_ad or root_entry.registered_date_ad
                if ref_date:
                    delay_days = max(0, (actual_completion_date_ad - ref_date).days)

    entry = VisitorRegister(
        sn=next_sn,
        fiscal_year_bs=fy_bs,
        registration_code=registration_code,
        arrival_date_bs=arrival_date_bs,
        arrival_time=arrival_time,
        departure_time=payload.departure_time,
        visitor_name=payload.visitor_name.strip(),
        address=payload.address.strip(),
        mobile_number=payload.mobile_number.strip(),
        vehicle_used=payload.vehicle_used or "-",
        work_description=payload.work_description.strip(),
        concerned_department=payload.concerned_department.strip(),
        concerned_officer=payload.concerned_officer or "-",
        work_status=work_status,
        delay_reason=delay_reason,
        follow_up_date_bs=payload.follow_up_date_bs or "-",
        follow_up_progress=payload.follow_up_progress or "-",
        remarks=payload.remarks or "-",
        office_id=office_id,
        department_id=dept_id,
        created_by_id=current_user.id if current_user else None,
        registered_date_ad=reg_date,
        outcome_category=outcome_category,
        ineligible_reason=payload.ineligible_reason,
        gate_action=payload.gate_action or "none",
        workflow_type=payload.workflow_type or "general_service",
        expected_days=payload.expected_days,
        expected_completion_date_ad=expected_completion_date_ad,
        actual_completion_date_ad=actual_completion_date_ad,
        completed_at=completed_at,
        delay_days=delay_days,
        parent_visit_id=parent_visit_id,
        root_visit_id=root_visit_id,
        visit_sequence=visit_sequence,
        is_repeat_visit=is_repeat_visit,
    )

    db.add(entry)
    db.commit()
    db.refresh(entry)

    # Set self as root if first visit or create initial stage log for multi-step/gate-return cases
    if not entry.root_visit_id:
        entry.root_visit_id = entry.id
        db.commit()

    if entry.gate_action == "immediate_return" or entry.workflow_type in ["jaheri_darta", "muchulka_field", "investigation"] or entry.is_repeat_visit:
        stage_label = (
            "गेटबाट तत्काल फिर्ता समन्वय" if entry.gate_action == "immediate_return"
            else ("पुनः फलो-अप आगमन" if entry.is_repeat_visit else f"प्रारम्भिक चरण ({entry.workflow_type})")
        )
        init_log = VisitorFollowUpLog(
            visitor_register_id=entry.id,
            stage_name=stage_label,
            notes=entry.follow_up_progress if entry.follow_up_progress and entry.follow_up_progress != "-" else entry.work_description,
            outcome_status=entry.work_status,
            next_follow_up_date_bs=entry.follow_up_date_bs,
            delay_days_snapshot=entry.delay_days,
            logged_by_id=current_user.id if current_user else None,
            logged_by_name=current_user.full_name_ne if current_user else "नागरिक सहायता कक्ष",
        )
        db.add(init_log)
        db.commit()

    log_audit_event(
        db=db,
        user_id=str(current_user.id) if current_user else None,
        username=current_user.username if current_user else "reception",
        user_role=current_user.role if current_user else "reception_staff",
        action="REGISTER_ENTRY_CREATED",
        entity_type="visitor_register",
        entity_id=str(entry.id),
        details={
            "sn": next_sn,
            "visitor_name": entry.visitor_name,
            "mobile": entry.mobile_number,
            "outcome_category": entry.outcome_category,
            "is_repeat_visit": entry.is_repeat_visit,
        }
    )

    offices_map = {str(office_obj.id): office_obj} if office_obj else {}
    serialized_entry = serialize_visitor(db, entry, current_user, offices_map, {}, {}, {})

    return {
        "success": True,
        "record": serialized_entry,
        "entry": serialized_entry,
        "message": f"क्र.सं. {next_sn} मा सेवाग्राही {entry.visitor_name} को दर्ता सम्पन्न भयो।"
    }


@router.get("/{id}")
def get_register_entry(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    entry = resolve_visitor_by_id_or_sn(db, id)
    if not entry:
        raise HTTPException(status_code=404, detail="दर्ता फेला परेन।")

    # Enforce office/dept access on single-record fetch
    scoped = apply_visitor_scope(db.query(VisitorRegister).filter(VisitorRegister.id == entry.id), db, current_user).first()
    if not scoped:
        raise HTTPException(status_code=403, detail="तपाईंलाई यो दर्ता विवरण हेर्ने अनुमति छैन।")

    offices_map = {str(o.id): o for o in db.query(Office).all()}
    att_rows = db.query(Attachment).filter(Attachment.visitor_register_id == entry.id).order_by(Attachment.created_at.desc()).all()
    griev_rows = db.query(Grievance).filter(Grievance.visitor_register_id == entry.id).order_by(Grievance.created_at.desc()).all()
    followup_rows = db.query(VisitorFollowUpLog).filter(VisitorFollowUpLog.visitor_register_id == entry.id).order_by(VisitorFollowUpLog.created_at.asc()).all()
    corr_rows = db.query(CorrectionRequest).filter(CorrectionRequest.visitor_register_id == entry.id).order_by(CorrectionRequest.created_at.desc()).all()

    chain_rows = []
    if entry.root_visit_id:
        chain_rows = db.query(VisitorRegister).filter(
            or_(VisitorRegister.root_visit_id == entry.root_visit_id, VisitorRegister.id == entry.root_visit_id)
        ).order_by(VisitorRegister.visit_sequence.asc(), VisitorRegister.sn.asc()).all()

    corr_map = {
        str(entry.id): {
            "pending": sum(1 for c in corr_rows if c.status == "pending"),
            "applied": sum(1 for c in corr_rows if c.status == "applied"),
            "latest_applied": next(
                (
                    {
                        "id": str(c.id),
                        "reason": c.reason,
                        "approved_by_name": c.approved_by_name,
                        "approved_by_designation": c.approved_by_designation,
                        "applied_by_name": c.applied_by_name,
                        "applied_at": c.applied_at.isoformat() if c.applied_at else None,
                    }
                    for c in corr_rows if c.status == "applied"
                ),
                None,
            ),
        }
    }

    data = serialize_visitor(
        db,
        entry,
        current_user,
        offices_map,
        {str(entry.id): len(att_rows)},
        {str(entry.id): len(griev_rows)},
        corr_map,
    )

    data["followup_logs"] = [
        {
            "id": str(f.id),
            "stage_name": f.stage_name,
            "notes": f.notes,
            "outcome_status": f.outcome_status,
            "next_follow_up_date_bs": f.next_follow_up_date_bs,
            "delay_days_snapshot": f.delay_days_snapshot,
            "logged_by_name": f.logged_by_name,
            "created_at": f.created_at.isoformat() if f.created_at else None,
        }
        for f in followup_rows
    ]
    data["repeat_chain"] = [
        {
            "id": str(ch.id),
            "sn": ch.sn,
            "visit_sequence": ch.visit_sequence or 1,
            "arrival_date_bs": ch.arrival_date_bs,
            "work_status": ch.work_status,
            "outcome_category": ch.outcome_category,
            "delay_days": ch.delay_days or 0,
            "follow_up_progress": ch.follow_up_progress,
        }
        for ch in chain_rows
    ]
    data["attachments"] = [
        {
            "id": str(a.id),
            "original_filename": a.original_filename,
            "content_type": a.content_type,
            "file_size": a.file_size,
            "document_category": a.document_category,
            "notes": a.notes,
            "uploaded_by_name": a.uploaded_by_name,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a in att_rows
    ]
    data["grievances"] = [
        {
            "id": str(g.id),
            "grievance_code": g.grievance_code,
            "submission_mode": g.submission_mode,
            "gist_category": g.gist_category,
            "gist_summary": g.gist_summary,
            "status": g.status,
            "office_justification": g.office_justification,
            "created_at": g.created_at.isoformat() if g.created_at else None,
        }
        for g in griev_rows
    ]
    data["correction_requests"] = [
        {
            "id": str(c.id),
            "requested_by_name": c.requested_by_name,
            "old_values": c.old_values,
            "proposed_changes": c.proposed_changes,
            "reason": c.reason,
            "status": c.status,
            "approved_by_name": c.approved_by_name,
            "approved_by_designation": c.approved_by_designation,
            "approval_remarks": c.approval_remarks,
            "applied_by_name": c.applied_by_name,
            "created_at": c.created_at.isoformat() if c.created_at else None,
            "approved_at": c.approved_at.isoformat() if c.approved_at else None,
            "applied_at": c.applied_at.isoformat() if c.applied_at else None,
        }
        for c in corr_rows
    ]
    feedback_rows = (
        db.query(CitizenFeedback)
        .filter(CitizenFeedback.visitor_register_id == entry.id)
        .order_by(CitizenFeedback.created_at.desc())
        .all()
    )
    data["feedbacks"] = [
        {
            "id": str(fb.id),
            "feedback_code": fb.feedback_code,
            "rating": fb.rating,
            "satisfaction_level": fb.satisfaction_level,
            "service_speed": fb.service_speed,
            "staff_behavior": fb.staff_behavior,
            "feedback_category": fb.feedback_category,
            "comments": fb.comments,
            "ai_sentiment": fb.ai_sentiment,
            "validity_status": fb.validity_status,
            "validity_reason": fb.validity_reason,
            "work_status": fb.work_status,
            "work_progress_pct": fb.work_progress_pct,
            "action_taken": fb.action_taken,
            "created_at": fb.created_at.isoformat() if fb.created_at else None,
        }
        for fb in feedback_rows
    ]
    data["progress_analysis"] = analyze_case_progress(
        entry=entry,
        followup_logs=followup_rows,
        attachment_count=len(att_rows),
        grievances=griev_rows,
        feedbacks=feedback_rows,
    )
    return data


@router.patch("/{id}")
def update_register_entry(
    id: str,
    payload: VisitorRegisterUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    entry = resolve_visitor_by_id_or_sn(db, id)
    if not entry:
        raise HTTPException(status_code=404, detail="दर्ता फेला परेन।")

    scoped_entry = apply_visitor_scope(
        db.query(VisitorRegister).filter(VisitorRegister.id == entry.id),
        db,
        current_user,
    ).first()
    if not scoped_entry:
        raise HTTPException(status_code=403, detail="तपाईंलाई यो दर्ता विवरण सम्पादन गर्ने अनुमति छैन।")

    provided_fields = {k for k, v in payload.model_dump(exclude_unset=True).items() if k != "checkout"}
    is_checkout_only = bool(payload.checkout) and len(provided_fields - {"departure_time"}) == 0

    if not is_checkout_only:
        touches_core = bool(provided_fields & CORE_REGISTRATION_FIELDS)
        same_day = is_same_day_entry(entry)
        already_finalized = (entry.work_status == "काम भएको" or entry.outcome_category == "ineligible_closed")

        if touches_core or (already_finalized and not same_day):
            if not same_day:
                raise HTTPException(
                    status_code=403,
                    detail="१ दिने प्रत्यक्ष सम्पादन अवधि समाप्त भइसकेको छ। परिवर्तनका लागि कार्यालय प्रमुखको स्वीकृति सहित संशोधन अनुरोध पठाउनुहोस्।"
                )
            if not (current_user and (current_user.role == "super_admin" or has_permission(current_user, "can_edit_same_day"))):
                raise HTTPException(status_code=403, detail="तपाईंलाई दर्ता विवरण सम्पादन गर्ने अनुमति छैन।")
        else:
            # Follow-up / outcome update on open case
            allowed_same_day = same_day and current_user and (current_user.role == "super_admin" or has_permission(current_user, "can_edit_same_day"))
            allowed_followup = current_user and (current_user.role == "super_admin" or has_permission(current_user, "can_update_followup"))
            if not (allowed_same_day or allowed_followup):
                raise HTTPException(status_code=403, detail="१ दिने प्रत्यक्ष सम्पादन अवधि समाप्त भइसकेको छ वा फलो-अप अनुमति छैन।")

    if payload.checkout and not payload.departure_time:
        now = datetime.now()
        hrs = now.hour
        entry.departure_time = f"{hrs - 12 if hrs > 12 else (12 if hrs == 0 else hrs)}:{now.minute:02d} {'pm' if hrs >= 12 else 'am'}"

    updatable = [
        "visitor_name", "address", "mobile_number", "vehicle_used", "work_description",
        "arrival_date_bs", "arrival_time", "departure_time", "work_status", "delay_reason",
        "follow_up_date_bs", "follow_up_progress", "remarks", "concerned_department",
        "concerned_officer", "department_id", "outcome_category", "ineligible_reason",
        "gate_action", "workflow_type", "expected_days"
    ]
    for field in updatable:
        val = getattr(payload, field)
        if val is not None:
            setattr(entry, field, val)

    if payload.outcome_category == "ineligible_closed":
        if not entry.ineligible_reason:
            raise HTTPException(status_code=400, detail="नहुनुपर्ने कामको कारण उल्लेख गर्नुहोस्।")
        entry.work_status = "काम नभएको"
        entry.delay_reason = entry.ineligible_reason
    elif entry.work_status == "काम भएको":
        entry.outcome_category = "completed"
        entry.actual_completion_date_ad = get_nepal_today()
        entry.completed_at = datetime.now(timezone.utc)
        entry.delay_days = compute_delay_days(entry)

    db.commit()
    db.refresh(entry)

    log_audit_event(
        db=db,
        user_id=str(current_user.id) if current_user else None,
        username=current_user.username if current_user else "officer",
        user_role=current_user.role if current_user else "department_officer",
        action="REGISTER_ENTRY_UPDATED",
        entity_type="visitor_register",
        entity_id=str(entry.id),
        details={
            "sn": entry.sn,
            "status": entry.work_status,
            "outcome_category": entry.outcome_category,
            "departure_time": entry.departure_time
        }
    )

    return {
        "success": True,
        "record": {
            "id": str(entry.id),
            "sn": entry.sn,
            "departure_time": entry.departure_time,
            "work_status": entry.work_status,
            "outcome_category": entry.outcome_category,
            "delay_reason": entry.delay_reason,
            "follow_up_progress": entry.follow_up_progress,
            "delay_days": entry.delay_days,
        },
        "message": "दर्ता विवरण सफलतापूर्वक अद्यावधिक गरियो।"
    }


@router.post("/{id}/followup")
def log_visitor_followup(
    id: str,
    payload: VisitorFollowUpCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_update_followup"]))
):
    entry = resolve_visitor_by_id_or_sn(db, id)
    if not entry:
        raise HTTPException(status_code=404, detail="दर्ता फेला परेन।")

    scoped_entry = apply_visitor_scope(
        db.query(VisitorRegister).filter(VisitorRegister.id == entry.id),
        db,
        current_user,
    ).first()
    if not scoped_entry:
        raise HTTPException(status_code=403, detail="तपाईंलाई यो केसमा फलो-अप थप्ने अनुमति छैन।")

    if entry.outcome_category == "ineligible_closed":
        raise HTTPException(status_code=400, detail="नहुनुपर्ने काम भनी बन्द गरिएको केसमा फलो-अप थप्न मिल्दैन।")

    entry.work_status = payload.outcome_status
    entry.follow_up_progress = payload.notes
    if payload.next_follow_up_date_bs is not None:
        entry.follow_up_date_bs = payload.next_follow_up_date_bs or "-"
    if payload.delay_reason is not None:
        entry.delay_reason = payload.delay_reason or "-"
    if payload.gate_action is not None:
        entry.gate_action = payload.gate_action

    if payload.outcome_category == "ineligible_closed":
        if not payload.ineligible_reason:
            raise HTTPException(status_code=400, detail="नहुनुपर्ने काम भनी बन्द गर्दा कारण आवश्यक छ।")
        entry.outcome_category = "ineligible_closed"
        entry.ineligible_reason = payload.ineligible_reason
        entry.delay_reason = payload.ineligible_reason
        entry.work_status = "काम नभएको"
    elif payload.outcome_status == "काम भएको":
        entry.outcome_category = "completed"
        entry.actual_completion_date_ad = get_nepal_today()
        entry.completed_at = datetime.now(timezone.utc)
        entry.delay_days = compute_delay_days(entry)
    elif payload.outcome_status == "प्रक्रियामा":
        entry.outcome_category = payload.outcome_category or "in_progress"
    else:
        entry.outcome_category = payload.outcome_category or "legitimate_pending"

    stage_log = VisitorFollowUpLog(
        visitor_register_id=entry.id,
        stage_name=payload.stage_name.strip(),
        notes=payload.notes.strip(),
        outcome_status=entry.work_status,
        next_follow_up_date_bs=entry.follow_up_date_bs,
        delay_days_snapshot=entry.delay_days or compute_delay_days(entry),
        logged_by_id=current_user.id,
        logged_by_name=current_user.full_name_ne,
    )
    db.add(stage_log)
    db.commit()
    db.refresh(entry)

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="FOLLOWUP_LOGGED",
        entity_type="visitor_register",
        entity_id=str(entry.id),
        details={"sn": entry.sn, "stage": payload.stage_name, "status": entry.work_status, "delay_days": entry.delay_days}
    )

    return {
        "success": True,
        "record": {
            "id": str(entry.id),
            "sn": entry.sn,
            "work_status": entry.work_status,
            "outcome_category": entry.outcome_category,
            "delay_days": entry.delay_days,
        },
        "message": "फलो-अप चरण सफलतापूर्वक अभिलेख गरियो।"
    }
