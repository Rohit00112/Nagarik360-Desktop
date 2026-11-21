from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.visitor import VisitorRegister
from app.services.ai_service import (
    generate_civic_embedding,
    calculate_cosine_similarity,
    recommend_department_from_text
)

router = APIRouter()

class AISuggestRequest(BaseModel):
    work_description: str
    exclude_id: Optional[str] = None

class AIQueryRequest(BaseModel):
    query: str

@router.post("/suggest")
def suggest_case_intelligence(payload: AISuggestRequest, db: Session = Depends(get_db)):
    text = payload.work_description.strip()
    if len(text) < 2:
        return {
            "matches": [],
            "recommendedDepartment": None,
            "recommendedOfficer": None,
            "topConfidence": "None",
            "summaryReason": "कृपया कामको विवरण लेख्नुहोस्।"
        }

    input_vec = generate_civic_embedding(text)
    records = db.query(VisitorRegister).all()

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

        matches.append({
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
            "suggested_action": f'विगतको दर्ता क्र.सं. {r.sn} ({r.visitor_name}) अनुसार यो काम "{r.concerned_department}" मा पठाई "{r.work_status}" भएको थियो।'
        })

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
        "summaryReason": summary_reason
    }

@router.post("/query")
def natural_language_police_analytics(payload: AIQueryRequest, db: Session = Depends(get_db)):
    q = payload.query.lower()

    total = db.query(VisitorRegister).count()
    done = db.query(VisitorRegister).filter(VisitorRegister.work_status == "काम भएको").count()
    not_done = db.query(VisitorRegister).filter(VisitorRegister.work_status == "काम नभएको").count()
    in_progress = db.query(VisitorRegister).filter(VisitorRegister.work_status == "प्रक्रियामा").count()

    if "बाँकी" in q or "pending" in q or "delayed" in q:
        return {
            "answer": f"हाल दर्ता पुस्तिकामा जम्मा {not_done} वटा काम नभएका (Pending/Delayed) र {in_progress} वटा प्रक्रियामा रहेका केसहरू छन्। मुख्य कारण आवश्यक कागजात वा सर्जमिन मुचुल्का अपुग हुनु हो।",
            "factual_data": {"pending": not_done, "in_progress": in_progress}
        }
    elif "काम भएको" in q or "resolved" in q or "completed" in q:
        return {
            "answer": f"हालसम्म जम्मा {done} वटा सेवाग्राहीको काम सफलतापूर्वक सम्पन्न (Resolved) भएको छ, जुन कुल दर्ताको {round(done/total*100 if total else 0)}% हो।",
            "factual_data": {"completed": done, "total": total}
        }
    else:
        return {
            "answer": f"प्रणालीमा कुल {total} जना सेवाग्राही दर्ता भएका छन्। जसमध्ये {done} सम्पन्न, {not_done} फलो-अप आवश्यक र {in_progress} प्रक्रियामा छन्।",
            "factual_data": {"total": total, "done": done, "notDone": not_done, "inProgress": in_progress}
        }
