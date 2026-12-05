from pydantic import BaseModel, Field
from typing import Optional


class GrievanceCreate(BaseModel):
    visitor_register_id: Optional[str] = Field(default=None, max_length=64)
    office_id: Optional[str] = Field(default=None, max_length=64)
    department_id: Optional[str] = Field(default=None, max_length=64)
    concerned_department: Optional[str] = Field(default=None, max_length=200)
    citizen_name: str = Field(..., min_length=1, max_length=200)
    citizen_phone: str = Field(..., min_length=3, max_length=32)
    submission_mode: str = Field(default="verbal", max_length=32)
    gist_category: str = Field(..., min_length=1, max_length=200)
    gist_summary: str = Field(..., min_length=1, max_length=1000)
    full_narrative: Optional[str] = Field(default=None, max_length=4000)


class GrievanceUpdate(BaseModel):
    status: Optional[str] = Field(default=None, max_length=32)
    office_justification: Optional[str] = Field(default=None, max_length=2000)
    resolution_notes: Optional[str] = Field(default=None, max_length=2000)
    gist_category: Optional[str] = Field(default=None, max_length=200)
    gist_summary: Optional[str] = Field(default=None, max_length=1000)
