import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from app.core.database import get_db
from app.core.permissions import get_accessible_office_ids, get_accessible_department_tree, get_nepal_today, has_permission
from app.models.visitor import VisitorRegister, CorrectionRequest
from app.models.request import Request as CaseRequest
from app.models.department import Department
from app.models.office import Office
from app.models.grievance import Grievance
from app.models.user import User
from app.api.v1.deps import get_current_user

router = APIRouter()


@router.get("/badge-counts")
def get_sidebar_badge_counts(
    today_bs: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lightweight SQL COUNT endpoint for sidebar badges and SLA alert indicators."""
    accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)

    vis_query = db.query(func.count(VisitorRegister.id))
    griev_query = db.query(func.count(Grievance.id))
    corr_query = db.query(func.count(CorrectionRequest.id)).filter(CorrectionRequest.status == "pending")

    if accessible_offices is not None:
        if current_user.role == "super_admin":
            vis_query = vis_query.filter(
                or_(VisitorRegister.office_id.in_(accessible_offices), VisitorRegister.office_id == None)  # noqa: E711
            )
            griev_query = griev_query.filter(
                or_(Grievance.office_id.in_(accessible_offices), Grievance.office_id == None)  # noqa: E711
            )
        else:
            vis_query = vis_query.filter(VisitorRegister.office_id.in_(accessible_offices))
            griev_query = griev_query.filter(Grievance.office_id.in_(accessible_offices))
            corr_query = corr_query.filter(CorrectionRequest.office_id.in_(accessible_offices))

    active_pending_q = vis_query.filter(
        VisitorRegister.work_status.in_(["काम नभएको", "प्रक्रियामा"]),
        VisitorRegister.outcome_category != "ineligible_closed",
    )
    pending_followups = active_pending_q.scalar() or 0

    today_ad = get_nepal_today()
    overdue_cases = (
        active_pending_q.filter(
            VisitorRegister.expected_completion_date_ad != None,  # noqa: E711
            VisitorRegister.expected_completion_date_ad < today_ad,
        ).scalar()
        or 0
    )

    due_today_followups = 0
    if today_bs and today_bs.strip():
        clean_bs = today_bs.strip()
        due_today_followups = (
            active_pending_q.filter(VisitorRegister.follow_up_date_bs == clean_bs).scalar() or 0
        )

    open_grievances = griev_query.filter(Grievance.status.in_(["open", "under_review"])).scalar() or 0

    can_see_corr = (
        has_permission(current_user, "can_request_correction")
        or has_permission(current_user, "can_approve_correction")
        or has_permission(current_user, "can_apply_approved_correction")
    )
    pending_corrections = (corr_query.scalar() or 0) if can_see_corr else 0

    return {
        "pending_followups": pending_followups,
        "open_grievances": open_grievances,
        "pending_corrections": pending_corrections,
        "overdue_cases": overdue_cases,
        "due_today_followups": due_today_followups,
    }


@router.get("/summary")
def get_reports_summary(
    office_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)

    vis_query = db.query(VisitorRegister)
    case_query = db.query(CaseRequest)
    griev_query = db.query(Grievance)

    if accessible_offices is not None:
        if office_id:
            try:
                req_uid = uuid.UUID(office_id)
                if req_uid in accessible_offices:
                    vis_query = vis_query.filter(VisitorRegister.office_id == req_uid)
                    case_query = case_query.filter(CaseRequest.office_id == req_uid)
                    griev_query = griev_query.filter(Grievance.office_id == req_uid)
            except ValueError:
                pass
        else:
            if current_user and current_user.role == "super_admin":
                vis_query = vis_query.filter(or_(VisitorRegister.office_id.in_(accessible_offices), VisitorRegister.office_id == None))
                case_query = case_query.filter(or_(CaseRequest.office_id.in_(accessible_offices), CaseRequest.office_id == None))
                griev_query = griev_query.filter(or_(Grievance.office_id.in_(accessible_offices), Grievance.office_id == None))
            else:
                vis_query = vis_query.filter(VisitorRegister.office_id.in_(accessible_offices))
                case_query = case_query.filter(or_(CaseRequest.office_id.in_(accessible_offices), CaseRequest.office_id == None))
                griev_query = griev_query.filter(or_(Grievance.office_id.in_(accessible_offices), Grievance.office_id == None))

    if current_user and not has_permission(current_user, "can_view_all_departments"):
        if has_permission(current_user, "can_view_own_department") and current_user.department_id:
            dept_tree = get_accessible_department_tree(db, current_user.department_id)
            dept_ids = [d.id for d in dept_tree]
            dept_names = [d.name_ne for d in dept_tree]
            conditions = [VisitorRegister.department_id.in_(dept_ids)] + [
                VisitorRegister.concerned_department.ilike(f"%{n}%") for n in dept_names
            ]
            vis_query = vis_query.filter(or_(*conditions))
            case_query = case_query.filter(CaseRequest.department_id.in_(dept_ids))
            griev_query = griev_query.filter(Grievance.department_id.in_(dept_ids))

    all_vis = vis_query.all()
    total_visitors = len(all_vis)
    completed_visitors = sum(1 for v in all_vis if v.work_status == "काम भएको")
    delayed_visitors = sum(1 for v in all_vis if v.work_status == "काम नभएको")
    in_progress_visitors = sum(1 for v in all_vis if v.work_status == "प्रक्रियामा")
    on_premises = sum(1 for v in all_vis if not v.departure_time or v.departure_time in ["-", ""])

    ineligible_closed = sum(1 for v in all_vis if v.outcome_category == "ineligible_closed")
    legitimate_pending = sum(1 for v in all_vis if v.outcome_category == "legitimate_pending")
    repeat_visits = sum(1 for v in all_vis if v.is_repeat_visit)
    immediate_gate_returns = sum(1 for v in all_vis if v.gate_action == "immediate_return")

    # Average resolution days & delay days (real calculations from recorded dates/delay_days)
    resolution_durations = []
    delay_values = []
    for v in all_vis:
        if v.work_status == "काम भएको":
            if v.registered_date_ad and v.actual_completion_date_ad:
                days = max(0, (v.actual_completion_date_ad - v.registered_date_ad).days)
                resolution_durations.append(days)
            else:
                resolution_durations.append(v.delay_days or 0)
            if (v.delay_days or 0) > 0:
                delay_values.append(v.delay_days)

    avg_resolution_days = round(sum(resolution_durations) / len(resolution_durations), 2) if resolution_durations else 0.0
    avg_delay_days = round(sum(delay_values) / len(delay_values), 2) if delay_values else 0.0
    delayed_completions = len(delay_values)

    resolution_rate = round((completed_visitors / total_visitors * 100), 1) if total_visitors > 0 else 0.0

    # Cases
    all_cases = case_query.all()
    total_cases = len(all_cases)
    resolved_cases = sum(1 for c in all_cases if c.status in ["resolved", "closed"])
    pending_cases = sum(1 for c in all_cases if c.status in ["registered", "waiting_for_info", "on_hold"])
    in_progress_cases = sum(1 for c in all_cases if c.status == "in_progress")

    # Grievances gist breakdown
    all_griev = griev_query.all()
    grievance_by_gist: dict = {}
    for g in all_griev:
        grievance_by_gist[g.gist_category] = grievance_by_gist.get(g.gist_category, 0) + 1
    grievance_summary = {
        "total": len(all_griev),
        "open": sum(1 for g in all_griev if g.status in ["open", "under_review"]),
        "resolved": sum(1 for g in all_griev if g.status in ["resolved", "justified_closed"]),
        "by_gist": [{"gist": k, "count": v} for k, v in sorted(grievance_by_gist.items(), key=lambda x: x[1], reverse=True)]
    }

    # Departmental Breakdown
    departments = db.query(Department).filter(Department.is_active == True).all()
    dept_breakdown = []
    for d in departments:
        dept_vis = [v for v in all_vis if v.department_id == d.id or (d.name_ne and d.name_ne in (v.concerned_department or ""))]
        vis_count = len(dept_vis)
        vis_completed = sum(1 for v in dept_vis if v.work_status == "काम भएको")
        vis_delayed = sum(1 for v in dept_vis if v.work_status == "काम नभएको")
        vis_in_progress = sum(1 for v in dept_vis if v.work_status == "प्रक्रियामा")
        case_count = sum(1 for c in all_cases if c.department_id == d.id)
        officer_count = db.query(User).filter(User.department_id == d.id, User.is_active == True).count()
        dept_res_rate = round((vis_completed / vis_count * 100), 1) if vis_count > 0 else 100.0

        dept_breakdown.append({
            "id": str(d.id),
            "code": d.code,
            "name_ne": d.name_ne,
            "name_en": d.name_en,
            "total_visitors": vis_count,
            "completed": vis_completed,
            "delayed": vis_delayed,
            "in_progress": vis_in_progress,
            "total_cases": case_count,
            "officer_count": officer_count,
            "resolution_rate": dept_res_rate
        })
    dept_breakdown.sort(key=lambda x: x["total_visitors"], reverse=True)

    # Delay reasons summary
    delay_counts: dict = {}
    for v in all_vis:
        if v.work_status == "काम नभएको" and v.delay_reason and v.delay_reason != "-":
            delay_counts[v.delay_reason] = delay_counts.get(v.delay_reason, 0) + 1
    delay_reasons = [{"reason": k, "count": cnt} for k, cnt in delay_counts.items()]

    # Office Breakdown (for 3-step Taluk Monitoring)
    offices_list = db.query(Office).filter(Office.is_active == True).order_by(Office.hierarchy_level.asc()).all()
    office_breakdown = []
    for off in offices_list:
        if accessible_offices is not None and off.id not in accessible_offices:
            continue
        off_vis = [v for v in all_vis if v.office_id == off.id]
        off_comp = sum(1 for v in off_vis if v.work_status == "काम भएको")
        off_pend = sum(1 for v in off_vis if v.work_status == "काम नभएको")
        off_griev = sum(1 for g in all_griev if g.office_id == off.id)
        office_breakdown.append({
            "id": str(off.id),
            "code": off.code,
            "name_ne": off.name_ne,
            "name_en": off.name_en,
            "office_type": off.office_type,
            "hierarchy_level": off.hierarchy_level,
            "total_visitors": len(off_vis),
            "completed": off_comp,
            "delayed": off_pend,
            "grievances": off_griev,
            "resolution_rate": round((off_comp / len(off_vis) * 100), 1) if off_vis else 0.0,
        })

    pending_corrections = db.query(CorrectionRequest).filter(CorrectionRequest.status == "pending").count()

    return {
        "status": "success",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "kpi": {
            "total_visitors": total_visitors,
            "completed": completed_visitors,
            "delayed": delayed_visitors,
            "in_progress": in_progress_visitors,
            "on_premises": on_premises,
            "resolution_rate": resolution_rate,
            "total_cases": total_cases,
            "resolved_cases": resolved_cases,
            "pending_cases": pending_cases,
            "in_progress_cases": in_progress_cases,
            "average_resolution_days": avg_resolution_days,
            "average_delay_days": avg_delay_days,
            "delayed_completions": delayed_completions,
            "ineligible_closed": ineligible_closed,
            "legitimate_pending": legitimate_pending,
            "repeat_visits": repeat_visits,
            "immediate_gate_returns": immediate_gate_returns,
            "pending_corrections": pending_corrections,
        },
        "department_breakdown": dept_breakdown,
        "office_breakdown": office_breakdown,
        "grievance_summary": grievance_summary,
        "delay_reasons": delay_reasons,
    }
