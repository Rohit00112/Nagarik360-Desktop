from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from app.core.database import get_db
from app.models.visitor import VisitorRegister
from app.models.request import Request as CaseRequest
from app.models.department import Department
from app.models.user import User
from app.api.v1.deps import get_current_user

router = APIRouter()

@router.get("/summary")
def get_reports_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 1. Total visitor counts
    total_visitors = db.query(VisitorRegister).count()
    completed_visitors = db.query(VisitorRegister).filter(VisitorRegister.work_status == "काम भएको").count()
    delayed_visitors = db.query(VisitorRegister).filter(VisitorRegister.work_status == "काम नभएको").count()
    in_progress_visitors = db.query(VisitorRegister).filter(VisitorRegister.work_status == "प्रक्रियामा").count()
    on_premises = db.query(VisitorRegister).filter(
        or_(VisitorRegister.departure_time == None, VisitorRegister.departure_time == "-", VisitorRegister.departure_time == "")
    ).count()

    resolution_rate = round((completed_visitors / total_visitors * 100), 1) if total_visitors > 0 else 0.0

    # 2. Case counts
    total_cases = db.query(CaseRequest).count()
    resolved_cases = db.query(CaseRequest).filter(CaseRequest.status.in_(["resolved", "closed"])).count()
    pending_cases = db.query(CaseRequest).filter(CaseRequest.status.in_(["registered", "waiting_for_info", "on_hold"])).count()
    in_progress_cases = db.query(CaseRequest).filter(CaseRequest.status == "in_progress").count()

    # 3. Departmental Breakdown
    departments = db.query(Department).all()
    dept_breakdown = []
    for d in departments:
        # Match by department name in VisitorRegister
        vis_count = db.query(VisitorRegister).filter(VisitorRegister.concerned_department.ilike(f"%{d.name_ne}%")).count()
        vis_completed = db.query(VisitorRegister).filter(
            VisitorRegister.concerned_department.ilike(f"%{d.name_ne}%"),
            VisitorRegister.work_status == "काम भएको"
        ).count()
        vis_delayed = db.query(VisitorRegister).filter(
            VisitorRegister.concerned_department.ilike(f"%{d.name_ne}%"),
            VisitorRegister.work_status == "काम नभएको"
        ).count()
        vis_in_progress = db.query(VisitorRegister).filter(
            VisitorRegister.concerned_department.ilike(f"%{d.name_ne}%"),
            VisitorRegister.work_status == "प्रक्रियामा"
        ).count()

        case_count = db.query(CaseRequest).filter(CaseRequest.department_id == d.id).count()
        officer_count = db.query(User).filter(User.department_id == d.id).count()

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

    # Sort departments by activity
    dept_breakdown.sort(key=lambda x: x["total_visitors"], reverse=True)

    # 4. Delay reasons summary
    delays = db.query(VisitorRegister.delay_reason, func.count(VisitorRegister.id))\
               .filter(VisitorRegister.work_status == "काम नभएको")\
               .group_by(VisitorRegister.delay_reason).all()
    delay_reasons = []
    for reason, cnt in delays:
        if reason and reason != "-":
            delay_reasons.append({"reason": reason, "count": cnt})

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
            "in_progress_cases": in_progress_cases
        },
        "department_breakdown": dept_breakdown,
        "delay_reasons": delay_reasons
    }
