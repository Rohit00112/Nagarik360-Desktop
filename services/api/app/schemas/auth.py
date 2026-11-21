from pydantic import BaseModel, EmailStr
from typing import Optional

class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

class UserResponse(BaseModel):
    id: str
    username: str
    email: str
    full_name_en: str
    full_name_ne: str
    rank_designation: str
    role: str
    department_id: Optional[str] = None
    badge_number: Optional[str] = None
