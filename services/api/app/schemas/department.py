from pydantic import BaseModel, Field
from typing import Optional


class DepartmentCreate(BaseModel):
    code: str = Field(..., min_length=2, max_length=64)
    name_en: str = Field(..., min_length=2, max_length=200)
    name_ne: str = Field(..., min_length=2, max_length=200)
    description_en: Optional[str] = Field(default=None, max_length=1000)
    description_ne: Optional[str] = Field(default=None, max_length=1000)
    office_id: Optional[str] = Field(default=None, max_length=64)
    parent_department_id: Optional[str] = Field(default=None, max_length=64)
    hierarchy_level: int = Field(default=1, ge=1, le=10)
    display_order: int = Field(default=0, ge=0, le=1000)
    head_officer_id: Optional[str] = Field(default=None, max_length=64)


class DepartmentUpdate(BaseModel):
    name_ne: Optional[str] = Field(default=None, max_length=200)
    name_en: Optional[str] = Field(default=None, max_length=200)
    description_ne: Optional[str] = Field(default=None, max_length=1000)
    description_en: Optional[str] = Field(default=None, max_length=1000)
    office_id: Optional[str] = Field(default=None, max_length=64)
    parent_department_id: Optional[str] = Field(default=None, max_length=64)
    hierarchy_level: Optional[int] = Field(default=None, ge=1, le=10)
    display_order: Optional[int] = Field(default=None, ge=0, le=1000)
    head_officer_id: Optional[str] = Field(default=None, max_length=64)
    is_active: Optional[bool] = None


class DepartmentResponse(BaseModel):
    id: str
    code: str
    name_en: str
    name_ne: str
    description_en: Optional[str] = None
    description_ne: Optional[str] = None
    head_officer_id: Optional[str] = None
    is_active: bool
