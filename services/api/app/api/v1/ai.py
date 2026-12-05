import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from app.core.database import get_db
from app.core.permissions import (
    can_access_record,
    get_accessible_office_ids,
    get_accessible_department_tree,
    has_permission,
)
from app.models.visitor import VisitorRegister, VisitorFollowUpLog
from app.models.grievance import Grievance, Attachment
from app.models.feedback import CitizenFeedback
from app.models.user import User
from app.api.v1.deps import get_current_user
from app.services.ai_service import (
    generate_civic_embedding,
    calculate_cosine_similarity,
    recommend_department_from_text,
    analyze_case_progress,
    build_portfolio_ai_insights,
    answer_natural_language_query,
)

router = APIRouter()


class AISuggestRequest(BaseModel):
    work_description: str = Field(..., max_length=2000)
    exclude_id: Optional[str] = Field(default=None, max_length=64)


class AIQueryRequest(BaseModel):
    query: str = Field(..., max_length=1000)
    office_id: Optional[str] = Field(default=None, max_length=64)


def _compute_scoped_insights(
    db: Session,
    current_user: Optional[User],
    office_id: Optional[str] = None,
) -> dict:
    accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
    vis_query = db.query(VisitorRegister)
    griev_query = db.query(Grievance)
    fb_query = db.query(CitizenFeedback)

    if accessible_offices is not None:
        if office_id and office_id != "all":
            try:
                req_uid = uuid.UUID(office_id)
                if req_uid in accessible_offices:
                    vis_query = vis_query.filter(VisitorRegister.office_id == req_uid)
                    griev_query = griev_query.filter(Grievance.office_id == req_uid)
                    fb_query = fb_query.filter(CitizenFeedback.office_id == req_uid)
            except ValueError:
                pass
        else:
            vis_query = vis_query.filter(or_(VisitorRegister.office_id.in_(accessible_offices), VisitorRegister.office_id == None))
            griev_query = griev_query.filter(or_(Grievance.office_id.in_(accessible_offices), Grievance.office_id == None))
            fb_query = fb_query.filter(or_(CitizenFeedback.office_id.in_(accessible_offices), CitizenFeedback.office_id == None))

    if current_user and not has_permission(current_user, "can_view_all_departments"):
        if has_permission(current_user, "can_view_own_department") and current_user.department_id:
            dept_tree = get_accessible_department_tree(db, current_user.department_id)
            dept_ids = [d.id for d in dept_tree]
            dept_names = [d.name_ne for d in dept_tree]
            conditions = [VisitorRegister.department_id.in_(dept_ids)] + [
                VisitorRegister.concerned_department.ilike(f"%{n}%") for n in dept_names
            ]
            vis_query = vis_query.filter(or_(*conditions))
            griev_query = griev_query.filter(Grievance.department_id.in_(dept_ids))
            fb_query = fb_query.filter(CitizenFeedback.department_id.in_(dept_ids))

    visitors = vis_query.order_by(VisitorRegister.sn.desc()).all()
    all_grievances = griev_query.all()
    all_feedbacks = fb_query.all()

    followups_by_vid: dict = {}
    for fl in db.query(VisitorFollowUpLog).order_by(VisitorFollowUpLog.created_at.asc()).all():
        followups_by_vid.setdefault(str(fl.visitor_register_id), []).append(fl)

    att_counts = {
        str(row[0]): row[1]
        for row in db.query(Attachment.visitor_register_id, func.count(Attachment.id))
        .filter(Attachment.visitor_register_id != None)
        .group_by(Attachment.visitor_register_id)
        .all()
    }

    grievances_by_vid: dict = {}
    for g in all_grievances:
        if g.visitor_register_id:
            grievances_by_vid.setdefault(str(g.visitor_register_id), []).append(g)

    feedbacks_by_vid: dict = {}
    for fb in all_feedbacks:
        if fb.visitor_register_id:
            feedbacks_by_vid.setdefault(str(fb.visitor_register_id), []).append(fb)

    return build_portfolio_ai_insights(
        visitors=visitors,
        followups_by_vid=followups_by_vid,
        att_counts=att_counts,
        grievances_by_vid=grievances_by_vid,
        all_grievances=all_grievances,
        feedbacks_by_vid=feedbacks_by_vid,
        all_feedbacks=all_feedbacks,
    )


@router.get("/insights")
def get_ai_portfolio_insights(
    office_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _compute_scoped_insights(db, current_user, office_id)


@router.get("/case-insights/{visitor_id}")
def get_case_progress_insights(
    visitor_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    entry = db.query(VisitorRegister).filter(VisitorRegister.id == visitor_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="दर्ता विवरण फेला परेन")
    if not can_access_record(
        db,
        current_user,
        office_id=entry.office_id,
        department_id=entry.department_id,
        dept_name=entry.concerned_department,
    ):
        raise HTTPException(status_code=403, detail="तपाईंलाई यो दर्ताको विश्लेषण हेर्ने अनुमति छैन।")

    followups = (
        db.query(VisitorFollowUpLog)
        .filter(VisitorFollowUpLog.visitor_register_id == entry.id)
        .order_by(VisitorFollowUpLog.created_at.asc())
        .all()
    )
    att_count = db.query(Attachment).filter(Attachment.visitor_register_id == entry.id).count()
    grievances = db.query(Grievance).filter(Grievance.visitor_register_id == entry.id).all()
    feedbacks = db.query(CitizenFeedback).filter(CitizenFeedback.visitor_register_id == entry.id).all()

    return analyze_case_progress(entry, followups, att_count, grievances, feedbacks)


@router.post("/suggest")
def suggest_case_intelligence(
    payload: AISuggestRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    text = payload.work_description.strip()
    if len(text) < 2:
        return {
            "matches": [],
            "recommendedDepartment": None,
            "recommendedOfficer": None,
            "topConfidence": "None",
            "summaryReason": "कृपया कामको विवरण लेख्नुहोस्।",
        }

    input_vec = generate_civic_embedding(text)
    cand_query = db.query(VisitorRegister)
    accessible_offices = get_accessible_office_ids(db, current_user, max_steps=3)
    if accessible_offices is not None:
        cand_query = cand_query.filter(
            or_(VisitorRegister.office_id.in_(accessible_offices), VisitorRegister.office_id == None)  # noqa: E711
        )
    if (
        current_user
        and not has_permission(current_user, "can_view_all_departments")
        and not has_permission(current_user, "can_register_visitor")
        and has_permission(current_user, "can_view_own_department")
        and current_user.department_id
    ):
        dept_tree = get_accessible_department_tree(db, current_user.department_id)
        dept_ids = [d.id for d in dept_tree]
        dept_names = [d.name_ne for d in dept_tree if d.name_ne]
        conditions = [VisitorRegister.department_id.in_(dept_ids)] + [
            VisitorRegister.concerned_department.ilike(f"%{n}%") for n in dept_names
        ]
        cand_query = cand_query.filter(or_(*conditions))
    records = cand_query.order_by(VisitorRegister.sn.desc()).limit(500).all()

    matches = []
    input_words = [w for w in text.lower().split() if len(w) > 2]

    for r in records:
        cand_vec = generate_civic_embedding(f"{r.work_description} {r.concerned_department}")
        sim = calculate_cosine_similarity(input_vec, cand_vec)

        target_words = f"{r.work_description} {r.concerned_department}".lower().split()
        common_terms = list(set([w for w in input_words if w in target_words]))[:5]

        if len(common_terms) >= 2:
            sim = min(0.99, sim + 0.04)

        percentage = int(round(sim * 100))
        confidence = "High" if percentage >= 80 else ("Moderate" if percentage >= 60 else "Low")

        matches.append(
            {
                "id": str(r.id),
                "sn": r.sn,
                "visitor_name": r.visitor_name,
                "work_description": r.work_description,
                "concerned_department": r.concerned_department,
                "concerned_officer": r.concerned_officer,
                "work_status": r.work_status,
                "delay_reason": r.delay_reason,
                "follow_up_progress": r.follow_up_progress,
                "similarity_score": round(sim, 4),
                "similarity_percentage": percentage,
                "confidence_level": confidence,
                "common_terms": common_terms,
                "suggested_action": f'विगतको दर्ता क्र.सं. {r.sn} ({r.visitor_name}) अनुसार यो काम "{r.concerned_department}" मा पठाई "{r.work_status}" भएको थियो।',
            }
        )

    matches.sort(key=lambda x: x["similarity_score"], reverse=True)
    top_matches = matches[:5]
    top = top_matches[0] if top_matches else None

    heuristics = recommend_department_from_text(text)

    recommended_dept = top["concerned_department"] if top and top["similarity_percentage"] >= 50 else heuristics["department"]
    recommended_officer = top["concerned_officer"] if top and top["similarity_percentage"] >= 50 else heuristics["officer"]
    top_confidence = top["confidence_level"] if top and top["similarity_percentage"] >= 50 else heuristics["confidence"]

    summary_reason = (
        f"समान दर्ता क्र.सं. {top['sn']} सँग {top['similarity_percentage']}% समानताका आधारमा सिफारिस गरिएको हो।"
        if top and top["similarity_percentage"] >= 50
        else "विगतको दर्ता पुस्तिकामा समान नजिर र कार्यविधिको आधारमा सिफारिस गरिएको हो।"
    )

    return {
        "matches": top_matches,
        "recommendedDepartment": recommended_dept,
        "recommendedOfficer": recommended_officer,
        "topConfidence": top_confidence,
        "summaryReason": summary_reason,
    }


@router.post("/query")
def natural_language_police_analytics(
    payload: AIQueryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    insights = _compute_scoped_insights(db, current_user, payload.office_id)
    return answer_natural_language_query(payload.query, insights)
