from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from app.core.database import get_db
from app.models.visitor import VisitorRegister
from app.models.user import User
from app.schemas.visitor import VisitorRegisterCreate, VisitorRegisterUpdate, VisitorRegisterResponse
from app.api.v1.deps import get_current_user
from app.services.audit_service import log_audit_event
from app.services.ai_service import generate_civic_embedding

router = APIRouter()

@router.get("/")
def get_visitor_register(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(VisitorRegister)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                VisitorRegister.visitor_name.ilike(term),
                VisitorRegister.mobile_number.ilike(term),
                VisitorRegister.address.ilike(term),
                VisitorRegister.work_description.ilike(term),
                VisitorRegister.concerned_officer.ilike(term),
                VisitorRegister.concerned_department.ilike(term)
            )
        )

    if status and status.strip():
        query = query.filter(VisitorRegister.work_status == status.strip())

    if department and department.strip():
        query = query.filter(VisitorRegister.concerned_department.ilike(f"%{department.strip()}%"))

    records = query.order_by(VisitorRegister.sn.asc()).all()

    total = db.query(VisitorRegister).count()
    done = db.query(VisitorRegister).filter(VisitorRegister.work_status == "काम भएको").count()
    not_done = db.query(VisitorRegister).filter(VisitorRegister.work_status == "काम नभएको").count()
    in_progress = db.query(VisitorRegister).filter(VisitorRegister.work_status == "प्रक्रियामा").count()
    on_premises = db.query(VisitorRegister).filter(
        or_(VisitorRegister.departure_time == None, VisitorRegister.departure_time == "-", VisitorRegister.departure_time == "")
    ).count()

    results = []
    for r in records:
        results.append({
            "id": str(r.id),
            "sn": r.sn,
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
            "created_at": r.created_at.isoformat() if r.created_at else None
        })

    return {
        "records": results,
        "total": total,
        "stats": {
            "total": total,
            "done": done,
            "notDone": not_done,
            "inProgress": in_progress,
            "onPremises": on_premises
        }
    }

@router.post("/", status_code=201)
def create_register_entry(
    payload: VisitorRegisterCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    max_sn = db.query(func.max(VisitorRegister.sn)).scalar() or 0
    next_sn = max_sn + 1

    now = datetime.now()
    hrs = now.hour
    time_str = f"{hrs - 12 if hrs > 12 else (12 if hrs == 0 else hrs)}:{now.minute:02d} {'pm' if hrs >= 12 else 'am'}"
    arrival_time = payload.arrival_time or time_str
    arrival_date_bs = payload.arrival_date_bs or "२०८१।०५।३०"

    entry = VisitorRegister(
        sn=next_sn,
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
        work_status=payload.work_status or "काम भएको",
        delay_reason=payload.delay_reason or "-",
        follow_up_date_bs=payload.follow_up_date_bs or "-",
        follow_up_progress=payload.follow_up_progress or "-",
        remarks=payload.remarks or "-"
    )

    db.add(entry)
    db.commit()
    db.refresh(entry)

    log_audit_event(
        db=db,
        user_id=str(current_user.id) if current_user else None,
        username=current_user.username if current_user else "reception",
        user_role=current_user.role if current_user else "reception_staff",
        action="REGISTER_ENTRY_CREATED",
        entity_type="visitor_register",
        entity_id=str(entry.id),
        details={"sn": next_sn, "visitor_name": entry.visitor_name, "mobile": entry.mobile_number}
    )

    return {
        "success": True,
        "record": {
            "id": str(entry.id),
            "sn": entry.sn,
            "visitor_name": entry.visitor_name,
            "concerned_department": entry.concerned_department,
            "work_status": entry.work_status
        },
        "message": f"क्र.सं. {next_sn} मा सेवाग्राही {entry.visitor_name} को दर्ता सम्पन्न भयो।"
    }

@router.get("/{id}")
def get_register_entry(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    entry = None
    if id.isdigit():
        entry = db.query(VisitorRegister).filter(VisitorRegister.sn == int(id)).first()
    else:
        entry = db.query(VisitorRegister).filter(VisitorRegister.id == id).first()

    if not entry:
        raise HTTPException(status_code=404, detail="दर्ता फेला परेन।")

    return {
        "id": str(entry.id),
        "sn": entry.sn,
        "arrival_date_bs": entry.arrival_date_bs,
        "arrival_time": entry.arrival_time,
        "departure_time": entry.departure_time,
        "visitor_name": entry.visitor_name,
        "address": entry.address,
        "mobile_number": entry.mobile_number,
        "vehicle_used": entry.vehicle_used or "-",
        "work_description": entry.work_description,
        "concerned_department": entry.concerned_department,
        "concerned_officer": entry.concerned_officer or "-",
        "work_status": entry.work_status,
        "delay_reason": entry.delay_reason or "-",
        "follow_up_date_bs": entry.follow_up_date_bs or "-",
        "follow_up_progress": entry.follow_up_progress or "-",
        "remarks": entry.remarks or "-",
        "created_at": entry.created_at.isoformat() if entry.created_at else None
    }

@router.patch("/{id}")
def update_register_entry(
    id: str,
    payload: VisitorRegisterUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    entry = None
    if id.isdigit():
        entry = db.query(VisitorRegister).filter(VisitorRegister.sn == int(id)).first()
    else:
        entry = db.query(VisitorRegister).filter(VisitorRegister.id == id).first()

    if not entry:
        raise HTTPException(status_code=404, detail="दर्ता फेला परेन।")

    if payload.checkout and not payload.departure_time:
        now = datetime.now()
        hrs = now.hour
        entry.departure_time = f"{hrs - 12 if hrs > 12 else (12 if hrs == 0 else hrs)}:{now.minute:02d} {'pm' if hrs >= 12 else 'am'}"

    if payload.departure_time is not None:
        entry.departure_time = payload.departure_time
    if payload.work_status is not None:
        entry.work_status = payload.work_status
    if payload.delay_reason is not None:
        entry.delay_reason = payload.delay_reason
    if payload.follow_up_date_bs is not None:
        entry.follow_up_date_bs = payload.follow_up_date_bs
    if payload.follow_up_progress is not None:
        entry.follow_up_progress = payload.follow_up_progress
    if payload.remarks is not None:
        entry.remarks = payload.remarks
    if payload.concerned_department is not None:
        entry.concerned_department = payload.concerned_department
    if payload.concerned_officer is not None:
        entry.concerned_officer = payload.concerned_officer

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
        details={"sn": entry.sn, "status": entry.work_status, "departure_time": entry.departure_time}
    )

    return {
        "success": True,
        "record": {
            "id": str(entry.id),
            "sn": entry.sn,
            "departure_time": entry.departure_time,
            "work_status": entry.work_status,
            "delay_reason": entry.delay_reason,
            "follow_up_progress": entry.follow_up_progress
        },
        "message": "दर्ता विवरण सफलतापूर्वक अद्यावधिक गरियो।"
    }
