from pydantic import BaseModel
from typing import Optional, List

class VisitorRegisterCreate(BaseModel):
    visitor_name: str
    address: str
    mobile_number: str
    vehicle_used: Optional[str] = "-"
    work_description: str
    concerned_department: str
    concerned_officer: Optional[str] = "-"
    arrival_date_bs: Optional[str] = None
    arrival_time: Optional[str] = None
    departure_time: Optional[str] = None
    work_status: Optional[str] = "काम भएको"
    delay_reason: Optional[str] = "-"
    follow_up_date_bs: Optional[str] = "-"
    follow_up_progress: Optional[str] = "-"
    remarks: Optional[str] = "-"

class VisitorRegisterUpdate(BaseModel):
    departure_time: Optional[str] = None
    work_status: Optional[str] = None
    delay_reason: Optional[str] = None
    follow_up_date_bs: Optional[str] = None
    follow_up_progress: Optional[str] = None
    remarks: Optional[str] = None
    concerned_department: Optional[str] = None
    concerned_officer: Optional[str] = None
    checkout: Optional[bool] = False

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
