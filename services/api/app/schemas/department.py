from pydantic import BaseModel
from typing import Optional

class DepartmentCreate(BaseModel):
    code: str
    name_en: str
    name_ne: str
    description_en: Optional[str] = None
    description_ne: Optional[str] = None

class DepartmentResponse(BaseModel):
    id: str
    code: str
    name_en: str
    name_ne: str
    description_en: Optional[str] = None
    description_ne: Optional[str] = None
    head_officer_id: Optional[str] = None
    is_active: bool
