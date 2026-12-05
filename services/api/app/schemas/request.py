from pydantic import BaseModel, Field
from typing import Optional
from datetime import date


class RequestCreate(BaseModel):
    citizen_name: str = Field(..., min_length=1, max_length=200)
    citizen_phone: str = Field(..., min_length=3, max_length=32)
    title: str = Field(..., min_length=1, max_length=300)
    description: str = Field(..., min_length=1, max_length=4000)
    category: str = Field(default="general", max_length=128)
    priority: str = Field(default="normal", max_length=32)
    department_id: Optional[str] = Field(default=None, max_length=64)
    assigned_officer_id: Optional[str] = Field(default=None, max_length=64)
    expected_completion_date: Optional[date] = None
    registration_date_bs: Optional[str] = Field(default=None, max_length=32)


class RequestStatusUpdate(BaseModel):
    status: str = Field(..., max_length=64)
    justification: str = Field(..., max_length=2000)


class RequestMilestoneUpdate(BaseModel):
    milestone: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=1, max_length=2000)
    next_action: Optional[str] = Field(default=None, max_length=1000)


class RequestUpdateSchema(BaseModel):
    title: Optional[str] = Field(default=None, max_length=300)
    description: Optional[str] = Field(default=None, max_length=4000)
    status: Optional[str] = Field(default=None, max_length=64)
    priority: Optional[str] = Field(default=None, max_length=32)
    department_id: Optional[str] = Field(default=None, max_length=64)
    assigned_officer_id: Optional[str] = Field(default=None, max_length=64)
    resolution_details: Optional[str] = Field(default=None, max_length=2000)
    expected_completion_date: Optional[date] = None
    justification: Optional[str] = Field(default=None, max_length=2000)
