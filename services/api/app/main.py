import os
import uuid
from datetime import datetime, timezone
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import engine, Base, SessionLocal
from app.core.security import get_password_hash
from app.models import Department, User, VisitorRegister, Request as CaseRequest, RequestStatusHistory, AuditLog
from app.api.v1 import api_router

# Initialize Database Schema if not exists
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="2.0.0",
    description="Backend API for Nagarik360 Police Edition Desktop Application"
)

# Configure CORS for Tauri 2 desktop client and local dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:1420",
        "http://127.0.0.1:1420",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "tauri://localhost",
        "http://tauri.localhost",
        "*"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "system": "Nagarik360 - Police Edition Desktop Backend",
        "version": "2.0.0",
        "status": "operational",
        "endpoints": {
            "docs": "/docs",
            "api_v1": settings.API_V1_STR
        }
    }

@app.get("/health")
@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "database": "connected"
    }

@app.on_event("startup")
def seed_initial_police_data():
    """Seeds baseline departments, administrative users, and historical visitor records."""
    db: Session = SessionLocal()
    try:
        # 1. Seed Departments
        dept_records = [
            {
                "code": "ADMIN",
                "name_en": "Administration Section",
                "name_ne": "प्रशासन शाखा",
                "description_ne": "प्रशासनिक काम, सिफारिस र जनसम्पर्क समन्वय"
            },
            {
                "code": "ACCOUNTS",
                "name_en": "Accounts & Finance Section",
                "name_ne": "लेखा शाखा",
                "description_ne": "आर्थिक कारोबार, भुक्तानी, बजेट तथा लेनदेन विषयक"
            },
            {
                "code": "CRIME_INVESTIGATION",
                "name_en": "Crime Investigation Section",
                "name_ne": "अनुसन्धान तथा अपराध नियन्त्रण शाखा",
                "description_ne": "उजुरी, अनुसन्धान, जाहेरी दरखास्त तथा कानुनी कारबाही"
            },
            {
                "code": "TRAFFIC",
                "name_en": "Traffic Management Section",
                "name_ne": "ट्राफिक तथा सवारी व्यवस्थापन शाखा",
                "description_ne": "सवारी दुर्घटना, ट्राफिक कारबाही र सवारी अनुमति"
            },
            {
                "code": "COMMUNITY_POLICE",
                "name_en": "Community Police Service",
                "name_ne": "सामुदायिक प्रहरी सेवा शाखा",
                "description_ne": "सामुदायिक सुरक्षा, जनचेतना र मेलमिलाप"
            }
        ]

        dept_map = {}
        for d in dept_records:
            existing = db.query(Department).filter(Department.code == d["code"]).first()
            if not existing:
                dept_obj = Department(
                    code=d["code"],
                    name_en=d["name_en"],
                    name_ne=d["name_ne"],
                    description_ne=d["description_ne"]
                )
                db.add(dept_obj)
                db.flush()
                dept_map[d["code"]] = dept_obj
            else:
                dept_map[d["code"]] = existing

        # 2. Seed Users
        admin_user = db.query(User).filter(User.username == "admin").first()
        if not admin_user:
            admin_user = User(
                username="admin",
                email="admin@nagarik360.police.gov.np",
                password_hash=get_password_hash("Admin@123"),
                full_name_en="Santosh Neupane",
                full_name_ne="सन्तोष न्यौपाने",
                rank_designation="प्रमुख प्रशासकीय अधिकृत",
                phone_number="9851000001",
                role="super_admin",
                badge_number="POL-ADM-001",
                department_id=dept_map.get("ADMIN").id if dept_map.get("ADMIN") else None
            )
            db.add(admin_user)

        reception_user = db.query(User).filter(User.username == "reception").first()
        if not reception_user:
            reception_user = User(
                username="reception",
                email="reception@nagarik360.police.gov.np",
                password_hash=get_password_hash("Reception@123"),
                full_name_en="Sunita Shrestha",
                full_name_ne="सुनिता श्रेष्ठ",
                rank_designation="सहायक निरीक्षक / नागरिक सहायता",
                phone_number="9851000002",
                role="reception_staff",
                badge_number="POL-REC-002",
                department_id=dept_map.get("COMMUNITY_POLICE").id if dept_map.get("COMMUNITY_POLICE") else None
            )
            db.add(reception_user)

        head_user = db.query(User).filter(User.username == "lekhadhikari").first()
        if not head_user:
            head_user = User(
                username="lekhadhikari",
                email="lekha@nagarik360.police.gov.np",
                password_hash=get_password_hash("Officer@123"),
                full_name_en="Rajendra Sharma",
                full_name_ne="राजेन्द्र शर्मा",
                rank_designation="लेखा अधिकृत",
                phone_number="9851000003",
                role="department_head",
                badge_number="POL-ACT-003",
                department_id=dept_map.get("ACCOUNTS").id if dept_map.get("ACCOUNTS") else None
            )
            db.add(head_user)

        officer_user = db.query(User).filter(User.username == "dsp_ram").first()
        if not officer_user:
            officer_user = User(
                username="dsp_ram",
                email="ram@nagarik360.police.gov.np",
                password_hash=get_password_hash("Officer@123"),
                full_name_en="Ram Prasad Parajuli",
                full_name_ne="राम प्रसाद पराजुली",
                rank_designation="प्रहरी नायव उपरीक्षक (प्र.ना.उ.)",
                phone_number="9851000004",
                role="department_officer",
                badge_number="POL-DSP-004",
                department_id=dept_map.get("CRIME_INVESTIGATION").id if dept_map.get("CRIME_INVESTIGATION") else None
            )
            db.add(officer_user)

        db.commit()

        # Update Head of Department FK
        if dept_map.get("ACCOUNTS") and head_user:
            dept_map["ACCOUNTS"].head_officer_id = head_user.id
            db.commit()

        # 3. Seed 14-Column Ledger (Physical Register Rows 8 to 14)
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
                    "remarks": "कै."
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
                    "remarks": "कै."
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
                    "remarks": "कै."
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
                    "remarks": "कै."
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
                    "work_description": "नाता प्रमाणित सम्बन्धी सिफारिस पत्र माग",
                    "concerned_department": "प्रशासन शाखा (प्र.अ.)",
                    "concerned_officer": "प्रशासन अधिकृत",
                    "work_status": "काम नभएको",
                    "delay_reason": "कागजात अपुग भएको (सम्बन्धित वडाको सर्जमिन मुचुल्का बाँकी)",
                    "follow_up_date_bs": "२०८१।०६।०२",
                    "follow_up_progress": "-",
                    "remarks": "आवश्यक कागजात लिएर आउने प्रतिवद्धता"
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
                    "remarks": "कै."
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
                    "work_description": "नागरिकता प्रमाणपत्र हराएको सिफारिस र अनुसन्धान सहयोग",
                    "concerned_department": "नागरिक सहायता कक्ष / प्रशासन शाखा",
                    "concerned_officer": "सहायक निरीक्षक",
                    "work_status": "प्रक्रियामा",
                    "delay_reason": "प्रमाण कागजात प्रमाणीकरण भइरहेको",
                    "follow_up_date_bs": "२०८१।०६।०१",
                    "follow_up_progress": "प्रमाण पत्र जाँचधीन",
                    "remarks": "वडा कार्यालयबाट मुचुल्का मगाइएको"
                }
            ]

            for row in initial_rows:
                entry = VisitorRegister(**row)
                db.add(entry)
            db.commit()

        # 4. Seed initial case request if none exist
        if db.query(CaseRequest).count() == 0:
            sample_case = CaseRequest(
                case_id="POL-2081-1001",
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

    except Exception as e:
        db.rollback()
        print(f"Error seeding initial data: {e}")
    finally:
        db.close()
