from pydantic import BaseModel
from typing import Optional, List
from datetime import date

class RequestCreate(BaseModel):
    citizen_name: str
    citizen_phone: str
    title: str
    description: str
    category: str = "general"
    priority: str = "normal"
    department_id: Optional[str] = None
    assigned_officer_id: Optional[str] = None
    expected_completion_date: Optional[date] = None
    registration_date_bs: Optional[str] = None

class RequestStatusUpdate(BaseModel):
    status: str
    justification: str

class RequestMilestoneUpdate(BaseModel):
    milestone: str
    description: str
    next_action: Optional[str] = None

class RequestUpdateSchema(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    department_id: Optional[str] = None
    assigned_officer_id: Optional[str] = None
    resolution_details: Optional[str] = None
    expected_completion_date: Optional[date] = None
    justification: Optional[str] = None
