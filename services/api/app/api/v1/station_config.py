from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user
from app.core.database import get_db
from app.models.system import StationConfigModel
from app.models.user import User
from app.services.audit_service import log_audit_event

router = APIRouter()


class StationConfigPayload(BaseModel):
    station_name: str = Field(..., min_length=2, max_length=200)
    desk_identifier: str = Field(..., min_length=1, max_length=200)
    in_charge_officer: str = Field(..., max_length=200)
    helpline: str = Field(..., max_length=64)
    default_status: str = Field(default="काम भएको", max_length=64)
    auto_departure: bool = True
    table_density: str = Field(default="compact", max_length=32)
    include_seal: bool = True
    include_qr: bool = True
    receipt_copies: str = Field(default="2", max_length=8)
    receipt_format: str = Field(default="a5_official", max_length=32)
    receipt_footer: str = Field(default="सत्य, सेवा, सुरक्षणम् (नेपाल प्रहरी)", max_length=300)


def _resolve_config_key(user: User) -> str:
    if user.office_id:
        return f"office:{user.office_id}"
    return "default"


def _serialize_config(row: Optional[StationConfigModel]) -> dict:
    if row is None:
        return {
            "stationName": "नेपाल प्रहरी जिल्ला परिसर, नागरिक सहायता कक्ष",
            "deskIdentifier": "डेस्क नं. १ (सोधपुछ तथा दर्ता फाँट)",
            "inChargeOfficer": "प्रमुख प्रशासकीय अधिकृत",
            "helpline": "१००",
            "defaultStatus": "काम भएको",
            "autoDeparture": True,
            "tableDensity": "compact",
            "includeSeal": True,
            "includeQr": True,
            "receiptCopies": "2",
            "receiptFormat": "a5_official",
            "receiptFooter": "सत्य, सेवा, सुरक्षणम् (नेपाल प्रहरी)",
        }
    return {
        "stationName": row.station_name,
        "deskIdentifier": row.desk_identifier,
        "inChargeOfficer": row.in_charge_officer,
        "helpline": row.helpline,
        "defaultStatus": row.default_status,
        "autoDeparture": bool(row.auto_departure),
        "tableDensity": row.table_density if row.table_density in ("compact", "spacious") else "compact",
        "includeSeal": bool(row.include_seal),
        "includeQr": bool(row.include_qr),
        "receiptCopies": row.receipt_copies or "2",
        "receiptFormat": row.receipt_format if row.receipt_format in ("thermal_80mm", "a5_official") else "a5_official",
        "receiptFooter": row.receipt_footer,
    }


@router.get("/")
def get_station_config(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    key = _resolve_config_key(current_user)
    row = db.query(StationConfigModel).filter(StationConfigModel.config_key == key).first()
    if row is None and key != "default":
        row = db.query(StationConfigModel).filter(StationConfigModel.config_key == "default").first()
    return _serialize_config(row)


@router.put("/")
def update_station_config(
    payload: StationConfigPayload,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in ("super_admin", "office_chief", "reception_staff", "department_head"):
        raise HTTPException(status_code=403, detail="डेस्क सेटिङ अद्यावधिक गर्ने अधिकार छैन।")

    key = _resolve_config_key(current_user)
    row = db.query(StationConfigModel).filter(StationConfigModel.config_key == key).first()
    now_utc = datetime.now(timezone.utc)
    if row is None:
        row = StationConfigModel(
            config_key=key,
            office_id=current_user.office_id,
            created_at=now_utc,
        )
        db.add(row)

    row.station_name = payload.station_name.strip() or "नेपाल प्रहरी नागरिक सहायता कक्ष"
    row.desk_identifier = payload.desk_identifier.strip() or "डेस्क नं. १"
    row.in_charge_officer = payload.in_charge_officer.strip()
    row.helpline = payload.helpline.strip() or "१००"
    row.default_status = payload.default_status if payload.default_status in ("काम भएको", "प्रक्रियामा") else "काम भएको"
    row.auto_departure = bool(payload.auto_departure)
    row.table_density = payload.table_density if payload.table_density in ("compact", "spacious") else "compact"
    row.include_seal = bool(payload.include_seal)
    row.include_qr = bool(payload.include_qr)
    row.receipt_copies = payload.receipt_copies if payload.receipt_copies in ("1", "2") else "2"
    row.receipt_format = payload.receipt_format if payload.receipt_format in ("thermal_80mm", "a5_official") else "a5_official"
    row.receipt_footer = payload.receipt_footer.strip() or "सत्य, सेवा, सुरक्षणम् (नेपाल प्रहरी)"
    row.updated_at = now_utc

    db.commit()
    db.refresh(row)

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="STATION_CONFIG_UPDATED",
        entity_type="station_config",
        entity_id=key,
        details={"station_name": row.station_name, "receipt_format": row.receipt_format},
        ip_address=request.client.host if request.client else "127.0.0.1",
    )

    return _serialize_config(row)
