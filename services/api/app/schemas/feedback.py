from typing import Optional
from pydantic import BaseModel, Field


class FeedbackCreate(BaseModel):
    visitor_register_id: Optional[str] = Field(default=None, max_length=64)
    office_id: Optional[str] = Field(default=None, max_length=64)
    department_id: Optional[str] = Field(default=None, max_length=64)
    concerned_department: Optional[str] = Field(default=None, max_length=200)
    citizen_name: str = Field(..., min_length=1, max_length=200)
    citizen_phone: Optional[str] = Field(default=None, max_length=32)
    rating: int = Field(default=4, ge=1, le=5)
    satisfaction_level: Optional[str] = Field(default=None, max_length=32)
    service_speed: str = Field(default="normal", max_length=32)
    staff_behavior: str = Field(default="polite", max_length=32)
    feedback_category: str = Field(default="सेवा गुणस्तर", max_length=128)
    comments: str = Field(..., min_length=1, max_length=2000)
    validity_status: Optional[str] = Field(default=None, max_length=32)
    validity_reason: Optional[str] = Field(default=None, max_length=1000)
    work_status: Optional[str] = Field(default=None, max_length=32)
    work_progress_pct: Optional[int] = Field(default=None, ge=0, le=100)


class FeedbackActionUpdate(BaseModel):
    action_taken: Optional[str] = Field(default=None, max_length=2000)
    validity_status: Optional[str] = Field(default=None, max_length=32)
    validity_reason: Optional[str] = Field(default=None, max_length=1000)
    work_status: Optional[str] = Field(default=None, max_length=32)
    work_progress_pct: Optional[int] = Field(default=None, ge=0, le=100)
