from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.visitors import router as visitors_router
from app.api.v1.requests import router as requests_router
from app.api.v1.departments import router as departments_router
from app.api.v1.officers import router as officers_router
from app.api.v1.ai import router as ai_router
from app.api.v1.audit import router as audit_router
from app.api.v1.reports import router as reports_router

api_router = APIRouter()

api_router.include_router(auth_router, prefix="/auth", tags=["Authentication"])
api_router.include_router(visitors_router, prefix="/visitors", tags=["14-Column Visitor Register"])
api_router.include_router(requests_router, prefix="/requests", tags=["Case Management"])
api_router.include_router(departments_router, prefix="/departments", tags=["Police Departments"])
api_router.include_router(officers_router, prefix="/officers", tags=["Police Officers"])
api_router.include_router(reports_router, prefix="/reports", tags=["Administrative Reports"])
api_router.include_router(ai_router, prefix="/ai", tags=["AI Intelligence"])
api_router.include_router(audit_router, prefix="/audit", tags=["Audit Trail"])

__all__ = ["api_router"]
