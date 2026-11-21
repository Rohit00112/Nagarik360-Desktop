from app.schemas.auth import LoginRequest, TokenResponse, UserResponse
from app.schemas.visitor import VisitorRegisterCreate, VisitorRegisterUpdate, VisitorRegisterResponse
from app.schemas.request import RequestCreate, RequestStatusUpdate, RequestMilestoneUpdate
from app.schemas.department import DepartmentCreate, DepartmentResponse

__all__ = [
    "LoginRequest", "TokenResponse", "UserResponse",
    "VisitorRegisterCreate", "VisitorRegisterUpdate", "VisitorRegisterResponse",
    "RequestCreate", "RequestStatusUpdate", "RequestMilestoneUpdate",
    "DepartmentCreate", "DepartmentResponse"
]
