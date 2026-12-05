import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, ForeignKey, LargeBinary, String
from app.core.database import Base
from app.core.db_types import GUID, UTCDateTime


class StationConfigModel(Base):
    __tablename__ = "station_configs"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    config_key = Column(String(64), unique=True, nullable=False, default="default", index=True)
    office_id = Column(GUID(), ForeignKey("offices.id", ondelete="SET NULL"), nullable=True)

    station_name = Column(String(255), nullable=False, default="नेपाल प्रहरी जिल्ला परिसर, नागरिक सहायता कक्ष")
    desk_identifier = Column(String(255), nullable=False, default="डेस्क नं. १ (सोधपुछ तथा दर्ता फाँट)")
    in_charge_officer = Column(String(255), nullable=False, default="प्रमुख प्रशासकीय अधिकृत")
    helpline = Column(String(128), nullable=False, default="१००")
    default_status = Column(String(64), nullable=False, default="काम भएको")
    auto_departure = Column(Boolean, nullable=False, default=True)
    table_density = Column(String(32), nullable=False, default="compact")
    include_seal = Column(Boolean, nullable=False, default=True)
    include_qr = Column(Boolean, nullable=False, default=True)
    receipt_copies = Column(String(8), nullable=False, default="2")
    receipt_format = Column(String(32), nullable=False, default="a5_official")
    receipt_footer = Column(String(255), nullable=False, default="सत्य, सेवा, सुरक्षणम् (नेपाल प्रहरी)")

    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        UTCDateTime(),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class AttachmentBlob(Base):
    __tablename__ = "attachment_blobs"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    attachment_id = Column(
        GUID(),
        ForeignKey("attachments.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    sha256_hash = Column(String(64), nullable=False, index=True)
    compressed_data = Column(LargeBinary, nullable=False)
    created_at = Column(UTCDateTime(), default=lambda: datetime.now(timezone.utc))


class SyncWatermark(Base):
    __tablename__ = "sync_watermarks"

    table_name = Column(String(64), primary_key=True)
    cloud_target_hash = Column(String(64), primary_key=True)
    last_pushed_at = Column(UTCDateTime(), nullable=True)
    last_pulled_at = Column(UTCDateTime(), nullable=True)
