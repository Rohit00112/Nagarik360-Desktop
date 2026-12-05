from datetime import date
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any


class VisitorRegisterCreate(BaseModel):
    visitor_name: str = Field(..., min_length=1, max_length=200)
    address: str = Field(..., min_length=1, max_length=300)
    mobile_number: str = Field(..., min_length=3, max_length=32)
    vehicle_used: Optional[str] = Field(default="-", max_length=100)
    work_description: str = Field(..., min_length=1, max_length=2000)
    concerned_department: str = Field(..., min_length=1, max_length=200)
    concerned_officer: Optional[str] = Field(default="-", max_length=200)
    arrival_date_bs: Optional[str] = Field(default=None, max_length=32)
    arrival_time: Optional[str] = Field(default=None, max_length=32)
    departure_time: Optional[str] = Field(default=None, max_length=32)
    work_status: Optional[str] = Field(default="काम भएको", max_length=64)
    delay_reason: Optional[str] = Field(default="-", max_length=1000)
    follow_up_date_bs: Optional[str] = Field(default="-", max_length=32)
    follow_up_progress: Optional[str] = Field(default="-", max_length=2000)
    remarks: Optional[str] = Field(default="-", max_length=1000)

    office_id: Optional[str] = Field(default=None, max_length=64)
    department_id: Optional[str] = Field(default=None, max_length=64)
    outcome_category: Optional[str] = Field(default=None, max_length=64)
    ineligible_reason: Optional[str] = Field(default=None, max_length=1000)
    gate_action: Optional[str] = Field(default="none", max_length=64)
    workflow_type: Optional[str] = Field(default="general_service", max_length=64)
    expected_days: Optional[int] = Field(default=None, ge=0, le=3650)
    parent_visit_id: Optional[str] = Field(default=None, max_length=64)
    registered_date_ad: Optional[date] = None


class VisitorRegisterUpdate(BaseModel):
    visitor_name: Optional[str] = Field(default=None, max_length=200)
    address: Optional[str] = Field(default=None, max_length=300)
    mobile_number: Optional[str] = Field(default=None, max_length=32)
    vehicle_used: Optional[str] = Field(default=None, max_length=100)
    work_description: Optional[str] = Field(default=None, max_length=2000)
    arrival_date_bs: Optional[str] = Field(default=None, max_length=32)
    arrival_time: Optional[str] = Field(default=None, max_length=32)
    departure_time: Optional[str] = Field(default=None, max_length=32)
    work_status: Optional[str] = Field(default=None, max_length=64)
    delay_reason: Optional[str] = Field(default=None, max_length=1000)
    follow_up_date_bs: Optional[str] = Field(default=None, max_length=32)
    follow_up_progress: Optional[str] = Field(default=None, max_length=2000)
    remarks: Optional[str] = Field(default=None, max_length=1000)
    concerned_department: Optional[str] = Field(default=None, max_length=200)
    concerned_officer: Optional[str] = Field(default=None, max_length=200)
    department_id: Optional[str] = Field(default=None, max_length=64)
    outcome_category: Optional[str] = Field(default=None, max_length=64)
    ineligible_reason: Optional[str] = Field(default=None, max_length=1000)
    gate_action: Optional[str] = Field(default=None, max_length=64)
    workflow_type: Optional[str] = Field(default=None, max_length=64)
    expected_days: Optional[int] = Field(default=None, ge=0, le=3650)
    checkout: Optional[bool] = False


class VisitorFollowUpCreate(BaseModel):
    stage_name: str = Field(..., min_length=1, max_length=200)
    notes: str = Field(..., min_length=1, max_length=2000)
    outcome_status: str = Field(..., max_length=64)
    outcome_category: Optional[str] = Field(default=None, max_length=64)
    ineligible_reason: Optional[str] = Field(default=None, max_length=1000)
    delay_reason: Optional[str] = Field(default=None, max_length=1000)
    next_follow_up_date_bs: Optional[str] = Field(default=None, max_length=32)
    gate_action: Optional[str] = Field(default=None, max_length=64)


class CorrectionRequestCreate(BaseModel):
    visitor_register_id: str = Field(..., max_length=64)
    proposed_changes: Dict[str, Any]
    reason: str = Field(..., min_length=3, max_length=1000)


class CorrectionReviewSchema(BaseModel):
    decision: str = Field(..., max_length=32)
    approval_remarks: Optional[str] = Field(default=None, max_length=1000)


class CorrectionApplySchema(BaseModel):
    apply_notes: Optional[str] = Field(default=None, max_length=1000)


class VisitorRegisterResponse(BaseModel):
    id: str
    sn: int
    arrival_date_bs: str
    arrival_time: str
    departure_time: Optional[str] = None
    visitor_name: str
    address: str
    mobile_number: str
    vehicle_used: Optional[str] = None
    work_description: str
    concerned_department: str
    concerned_officer: Optional[str] = None
    work_status: str
    delay_reason: Optional[str] = None
    follow_up_date_bs: Optional[str] = None
    follow_up_progress: Optional[str] = None
    remarks: Optional[str] = None
    created_at: Optional[str] = None
