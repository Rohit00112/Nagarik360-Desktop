from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.visitors import router as visitors_router
from app.api.v1.requests import router as requests_router
from app.api.v1.departments import router as departments_router
from app.api.v1.officers import router as officers_router
from app.api.v1.ai import router as ai_router
from app.api.v1.audit import router as audit_router
from app.api.v1.reports import router as reports_router
from app.api.v1.offices import router as offices_router
from app.api.v1.corrections import router as corrections_router
from app.api.v1.grievances import router as grievances_router
from app.api.v1.attachments import router as attachments_router
from app.api.v1.feedback import router as feedback_router
from app.api.v1.sync import router as sync_router
from app.api.v1.station_config import router as station_config_router

api_router = APIRouter()

api_router.include_router(auth_router, prefix="/auth", tags=["Authentication"])
api_router.include_router(offices_router, prefix="/offices", tags=["Office Hierarchy"])
api_router.include_router(visitors_router, prefix="/visitors", tags=["14-Column Visitor Register"])
api_router.include_router(corrections_router, prefix="/corrections", tags=["Approved Corrections"])
api_router.include_router(grievances_router, prefix="/grievances", tags=["Citizen Grievances"])
api_router.include_router(feedback_router, prefix="/feedback", tags=["Citizen Feedback"])
api_router.include_router(attachments_router, prefix="/attachments", tags=["Document Uploads"])
api_router.include_router(requests_router, prefix="/requests", tags=["Case Management"])
api_router.include_router(departments_router, prefix="/departments", tags=["Police Departments"])
api_router.include_router(officers_router, prefix="/officers", tags=["Police Officers"])
api_router.include_router(reports_router, prefix="/reports", tags=["Administrative Reports"])
api_router.include_router(ai_router, prefix="/ai", tags=["AI Intelligence"])
api_router.include_router(audit_router, prefix="/audit", tags=["Audit Trail"])
api_router.include_router(sync_router, prefix="/sync", tags=["Local Storage & Cloud Backup"])
api_router.include_router(station_config_router, prefix="/station-config", tags=["Station Configuration"])

__all__ = ["api_router"]
