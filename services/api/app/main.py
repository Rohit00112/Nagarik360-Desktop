import asyncio
import hmac
import logging
import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from fastapi import FastAPI, Request as FastAPIRequest
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import ensure_private_dir, settings
from app.core.database import engine, Base, SessionLocal, is_sqlite_url
from app.core.migrations import ensure_schema_migrations
from app.core.permissions import get_default_permissions_for_role, get_nepal_today
from app.core.security import get_password_hash
from app.services.sync_service import get_effective_cloud_url, load_sync_config, run_cloud_sync
from app.models import (
    Office,
    Department,
    User,
    VisitorRegister,
    VisitorFollowUpLog,
    CorrectionRequest,
    Request as CaseRequest,
    RequestStatusHistory,
    Grievance,
    CitizenFeedback,
    AuditLog,
)
from app.api.v1 import api_router

logger = logging.getLogger("nagarik360.api")

# Initialize Database Schema & Apply Idempotent Migrations
Base.metadata.create_all(bind=engine)
ensure_schema_migrations(engine)
ensure_private_dir(settings.UPLOAD_DIR)
ensure_private_dir(settings.BACKUP_DIR)


async def _background_cloud_sync_loop() -> None:
    """Periodically sync local desktop storage with the configured cloud backup database."""
    await asyncio.sleep(10)
    while True:
        cfg = load_sync_config()
        interval = max(60, int(cfg.get("sync_interval_seconds", settings.SYNC_INTERVAL_SECONDS)))
        if cfg.get("auto_sync_enabled", True) and get_effective_cloud_url(cfg):
            try:
                await asyncio.to_thread(run_cloud_sync, "two_way")
            except Exception as exc:
                logger.warning("Scheduled cloud sync cycle failed: %s", exc)
        await asyncio.sleep(interval)


@asynccontextmanager
async def lifespan(app_instance: FastAPI):
    seed_initial_police_data()
    sync_task = asyncio.create_task(_background_cloud_sync_loop())
    try:
        yield
    finally:
        sync_task.cancel()
        try:
            await sync_task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="2.0.0",
    description="Backend API for Nagarik360 Police Edition Desktop Application",
    lifespan=lifespan,
    docs_url=None if settings.ENVIRONMENT == "production" else "/docs",
    redoc_url=None if settings.ENVIRONMENT == "production" else "/redoc",
    openapi_url=None if settings.ENVIRONMENT == "production" else "/openapi.json",
)

extra_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
is_prod = settings.ENVIRONMENT == "production"

if is_prod:
    allowed_hosts = ["127.0.0.1", "localhost", "testserver"]
    allowed_hosts.extend([h.strip() for h in settings.ALLOWED_HOSTS.split(",") if h.strip()])
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=allowed_hosts)

prod_origins = [
    "tauri://localhost",
    "http://tauri.localhost",
    "https://tauri.localhost",
    *extra_origins,
]
dev_origins = [
    "http://localhost:1420",
    "http://127.0.0.1:1420",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    *prod_origins,
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=prod_origins if is_prod else dev_origins,
    allow_origin_regex=None if is_prod else r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Nagarik-IPC-Token"],
)


@app.middleware("http")
async def enforce_ipc_and_security_headers(request: FastAPIRequest, call_next):
    expected_ipc = settings.NAGARIK360_IPC_TOKEN
    if expected_ipc and request.method != "OPTIONS" and request.url.path not in ("/health", "/api/health"):
        provided_ipc = request.headers.get("X-Nagarik-IPC-Token", "")
        if not hmac.compare_digest(provided_ipc, expected_ipc):
            return JSONResponse(status_code=403, content={"detail": "Forbidden IPC client"})

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store"
    return response


app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/")
def root():
    if settings.ENVIRONMENT == "production":
        return {"status": "operational"}
    return {
        "system": "Nagarik360 - Police Edition Desktop Backend",
        "version": "2.0.0",
        "status": "operational",
        "endpoints": {
            "docs": "/docs",
            "api_v1": settings.API_V1_STR,
        },
    }


@app.get("/health")
@app.get("/api/health")
def health_check():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        if settings.ENVIRONMENT == "production":
            return {"status": "healthy"}
        return {
            "status": "healthy",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "database": "connected",
            "storage_mode": "local_embedded" if is_sqlite_url(settings.DATABASE_URL) else "station_server",
        }
    except Exception:
        return JSONResponse(
            status_code=503,
            content={
                "status": "degraded",
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "database": "disconnected",
            },
        )
    finally:
        db.close()


def seed_initial_police_data():
    """Seeds office hierarchy (3-step Taluk), 12 branches, role accounts with granular permissions, and ledger data."""
    db: Session = SessionLocal()
    try:
        # 1. Seed 4-Tier (3-Step Supervising) Office Hierarchy
        office_specs = [
            {
                "code": "NP-HQ",
                "name_en": "Nepal Police Headquarters",
                "name_ne": "प्रहरी प्रधान कार्यालय (केन्द्रीय)",
                "office_type": "headquarters",
                "hierarchy_level": 0,
                "parent_code": None,
                "district_name": "काठमाडौँ",
            },
            {
                "code": "PROV-KOSHI",
                "name_en": "Koshi Province Police Office",
                "name_ne": "कोशी प्रदेश प्रहरी कार्यालय (तालुक)",
                "office_type": "province_taluk",
                "hierarchy_level": 1,
                "parent_code": "NP-HQ",
                "district_name": "मोरङ",
            },
            {
                "code": "DIST-MORANG",
                "name_en": "District Police Office, Morang",
                "name_ne": "जिल्ला प्रहरी कार्यालय, मोरङ",
                "office_type": "district",
                "hierarchy_level": 2,
                "parent_code": "PROV-KOSHI",
                "district_name": "मोरङ",
            },
            {
                "code": "TC-BIRATNAGAR",
                "name_en": "Police Training Center, Biratnagar",
                "name_ne": "प्रहरी तालिम केन्द्र, विराटनगर",
                "office_type": "training_center",
                "hierarchy_level": 2,
                "parent_code": "PROV-KOSHI",
                "district_name": "मोरङ",
            },
            {
                "code": "AREA-PATHARI",
                "name_en": "Area Police Office, Pathari",
                "name_ne": "इलाका प्रहरी कार्यालय, पथरी",
                "office_type": "area_unit",
                "hierarchy_level": 3,
                "parent_code": "DIST-MORANG",
                "district_name": "मोरङ",
            },
        ]

        office_map = {}
        for spec in office_specs:
            existing = db.query(Office).filter(Office.code == spec["code"]).first()
            if not existing:
                parent = office_map.get(spec["parent_code"]) if spec["parent_code"] else None
                obj = Office(
                    code=spec["code"],
                    name_en=spec["name_en"],
                    name_ne=spec["name_ne"],
                    office_type=spec["office_type"],
                    hierarchy_level=spec["hierarchy_level"],
                    parent_office_id=parent.id if parent else None,
                    district_name=spec["district_name"],
                    is_active=True,
                )
                db.add(obj)
                db.flush()
                office_map[spec["code"]] = obj
            else:
                office_map[spec["code"]] = existing

        # 2. Seed 12 Police Branches (District-scale 10-15 branches + hierarchy)
        dist_morang = office_map["DIST-MORANG"]
        dept_records = [
            {
                "code": "ADMIN",
                "name_en": "Administration Section",
                "name_ne": "प्रशासन शाखा",
                "description_ne": "प्रशासनिक काम, सिफारिस, नाता प्रमाणित र जनसम्पर्क समन्वय",
                "parent_code": None,
                "level": 1,
                "order": 1,
            },
            {
                "code": "ACCOUNTS",
                "name_en": "Accounts & Finance Section",
                "name_ne": "लेखा शाखा",
                "description_ne": "आर्थिक कारोबार, भुक्तानी, बजेट तथा लेनदेन विषयक",
                "parent_code": None,
                "level": 1,
                "order": 2,
            },
            {
                "code": "CRIME_INVESTIGATION",
                "name_en": "Crime Investigation Section",
                "name_ne": "अनुसन्धान तथा अपराध नियन्त्रण शाखा",
                "description_ne": "उजुरी, अनुसन्धान, जाहेरी दरखास्त तथा कानुनी कारबाही",
                "parent_code": None,
                "level": 1,
                "order": 3,
            },
            {
                "code": "CYBER_TECH",
                "name_en": "Cyber & Technical Unit",
                "name_ne": "साइबर तथा प्राविधिक विश्लेषण फाँट",
                "description_ne": "डिजिटल प्रमाण, सीडीआर विश्लेषण तथा अनलाइन ठगी अनुसन्धान",
                "parent_code": "CRIME_INVESTIGATION",
                "level": 2,
                "order": 4,
            },
            {
                "code": "LEGAL_DOC",
                "name_en": "FIR & Legal Documentation Desk",
                "name_ne": "जाहेरी दर्ता तथा कानुनी फाँट",
                "description_ne": "जाहेरी दर्ता, सर्जमिन मुचुल्का तथा अदालत समन्वय",
                "parent_code": "CRIME_INVESTIGATION",
                "level": 2,
                "order": 5,
            },
            {
                "code": "TRAFFIC",
                "name_en": "Traffic Management Section",
                "name_ne": "ट्राफिक तथा सवारी व्यवस्थापन शाखा",
                "description_ne": "सवारी दुर्घटना, ट्राफिक कारबाही र सवारी अनुमति",
                "parent_code": None,
                "level": 1,
                "order": 6,
            },
            {
                "code": "COMMUNITY_POLICE",
                "name_en": "Community Police Service",
                "name_ne": "सामुदायिक प्रहरी सेवा शाखा",
                "description_ne": "सामुदायिक सुरक्षा, जनचेतना र मेलमिलाप",
                "parent_code": None,
                "level": 1,
                "order": 7,
            },
            {
                "code": "WOMEN_CHILDREN",
                "name_en": "Women, Children & Senior Citizen Cell",
                "name_ne": "महिला, बालबालिका तथा जेष्ठ नागरिक सेवा केन्द्र",
                "description_ne": "घरेलु हिंसा, महिला तथा बालबालिका संरक्षण र परामर्श",
                "parent_code": None,
                "level": 1,
                "order": 8,
            },
            {
                "code": "GRIEVANCE_CELL",
                "name_en": "Grievance Hearing & Monitoring Cell",
                "name_ne": "गुनासो सुन्ने तथा आन्तरिक अनुगमन कक्ष",
                "description_ne": "सेवाग्राहीका लिखित तथा मौखिक गुनासो सुनुवाई र कारबाही",
                "parent_code": None,
                "level": 1,
                "order": 9,
            },
            {
                "code": "OPERATIONS",
                "name_en": "Operations & Law Order Section",
                "name_ne": "कार्य तथा शान्ति सुरक्षा शाखा",
                "description_ne": "गस्ती परिचालन, शान्ति सुरक्षा र विपद् व्यवस्थापन",
                "parent_code": None,
                "level": 1,
                "order": 10,
            },
            {
                "code": "INTELLIGENCE",
                "name_en": "Intelligence Coordination Section",
                "name_ne": "सूचना तथा विशेष समन्वय शाखा",
                "description_ne": "सुरक्षा सूचना संकलन र जोखिम विश्लेषण",
                "parent_code": None,
                "level": 1,
                "order": 11,
            },
            {
                "code": "LOGISTICS",
                "name_en": "Logistics & Quartermaster Section",
                "name_ne": "जिन्सी तथा बन्दोबस्ती शाखा",
                "description_ne": "सवारी मर्मत, सामग्री आपूर्ति र भवन व्यवस्थापन",
                "parent_code": None,
                "level": 1,
                "order": 12,
            },
        ]

        dept_map = {}
        for d in dept_records:
            existing = db.query(Department).filter(Department.code == d["code"]).first()
            parent = dept_map.get(d["parent_code"]) if d["parent_code"] else None
            if not existing:
                dept_obj = Department(
                    code=d["code"],
                    name_en=d["name_en"],
                    name_ne=d["name_ne"],
                    description_ne=d["description_ne"],
                    office_id=dist_morang.id,
                    parent_department_id=parent.id if parent else None,
                    hierarchy_level=d["level"],
                    display_order=d["order"],
                )
                db.add(dept_obj)
                db.flush()
                dept_map[d["code"]] = dept_obj
            else:
                if existing.office_id is None:
                    existing.office_id = dist_morang.id
                if existing.parent_department_id is None and parent:
                    existing.parent_department_id = parent.id
                    existing.hierarchy_level = d["level"]
                dept_map[d["code"]] = existing

        db.commit()

        # Never seed hardcoded demo accounts or demo visitor records in production or when SEED_DEMO_DATA is disabled
        if settings.ENVIRONMENT == "production" or not settings.SEED_DEMO_DATA:
            return

        # 3. Seed Users across Roles & Office Hierarchy (development / test only)
        user_specs = [
            {
                "username": "admin",
                "email": "admin@nagarik360.police.gov.np",
                "password": "Admin@123",
                "full_name_en": "Santosh Neupane",
                "full_name_ne": "सन्तोष न्यौपाने",
                "rank_designation": "प्रमुख प्रशासकीय / आईटी अधिकृत",
                "phone_number": "9851000001",
                "role": "super_admin",
                "badge_number": "POL-ADM-001",
                "dept_code": "ADMIN",
                "office_code": "NP-HQ",
            },
            {
                "username": "chief_morang",
                "email": "chief.morang@nagarik360.police.gov.np",
                "password": "Chief@123",
                "full_name_en": "SP Narayan Prasad Karki",
                "full_name_ne": "प्र.उ. नारायण प्रसाद कार्की",
                "rank_designation": "कार्यालय प्रमुख (प्रहरी उपरीक्षक)",
                "phone_number": "9852000001",
                "role": "office_chief",
                "badge_number": "POL-CHF-010",
                "dept_code": "ADMIN",
                "office_code": "DIST-MORANG",
            },
            {
                "username": "gunaso_morang",
                "email": "gunaso.morang@nagarik360.police.gov.np",
                "password": "Gunaso@123",
                "full_name_en": "DSP Sarita Gautam",
                "full_name_ne": "प्र.ना.उ. सरिता गौतम",
                "rank_designation": "गुनासो सुन्ने अधिकारी",
                "phone_number": "9852000002",
                "role": "grievance_officer",
                "badge_number": "POL-GUN-011",
                "dept_code": "GRIEVANCE_CELL",
                "office_code": "DIST-MORANG",
            },
            {
                "username": "reception",
                "email": "reception@nagarik360.police.gov.np",
                "password": "Reception@123",
                "full_name_en": "Sunita Shrestha",
                "full_name_ne": "सुनिता श्रेष्ठ",
                "rank_designation": "गेट / नागरिक सहायता कक्ष (स.नि.)",
                "phone_number": "9851000002",
                "role": "reception_staff",
                "badge_number": "POL-REC-002",
                "dept_code": "COMMUNITY_POLICE",
                "office_code": "DIST-MORANG",
            },
            {
                "username": "lekhadhikari",
                "email": "lekha@nagarik360.police.gov.np",
                "password": "Officer@123",
                "full_name_en": "Rajendra Sharma",
                "full_name_ne": "राजेन्द्र शर्मा",
                "rank_designation": "लेखा शाखा प्रमुख",
                "phone_number": "9851000003",
                "role": "department_head",
                "badge_number": "POL-ACT-003",
                "dept_code": "ACCOUNTS",
                "office_code": "DIST-MORANG",
            },
            {
                "username": "dsp_ram",
                "email": "ram@nagarik360.police.gov.np",
                "password": "Officer@123",
                "full_name_en": "Ram Prasad Parajuli",
                "full_name_ne": "राम प्रसाद पराजुली",
                "rank_designation": "प्र.ना.उ. (अनुसन्धान शाखा)",
                "phone_number": "9851000004",
                "role": "department_officer",
                "badge_number": "POL-DSP-004",
                "dept_code": "CRIME_INVESTIGATION",
                "office_code": "DIST-MORANG",
            },
            {
                "username": "taluk_koshi",
                "email": "taluk.koshi@nagarik360.police.gov.np",
                "password": "Taluk@123",
                "full_name_en": "SSP Bikram Thapa",
                "full_name_ne": "प्र.व.उ. विक्रम थापा",
                "rank_designation": "तालुक कार्यालय अनुगमन अधिकृत (प्रदेश)",
                "phone_number": "9852000008",
                "role": "taluk_monitor",
                "badge_number": "POL-TLK-020",
                "dept_code": "OPERATIONS",
                "office_code": "PROV-KOSHI",
            },
            {
                "username": "auditor",
                "email": "audit@nagarik360.police.gov.np",
                "password": "Audit@123",
                "full_name_en": "Nripesh Silwal",
                "full_name_ne": "नृपेश सिलवाल",
                "rank_designation": "निरीक्षण तथा आन्तरिक लेखापरीक्षक",
                "phone_number": "9851000005",
                "role": "auditor",
                "badge_number": "POL-AUD-005",
                "dept_code": "GRIEVANCE_CELL",
                "office_code": "NP-HQ",
            },
        ]

        user_map = {}
        for u in user_specs:
            existing = db.query(User).filter(User.username == u["username"]).first()
            dept_obj = dept_map.get(u["dept_code"])
            off_obj = office_map.get(u["office_code"])
            if not existing:
                usr = User(
                    username=u["username"],
                    email=u["email"],
                    password_hash=get_password_hash(u["password"]),
                    full_name_en=u["full_name_en"],
                    full_name_ne=u["full_name_ne"],
                    rank_designation=u["rank_designation"],
                    phone_number=u["phone_number"],
                    role=u["role"],
                    badge_number=u["badge_number"],
                    department_id=dept_obj.id if dept_obj else None,
                    office_id=off_obj.id if off_obj else None,
                    permissions=get_default_permissions_for_role(u["role"]),
                )
                db.add(usr)
                db.flush()
                user_map[u["username"]] = usr
            else:
                if existing.office_id is None and off_obj:
                    existing.office_id = off_obj.id
                if not existing.permissions:
                    existing.permissions = get_default_permissions_for_role(existing.role)
                user_map[u["username"]] = existing

        db.commit()

        # Assign Department Heads
        if dept_map.get("ACCOUNTS") and user_map.get("lekhadhikari"):
            dept_map["ACCOUNTS"].head_officer_id = user_map["lekhadhikari"].id
        if dept_map.get("CRIME_INVESTIGATION") and user_map.get("dsp_ram"):
            dept_map["CRIME_INVESTIGATION"].head_officer_id = user_map["dsp_ram"].id
        if dept_map.get("GRIEVANCE_CELL") and user_map.get("gunaso_morang"):
            dept_map["GRIEVANCE_CELL"].head_officer_id = user_map["gunaso_morang"].id
        db.commit()

        if not settings.SEED_DEMO_DATA:
            return

        today_npt = get_nepal_today()
        yesterday_npt = today_npt - timedelta(days=1)
        three_days_ago = today_npt - timedelta(days=3)

        # 4. Seed 14-Column Ledger + Multi-Office / Repeat / Ineligible Sample Records
        if db.query(VisitorRegister).count() == 0:
            initial_rows = [
                {
                    "sn": 8,
                    "arrival_date_bs": "२०८१।०५।२८",
                    "arrival_time": "1:10 pm",
                    "departure_time": "2:40 pm",
                    "visitor_name": "सुजन राई",
                    "address": "खोटाङ (हाल: काठमाडौँ)",
                    "mobile_number": "९८४६४४२१२०",
                    "vehicle_used": "-",
                    "work_description": "प्रहरी प्रधानमा नाता प्रमाणितका लागि सि.अ. बुझ्नको लागि",
                    "concerned_department": "प्रशासन शाखा (प्र.अ.)",
                    "concerned_officer": "प्रशासन अधिकृत",
                    "work_status": "काम भएको",
                    "delay_reason": "-",
                    "follow_up_date_bs": "-",
                    "follow_up_progress": "प्रक्रिया बुझाइएको, सिफारिस तयार भएको",
                    "remarks": "कै.",
                    "office_id": dist_morang.id,
                    "department_id": dept_map["ADMIN"].id,
                    "created_by_id": user_map["reception"].id,
                    "registered_date_ad": three_days_ago,
                    "outcome_category": "completed",
                    "actual_completion_date_ad": three_days_ago,
                    "delay_days": 0,
                },
                {
                    "sn": 9,
                    "arrival_date_bs": "२०८१।०५।२९",
                    "arrival_time": "12:30 pm",
                    "departure_time": "2:40 pm",
                    "visitor_name": "कल्पना तामाङ",
                    "address": "सोलु",
                    "mobile_number": "९८२५३३५५२८",
                    "vehicle_used": "-",
                    "work_description": "लेनदेन सम्बन्धी छलफलका लागि",
                    "concerned_department": "लेखा शाखा (लेखा अधिकृत)",
                    "concerned_officer": "लेखा अधिकृत",
                    "work_status": "काम भएको",
                    "delay_reason": "-",
                    "follow_up_date_bs": "-",
                    "follow_up_progress": "छलफल सम्पन्न, सहमति भएको",
                    "remarks": "कै.",
                    "office_id": dist_morang.id,
                    "department_id": dept_map["ACCOUNTS"].id,
                    "created_by_id": user_map["reception"].id,
                    "registered_date_ad": three_days_ago,
                    "outcome_category": "completed",
                    "actual_completion_date_ad": three_days_ago,
                    "delay_days": 0,
                },
                {
                    "sn": 10,
                    "arrival_date_bs": "२०८१।०५।२४",
                    "arrival_time": "11:30 am",
                    "departure_time": "1:20 pm",
                    "visitor_name": "अमृत दाहाल / राणा तामाङ",
                    "address": "सुनसरी (हाल: झापा ताप्लेजुङ्ग)",
                    "mobile_number": "९८०४५२२६४६",
                    "vehicle_used": "-",
                    "work_description": "भेटघाटका लागि",
                    "concerned_department": "प्रशासन शाखा (प्र.नि. शान्ति शर्मा वहद)",
                    "concerned_officer": "प्र.नि. शान्ति शर्मा वहद",
                    "work_status": "काम भएको",
                    "delay_reason": "-",
                    "follow_up_date_bs": "-",
                    "follow_up_progress": "भेटघाट तथा परामर्श सम्पन्न",
                    "remarks": "कै.",
                    "office_id": dist_morang.id,
                    "department_id": dept_map["ADMIN"].id,
                    "created_by_id": user_map["reception"].id,
                    "registered_date_ad": three_days_ago,
                    "outcome_category": "completed",
                    "actual_completion_date_ad": three_days_ago,
                    "delay_days": 0,
                },
                {
                    "sn": 11,
                    "arrival_date_bs": "२०८१।०५।२४",
                    "arrival_time": "10:30 am",
                    "departure_time": "10:30 am",
                    "visitor_name": "दल ब. खत्री",
                    "address": "विराटनगर मोरङ",
                    "mobile_number": "९८४२०९६५०८",
                    "vehicle_used": "-",
                    "work_description": "लेनदेन सेवा सम्बन्धमा",
                    "concerned_department": "लेखा शाखा (लेखा अधिकृत)",
                    "concerned_officer": "लेखा अधिकृत",
                    "work_status": "काम भएको",
                    "delay_reason": "-",
                    "follow_up_date_bs": "-",
                    "follow_up_progress": "लेनदेन सेवा फाइल स्वीकृत गरी लेखा प्रक्रियामा गएको",
                    "remarks": "कै.",
                    "office_id": dist_morang.id,
                    "department_id": dept_map["ACCOUNTS"].id,
                    "created_by_id": user_map["reception"].id,
                    "registered_date_ad": yesterday_npt,
                    "outcome_category": "completed",
                    "actual_completion_date_ad": yesterday_npt,
                    "delay_days": 0,
                },
                {
                    "sn": 12,
                    "arrival_date_bs": "२०८१।०५।२८",
                    "arrival_time": "10:30 am",
                    "departure_time": "-",
                    "visitor_name": "सुमित्रा अधिकारी",
                    "address": "झापा वडा नं ३",
                    "mobile_number": "९८४१२३४५६७",
                    "vehicle_used": "पैदल",
                    "work_description": "नाता प्रमाणित सम्बन्धी सिफारिस पत्र माग तथा सर्जमिन मुचुल्का",
                    "concerned_department": "प्रशासन शाखा (प्र.अ.)",
                    "concerned_officer": "प्रशासन अधिकृत",
                    "work_status": "काम नभएको",
                    "delay_reason": "कागजात अपुग भएको (सम्बन्धित वडाको सर्जमिन मुचुल्का बाँकी)",
                    "follow_up_date_bs": "२०८१।०६।०२",
                    "follow_up_progress": "-",
                    "remarks": "आवश्यक कागजात लिएर आउने प्रतिवद्धता",
                    "office_id": dist_morang.id,
                    "department_id": dept_map["ADMIN"].id,
                    "created_by_id": user_map["reception"].id,
                    "registered_date_ad": three_days_ago,
                    "outcome_category": "legitimate_pending",
                    "gate_action": "scheduled_followup",
                    "workflow_type": "muchulka_field",
                    "expected_days": 2,
                    "expected_completion_date_ad": three_days_ago + timedelta(days=2),
                    "delay_days": 1,
                },
                {
                    "sn": 13,
                    "arrival_date_bs": "२०८१।०५।२९",
                    "arrival_time": "11:00 am",
                    "departure_time": "12:15 pm",
                    "visitor_name": "रमेश खड्का",
                    "address": "धनकुटा",
                    "mobile_number": "९८१२३४५६७८",
                    "vehicle_used": "बा २ ज ४५६७",
                    "work_description": "सवारी दुर्घटना सम्बन्धी सोधपुछ तथा बीमा दाबी प्रक्रिया",
                    "concerned_department": "ट्राफिक तथा सवारी व्यवस्थापन शाखा",
                    "concerned_officer": "ट्राफिक निरीक्षक",
                    "work_status": "काम भएको",
                    "delay_reason": "-",
                    "follow_up_date_bs": "-",
                    "follow_up_progress": "सोधपुछ तथा कानुनी परामर्श प्रदान गरिएको",
                    "remarks": "कै.",
                    "office_id": office_map["AREA-PATHARI"].id,
                    "department_id": dept_map["TRAFFIC"].id,
                    "created_by_id": user_map["reception"].id,
                    "registered_date_ad": yesterday_npt,
                    "outcome_category": "completed",
                    "actual_completion_date_ad": today_npt,
                    "delay_days": 1,
                },
                {
                    "sn": 14,
                    "arrival_date_bs": "२०८१।०५।३०",
                    "arrival_time": "09:30 am",
                    "departure_time": "-",
                    "visitor_name": "दिपक श्रेष्ठ",
                    "address": "मोरङ पथरी",
                    "mobile_number": "९८०१२३४५६७",
                    "vehicle_used": "को १ च १२३४",
                    "work_description": "नागरिकता प्रमाणपत्र हराएको सिफारिस तथा जाहेरी दर्ता सहयोग",
                    "concerned_department": "अनुसन्धान तथा अपराध नियन्त्रण शाखा",
                    "concerned_officer": "राम प्रसाद पराजुली",
                    "work_status": "प्रक्रियामा",
                    "delay_reason": "स्थलगत मुचुल्का र प्रमाण कागजात प्रमाणीकरण भइरहेको",
                    "follow_up_date_bs": "२०८१।०६।०१",
                    "follow_up_progress": "जाहेरी दर्ता भई स्थलगत मुचुल्का टोली खटिएको",
                    "remarks": "वडा कार्यालयबाट मुचुल्का मगाइएको",
                    "office_id": dist_morang.id,
                    "department_id": dept_map["CRIME_INVESTIGATION"].id,
                    "created_by_id": user_map["reception"].id,
                    "registered_date_ad": today_npt,
                    "outcome_category": "in_progress",
                    "gate_action": "scheduled_followup",
                    "workflow_type": "jaheri_darta",
                    "expected_days": 2,
                    "expected_completion_date_ad": today_npt + timedelta(days=2),
                    "delay_days": 0,
                },
                {
                    "sn": 15,
                    "arrival_date_bs": "२०८१।०५।३०",
                    "arrival_time": "11:45 am",
                    "departure_time": "12:10 pm",
                    "visitor_name": "हरिबहादुर लिम्बु",
                    "address": "बेलबारी, मोरङ",
                    "mobile_number": "९८४२०११२२३",
                    "vehicle_used": "पैदल",
                    "work_description": "व्यक्तिगत जग्गा सिमाना र मालपोत रसिद विवाद सम्बन्धी निवेदन",
                    "concerned_department": "प्रशासन शाखा",
                    "concerned_officer": "प्रशासन अधिकृत",
                    "work_status": "काम नभएको",
                    "delay_reason": "नहुनुपर्ने काम: देवानी जग्गा विवाद प्रहरी क्षेत्राधिकार भित्र नपर्ने (मालपोत/अदालत पठाइएको)",
                    "follow_up_date_bs": "-",
                    "follow_up_progress": "सेवाग्राहीलाई कानुनी क्षेत्राधिकार सम्झाइएको र केस बन्द गरिएको",
                    "remarks": "नहुनुपर्ने काम भनी कारण सहित बन्द",
                    "office_id": dist_morang.id,
                    "department_id": dept_map["ADMIN"].id,
                    "created_by_id": user_map["reception"].id,
                    "registered_date_ad": yesterday_npt,
                    "outcome_category": "ineligible_closed",
                    "ineligible_reason": "प्रहरी क्षेत्राधिकार बाहिरको देवानी जग्गा सिमाना विवाद (मालपोत वा स्थानीय न्यायिक समिति जानुपर्ने)",
                    "gate_action": "none",
                    "workflow_type": "general_service",
                    "delay_days": 0,
                },
            ]

            seeded_entries = []
            for row in initial_rows:
                entry = VisitorRegister(**row)
                db.add(entry)
                db.flush()
                entry.root_visit_id = entry.id
                seeded_entries.append(entry)
            db.commit()

            # Seed sample follow-up stage log on SN 14 (Dipak Shrestha)
            dipak_entry = next((e for e in seeded_entries if e.sn == 14), None)
            if dipak_entry:
                db.add(VisitorFollowUpLog(
                    visitor_register_id=dipak_entry.id,
                    stage_name="जाहेरी दर्ता सम्पन्न",
                    notes="नागरिकता हराएको उजुरी तथा विवरण दर्ता गरी स्थलगत मुचुल्काका लागि खटाइएको",
                    outcome_status="प्रक्रियामा",
                    next_follow_up_date_bs="२०८१।०६।०१",
                    delay_days_snapshot=0,
                    logged_by_id=user_map["dsp_ram"].id,
                    logged_by_name=user_map["dsp_ram"].full_name_ne,
                ))
                db.commit()

        else:
            # Backfill existing rows with default office & date if null
            existing_rows = db.query(VisitorRegister).all()
            for r in existing_rows:
                changed = False
                if r.office_id is None:
                    r.office_id = dist_morang.id
                    changed = True
                if r.registered_date_ad is None:
                    r.registered_date_ad = r.created_at.date() if r.created_at else yesterday_npt
                    changed = True
                if r.root_visit_id is None:
                    r.root_visit_id = r.id
                    changed = True
                if changed:
                    db.add(r)
            db.commit()

        # 5. Seed initial case request if none exist
        if db.query(CaseRequest).count() == 0:
            admin_user = user_map.get("admin")
            sample_case = CaseRequest(
                case_id="POL-2081-1001",
                office_id=dist_morang.id,
                citizen_name="सुमित्रा अधिकारी",
                citizen_phone="९८४१२३४५६७",
                title="नाता प्रमाणित सम्बन्धी सिफारिस पत्र माग",
                description="नाता प्रमाणित सम्बन्धी सिफारिस पत्र माग गरिएको तर वडाको सर्जमिन मुचुल्का अपुग रहेकाले रोकिएको।",
                category="सिफारिस",
                priority="high",
                status="waiting_for_info",
                department_id=dept_map.get("ADMIN").id if dept_map.get("ADMIN") else None,
                assigned_officer_id=admin_user.id if admin_user else None,
                registration_date_bs="२०८१।०५।२८"
            )
            db.add(sample_case)
            db.commit()

            status_entry = RequestStatusHistory(
                request_id=sample_case.id,
                old_status=None,
                new_status="waiting_for_info",
                justification="सर्जमिन मुचुल्का नभएकाले थप कागजात माग गरिएको।",
                changed_by_id=admin_user.id if admin_user else None
            )
            db.add(status_entry)
            db.commit()

        # 6. Seed sample Grievances with Gist if none exist
        if db.query(Grievance).count() == 0:
            sn12 = db.query(VisitorRegister).filter(VisitorRegister.sn == 12).first()
            sn15 = db.query(VisitorRegister).filter(VisitorRegister.sn == 15).first()
            db.add(Grievance(
                grievance_code="GUN-2081-0101",
                visitor_register_id=sn12.id if sn12 else None,
                office_id=dist_morang.id,
                department_id=dept_map["ADMIN"].id,
                concerned_department="प्रशासन शाखा (प्र.अ.)",
                citizen_name="सुमित्रा अधिकारी",
                citizen_phone="९८४१२३४५६७",
                submission_mode="written",
                gist_category="काम ढिलो भयो",
                gist_summary="सिफारिस पत्रका लागि मुचुल्का प्रक्रियामा ढिलाइ भएको गुनासो",
                full_narrative="निवेदकले २ दिन अघि निवेदन दिए पनि सर्जमिन मुचुल्का समन्वय नहुँदा काम रोकिएको भनी २ पाने लिखित निवेदन पेश गरेको।",
                status="under_review",
                office_justification="वडा कार्यालयबाट सर्जमिन मुचुल्का प्राप्त हुनासाथ प्राथमिकताका साथ सिफारिस जारी गरिने।",
                recorded_by_id=user_map["reception"].id,
                recorded_by_name=user_map["reception"].full_name_ne,
            ))
            db.add(Grievance(
                grievance_code="GUN-2081-0102",
                visitor_register_id=sn15.id if sn15 else None,
                office_id=dist_morang.id,
                department_id=dept_map["ADMIN"].id,
                concerned_department="प्रशासन शाखा",
                citizen_name="हरिबहादुर लिम्बु",
                citizen_phone="९८४२०११२२३",
                submission_mode="verbal",
                gist_category="गर्नुपर्ने काम गरेन",
                gist_summary="जग्गा विवाद प्रहरीले नहेरेको भनी मौखिक गुनासो",
                full_narrative="कार्यालयले जग्गा सिमाना सम्बन्धी उजुरी दर्ता नगरेको भनी सेवाग्राहीको मौखिक असन्तुष्टि।",
                status="justified_closed",
                office_justification="प्रहरी क्षेत्राधिकार बाहिरको देवानी जग्गा विवाद भएकाले नहुनुपर्ने काम अन्तर्गत कानुनी सल्लाह सहित मालपोत/न्यायिक समिति पठाइएको।",
                recorded_by_id=user_map["reception"].id,
                recorded_by_name=user_map["reception"].full_name_ne,
                reviewed_by_id=user_map["gunaso_morang"].id,
                reviewed_by_name=user_map["gunaso_morang"].full_name_ne,
                reviewed_at=datetime.now(timezone.utc),
            ))
            db.commit()

        # 7. Seed sample Correction Request on locked historical SN 8 if none exist
        if db.query(CorrectionRequest).count() == 0:
            sn8 = db.query(VisitorRegister).filter(VisitorRegister.sn == 8).first()
            if sn8:
                db.add(CorrectionRequest(
                    visitor_register_id=sn8.id,
                    office_id=dist_morang.id,
                    requested_by_id=user_map["reception"].id,
                    requested_by_name=user_map["reception"].full_name_ne,
                    requested_by_role="reception_staff",
                    old_values={"address": sn8.address},
                    proposed_changes={"address": "खोटाङ (हाल: विराटनगर, मोरङ)"},
                    reason="दर्ता गर्दा अस्थायी ठेगाना काठमाडौँ लेखिन गएको तर नागरिकता र निवेदनमा विराटनगर उल्लेख भएको।",
                    status="pending",
                ))
                db.commit()

        # 8. Seed initial Citizen Feedback records if none exist
        if db.query(CitizenFeedback).count() == 0:
            sn8 = db.query(VisitorRegister).filter(VisitorRegister.sn == 8).first()
            sn9 = db.query(VisitorRegister).filter(VisitorRegister.sn == 9).first()
            sn12 = db.query(VisitorRegister).filter(VisitorRegister.sn == 12).first()
            db.add_all([
                CitizenFeedback(
                    feedback_code="FB-2083-0101",
                    visitor_register_id=sn8.id if sn8 else None,
                    office_id=dist_morang.id,
                    department_id=dept_map["ADMIN"].id,
                    concerned_department="प्रशासन शाखा (प्र.अ.)",
                    citizen_name="सुजन राई",
                    citizen_phone="९८४६४४२१२०",
                    rating=5,
                    satisfaction_level="satisfied",
                    service_speed="fast",
                    staff_behavior="polite",
                    feedback_category="प्रहरी व्यवहार",
                    comments="प्रशासन शाखाबाट नाता प्रमाणित सिफारिस प्रक्रिया स्पष्ट बुझाइएको र छिटो सेवा प्राप्त भएको।",
                    ai_sentiment="positive",
                    ai_topics=["process_clarity", "timeliness", "staff_conduct"],
                    validity_status="valid",
                    validity_reason="दर्ता क्र.सं. ८ को सेवाग्राहीसँग मेल खाएको प्रमाणित प्रतिक्रिया।",
                    validated_by_id=user_map["gunaso_morang"].id,
                    validated_by_name=user_map["gunaso_morang"].full_name_ne,
                    validated_at=datetime.now(timezone.utc),
                    work_status="completed",
                    work_progress_pct=100,
                    action_taken="सेवाग्राही सन्तुष्ट भई कार्य सम्पन्न।",
                    recorded_by_id=user_map["reception"].id,
                    recorded_by_name=user_map["reception"].full_name_ne,
                ),
                CitizenFeedback(
                    feedback_code="FB-2083-0102",
                    visitor_register_id=sn9.id if sn9 else None,
                    office_id=dist_morang.id,
                    department_id=dept_map["ACCOUNTS"].id,
                    concerned_department="लेखा शाखा (लेखा अधिकृत)",
                    citizen_name="कल्पना तामाङ",
                    citizen_phone="९८२५३३५५२८",
                    rating=4,
                    satisfaction_level="satisfied",
                    service_speed="normal",
                    staff_behavior="polite",
                    feedback_category="सेवा गुणस्तर",
                    comments="लेनदेन छलफल शान्तिपूर्ण र सहज ढंगले सम्पन्न भयो।",
                    ai_sentiment="positive",
                    ai_topics=["staff_conduct", "service_quality"],
                    validity_status="valid",
                    validity_reason="दर्ता क्र.सं. ९ को सम्पन्न अभिलेखसँग प्रमाणित।",
                    validated_by_id=user_map["gunaso_morang"].id,
                    validated_by_name=user_map["gunaso_morang"].full_name_ne,
                    validated_at=datetime.now(timezone.utc),
                    work_status="completed",
                    work_progress_pct=100,
                    action_taken="लेखा शाखाको सेवा गुणस्तर अभिलेखमा समावेश गरिएको।",
                    recorded_by_id=user_map["reception"].id,
                    recorded_by_name=user_map["reception"].full_name_ne,
                ),
                CitizenFeedback(
                    feedback_code="FB-2083-0103",
                    visitor_register_id=sn12.id if sn12 else None,
                    office_id=dist_morang.id,
                    department_id=dept_map["ADMIN"].id,
                    concerned_department="प्रशासन शाखा (प्र.अ.)",
                    citizen_name="सुमित्रा अधिकारी",
                    citizen_phone="९८४१२३४५६७",
                    rating=2,
                    satisfaction_level="dissatisfied",
                    service_speed="slow",
                    staff_behavior="neutral",
                    feedback_category="समयपालना",
                    comments="वडाको सर्जमिन मुचुल्का समन्वय ढिलो हुँदा दोहोर्याएर आउनु पर्यो। फलो-अप मिति स्पष्ट खबर हुनुपर्छ।",
                    ai_sentiment="negative",
                    ai_topics=["timeliness", "followup_communication"],
                    validity_status="valid",
                    validity_reason="दर्ता क्र.सं. १२ को बाँकी मुचुल्का केससँग सम्बन्धित वास्तविक प्रतिक्रिया।",
                    validated_by_id=user_map["gunaso_morang"].id,
                    validated_by_name=user_map["gunaso_morang"].full_name_ne,
                    validated_at=datetime.now(timezone.utc),
                    work_status="in_progress",
                    work_progress_pct=50,
                    action_taken="वडा कार्यालय र फाँटबीच अग्रिम फोन समन्वय व्यवस्था मिलाइएको।",
                    recorded_by_id=user_map["gunaso_morang"].id,
                    recorded_by_name=user_map["gunaso_morang"].full_name_ne,
                ),
            ])
            db.commit()
        else:
            # Backfill initial seed feedback validity/work metrics on existing DB if uninitialized
            seed_updates = {
                "FB-2083-0101": ("valid", "completed", 100, "सेवाग्राही सन्तुष्ट भई कार्य सम्पन्न।"),
                "FB-2083-0102": ("valid", "completed", 100, "लेखा शाखाको सेवा गुणस्तर अभिलेखमा समावेश गरिएको।"),
                "FB-2083-0103": ("valid", "in_progress", 50, None),
            }
            changed = False
            for code, (val_st, wk_st, wk_pct, act) in seed_updates.items():
                row = db.query(CitizenFeedback).filter(CitizenFeedback.feedback_code == code).first()
                if row and row.validity_status == "pending_review" and not row.validated_at:
                    row.validity_status = val_st
                    row.work_status = wk_st
                    row.work_progress_pct = wk_pct
                    if act and not row.action_taken:
                        row.action_taken = act
                    changed = True
            if changed:
                db.commit()

    except Exception as e:
        db.rollback()
        logger.exception("Error seeding initial data: %s", e)
    finally:
        db.close()
