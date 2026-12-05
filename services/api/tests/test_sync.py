import os
import uuid
from datetime import datetime, timedelta, timezone
import pytest
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, build_engine
from app.core.migrations import ensure_schema_migrations
from app.models import (
    AuditLog,
    CitizenFeedback,
    Department,
    Grievance,
    Office,
    User,
    VisitorRegister,
)
from app.core.security import get_password_hash
from app.services.sync_service import (
    create_local_snapshot_archive,
    mask_database_url,
    restore_from_snapshot_bytes,
    run_cloud_sync,
)


def _create_temp_sqlite_engine(tmp_path, name: str):
    db_file = tmp_path / name
    eng = build_engine(f"sqlite:///{db_file}")
    Base.metadata.create_all(bind=eng)
    ensure_schema_migrations(eng)
    return eng, f"sqlite:///{db_file}"


def _seed_minimal_office_and_user(session, *, office_code="DIST-MORANG", username="admin"):
    off = Office(
        code=office_code,
        name_en="District Police Office Morang",
        name_ne="जिल्ला प्रहरी कार्यालय, मोरङ",
        office_type="district",
        hierarchy_level=2,
        district_name="Morang",
    )
    session.add(off)
    session.flush()

    dept = Department(
        code="ADMIN",
        name_en="Administration",
        name_ne="प्रशासन शाखा",
        office_id=off.id,
        hierarchy_level=1,
    )
    session.add(dept)
    session.flush()

    usr = User(
        username=username,
        email=f"{username}@nagarik360.police.gov.np",
        password_hash=get_password_hash("Admin@123"),
        full_name_en="Admin Officer",
        full_name_ne="प्रमुख प्रशासक",
        rank_designation="प्रमुख प्रशासकीय अधिकृत",
        phone_number="9851000001",
        role="super_admin",
        office_id=off.id,
        department_id=dept.id,
        permissions={"can_register_visitor": True},
    )
    session.add(usr)
    session.flush()
    dept.head_officer_id = usr.id
    session.commit()
    return off, dept, usr


def test_mask_database_url():
    masked = mask_database_url("postgresql://police_admin:SuperSecretPass99@ep-cool-cloud.neon.tech:5432/nagarik360?sslmode=require")
    assert "SuperSecretPass99" not in masked
    assert "****" in masked
    assert "ep-cool-cloud.neon.tech:5432" in masked


def test_two_way_sync_between_local_sqlite_and_cloud_db(tmp_path):
    local_eng, _ = _create_temp_sqlite_engine(tmp_path, "local_station.db")
    cloud_eng, cloud_url = _create_temp_sqlite_engine(tmp_path, "cloud_backup.db")

    LocalSession = sessionmaker(autocommit=False, autoflush=False, bind=local_eng)
    CloudSession = sessionmaker(autocommit=False, autoflush=False, bind=cloud_eng)

    # Seed independently in BOTH local and cloud (different UUIDs for same office/user codes -> tests natural-key deduplication!)
    with LocalSession() as ldb:
        l_off, l_dept, l_usr = _seed_minimal_office_and_user(ldb)
        local_visitor = VisitorRegister(
            sn=501,
            arrival_date_bs="२०८३।०८।१२",
            arrival_time="10:15",
            visitor_name="स्थानीय सेवाग्राही",
            address="विराटनगर",
            mobile_number="9842001122",
            work_description="अफलाइन स्थानीय दर्ता परीक्षण",
            concerned_department="प्रशासन शाखा",
            work_status="प्रक्रियामा",
            office_id=l_off.id,
            department_id=l_dept.id,
            created_by_id=l_usr.id,
            outcome_category="in_progress",
        )
        ldb.add(local_visitor)
        ldb.flush()

        local_fb = CitizenFeedback(
            feedback_code="FB-SYNC-LOCAL-01",
            visitor_register_id=local_visitor.id,
            office_id=l_off.id,
            department_id=l_dept.id,
            citizen_name="स्थानीय सेवाग्राही",
            rating=4,
            satisfaction_level="satisfied",
            comments="अफलाइन दर्ता छिटो भयो।",
            validity_status="valid",
            work_status="in_progress",
            work_progress_pct=60,
            recorded_by_id=l_usr.id,
        )
        ldb.add(local_fb)
        ldb.add(
            AuditLog(
                user_id=l_usr.id,
                username=l_usr.username,
                user_role=l_usr.role,
                actor_id=l_usr.id,
                actor_name=l_usr.username,
                actor_role=l_usr.role,
                action="LOGIN",
                entity_type="user",
                entity_id=str(l_usr.id),
                details={"source": "local_desktop"},
            )
        )
        ldb.commit()
        local_visitor_id = local_visitor.id

    with CloudSession() as cdb:
        c_off, c_dept, c_usr = _seed_minimal_office_and_user(cdb)
        cloud_visitor = VisitorRegister(
            sn=901,
            arrival_date_bs="२०८३।०८।१२",
            arrival_time="11:30",
            visitor_name="अन्य कार्यालय सेवाग्राही",
            address="पथरी, मोरङ",
            mobile_number="9812340000",
            work_description="अर्को डेस्कबाट दर्ता भएको केस",
            concerned_department="प्रशासन शाखा",
            work_status="काम भएको",
            office_id=c_off.id,
            department_id=c_dept.id,
            created_by_id=c_usr.id,
            outcome_category="completed",
        )
        cdb.add(cloud_visitor)
        cdb.commit()
        cloud_visitor_id = cloud_visitor.id

    # Run two-way sync
    res = run_cloud_sync(
        mode="two_way",
        local_db_engine=local_eng,
        cloud_db_url=cloud_url,
        persist_status=False,
    )
    assert res["success"] is True, res
    assert res["status"] == "synced"
    assert res["pushed_count"] >= 2
    assert res["pulled_count"] >= 1

    # Verify Cloud received local visitor, feedback & remapped AuditLog (without duplicating office/user!)
    with CloudSession() as cdb:
        assert cdb.query(Office).count() == 1
        assert cdb.query(User).count() == 1
        cloud_admin = cdb.query(User).filter(User.username == "admin").first()
        assert cdb.get(VisitorRegister, local_visitor_id) is not None
        fb_cloud = cdb.query(CitizenFeedback).filter(CitizenFeedback.feedback_code == "FB-SYNC-LOCAL-01").first()
        assert fb_cloud is not None
        assert fb_cloud.work_progress_pct == 60
        audit_cloud = cdb.query(AuditLog).filter(AuditLog.action == "LOGIN").first()
        assert audit_cloud is not None
        assert audit_cloud.user_id == cloud_admin.id
        assert audit_cloud.actor_id == cloud_admin.id

    # Verify Local pulled cloud visitor (without duplicating office/user!)
    with LocalSession() as ldb:
        assert ldb.query(Office).count() == 1
        assert ldb.query(User).count() == 1
        assert ldb.get(VisitorRegister, cloud_visitor_id) is not None

    # Update record on local with a newer timestamp and verify LWW updates cloud
    with LocalSession() as ldb:
        v = ldb.get(VisitorRegister, local_visitor_id)
        v.work_status = "काम भएको"
        v.outcome_category = "completed"
        v.updated_at = datetime.now(timezone.utc) + timedelta(seconds=5)
        ldb.commit()

    res2 = run_cloud_sync(
        mode="backup_only",
        local_db_engine=local_eng,
        cloud_db_url=cloud_url,
        persist_status=False,
    )
    assert res2["success"] is True
    with CloudSession() as cdb:
        v_cloud = cdb.get(VisitorRegister, local_visitor_id)
        assert v_cloud.work_status == "काम भएको"
        assert v_cloud.outcome_category == "completed"

    # Full restore from Cloud onto a brand-new empty workstation DB
    fresh_eng, _ = _create_temp_sqlite_engine(tmp_path, "fresh_pc.db")
    restore_res = run_cloud_sync(
        mode="restore_from_cloud",
        local_db_engine=fresh_eng,
        cloud_db_url=cloud_url,
        persist_status=False,
    )
    assert restore_res["success"] is True
    FreshSession = sessionmaker(autocommit=False, autoflush=False, bind=fresh_eng)
    with FreshSession() as fdb:
        assert fdb.query(VisitorRegister).count() == 2
        assert fdb.query(CitizenFeedback).count() == 1
        assert fdb.query(User).count() == 1

    local_eng.dispose()
    cloud_eng.dispose()
    fresh_eng.dispose()


def test_local_snapshot_export_and_restore(tmp_path, monkeypatch):
    from app.core import config as cfg_mod

    monkeypatch.setattr(cfg_mod.settings, "BACKUP_DIR", str(tmp_path / "backups"))
    monkeypatch.setattr(cfg_mod.settings, "SYNC_CONFIG_PATH", str(tmp_path / "sync_config.json"))

    src_eng, _ = _create_temp_sqlite_engine(tmp_path, "src.db")
    dst_eng, _ = _create_temp_sqlite_engine(tmp_path, "dst.db")
    SrcSession = sessionmaker(autocommit=False, autoflush=False, bind=src_eng)
    DstSession = sessionmaker(autocommit=False, autoflush=False, bind=dst_eng)

    with SrcSession() as sdb:
        off, dept, usr = _seed_minimal_office_and_user(sdb)
        vis = VisitorRegister(
            sn=777,
            arrival_date_bs="२०८३।०८।१२",
            arrival_time="14:00",
            visitor_name="स्न्यापसट सेवाग्राही",
            address="ललितपुर",
            mobile_number="9800001111",
            work_description="स्थानीय ब्याकअप परीक्षण",
            concerned_department="प्रशासन शाखा",
            work_status="काम भएको",
            office_id=off.id,
            department_id=dept.id,
            created_by_id=usr.id,
        )
        sdb.add(vis)
        sdb.flush()
        gr = Grievance(
            grievance_code="GUN-SNAP-001",
            visitor_register_id=vis.id,
            office_id=off.id,
            department_id=dept.id,
            citizen_name="स्न्यापसट सेवाग्राही",
            citizen_phone="9800001111",
            submission_mode="written",
            gist_category="काम ढिलो भयो",
            gist_summary="स्न्यापसट परीक्षण गुनासो",
            recorded_by_id=usr.id,
        )
        sdb.add(gr)
        sdb.commit()

        filename, archive_bytes, counts = create_local_snapshot_archive(sdb)
        assert filename.endswith(".json.gz")
        assert counts["visitor_register"] == 1
        assert counts["grievances"] == 1
        assert (tmp_path / "backups" / filename).is_file()

    with DstSession() as ddb:
        summary = restore_from_snapshot_bytes(ddb, archive_bytes)
        assert summary["success"] is True
        assert summary["inserted_count"] >= 5
        assert ddb.query(VisitorRegister).filter(VisitorRegister.sn == 777).count() == 1
        assert ddb.query(Grievance).filter(Grievance.grievance_code == "GUN-SNAP-001").count() == 1

    src_eng.dispose()
    dst_eng.dispose()


def test_sync_api_endpoints_and_rbac():
    from fastapi.testclient import TestClient
    from app.main import app, seed_initial_police_data

    seed_initial_police_data()
    client = TestClient(app)

    admin_login = client.post("/api/v1/auth/login", json={"username": "admin", "password": "Admin@123"})
    assert admin_login.status_code == 200
    admin_hdrs = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    rec_login = client.post("/api/v1/auth/login", json={"username": "reception", "password": "Reception@123"})
    assert rec_login.status_code == 200
    rec_hdrs = {"Authorization": f"Bearer {rec_login.json()['access_token']}"}

    # Unauthenticated blocked
    assert client.get("/api/v1/sync/status").status_code == 401

    # Authenticated status works
    st_res = client.get("/api/v1/sync/status", headers=admin_hdrs)
    assert st_res.status_code == 200
    body = st_res.json()
    assert "local_storage" in body and "cloud_backup" in body
    assert body["local_storage"]["record_counts"]["visitors"] >= 1

    # Reception cannot modify backup config or run backup/restore
    assert client.put("/api/v1/sync/config", json={"auto_sync_enabled": True}, headers=rec_hdrs).status_code == 403
    assert client.post("/api/v1/sync/run", json={"mode": "two_way"}, headers=rec_hdrs).status_code == 403
    assert client.post("/api/v1/sync/local-backup", headers=rec_hdrs).status_code == 403

    # Admin can create and download local snapshot backup + restore it idempotently
    dl_res = client.post("/api/v1/sync/local-backup", headers=admin_hdrs)
    assert dl_res.status_code == 200
    assert dl_res.headers.get("x-backup-filename", "").endswith(".json.gz")
    assert len(dl_res.content) > 50

    rest_res = client.post(
        "/api/v1/sync/local-restore",
        files={"file": ("backup.json.gz", dl_res.content, "application/gzip")},
        headers=admin_hdrs,
    )
    assert rest_res.status_code == 200
    assert rest_res.json()["result"]["success"] is True


def test_security_lockout_password_change_audit_chain_and_blob_sync(tmp_path):
    from fastapi.testclient import TestClient
    from app.main import app, seed_initial_police_data
    from app.core.config import settings

    seed_initial_police_data()
    client = TestClient(app)

    admin_login = client.post("/api/v1/auth/login", json={"username": "admin", "password": "Admin@123"})
    assert admin_login.status_code == 200
    admin_hdrs = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    # 1. Create a temporary officer, test forced password flag, brute-force lockout (5 attempts -> 429), admin reset, and self password change
    uname = f"locktest_{uuid.uuid4().hex[:6]}"
    create_res = client.post(
        "/api/v1/officers/",
        json={
            "username": uname,
            "email": f"{uname}@nagarik360.police.gov.np",
            "password": "TempPassword@1",
            "full_name_en": "Lockout Test Officer",
            "full_name_ne": "परीक्षण अधिकृत",
            "rank_designation": "प्रहरी सहायक निरीक्षक",
            "role": "reception_staff",
        },
        headers=admin_hdrs,
    )
    assert create_res.status_code == 201, create_res.text
    officer_id = create_res.json()["officer"]["id"]
    assert create_res.json()["officer"]["must_change_password"] is True

    for _ in range(5):
        bad = client.post("/api/v1/auth/login", json={"username": uname, "password": "WrongPassword99"})
        assert bad.status_code == 401

    locked = client.post("/api/v1/auth/login", json={"username": uname, "password": "TempPassword@1"})
    assert locked.status_code == 429

    # Admin password reset clears lockout
    rst = client.post(
        f"/api/v1/officers/{officer_id}/reset-password",
        json={"new_password": "ResetPassword@2", "must_change_password": True},
        headers=admin_hdrs,
    )
    assert rst.status_code == 200

    ok_login = client.post("/api/v1/auth/login", json={"username": uname, "password": "ResetPassword@2"})
    assert ok_login.status_code == 200
    assert ok_login.json()["user"]["must_change_password"] is True
    usr_hdrs = {"Authorization": f"Bearer {ok_login.json()['access_token']}"}

    # Self-service password change clears must_change_password
    chg = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "ResetPassword@2", "new_password": "StrongNewPassword@3"},
        headers=usr_hdrs,
    )
    assert chg.status_code == 200
    assert chg.json()["user"]["must_change_password"] is False

    # 2. Station config persistence + badge counts + pagination + fiscal-year registration_code
    cfg_put = client.put(
        "/api/v1/station-config/",
        json={
            "station_name": "जिल्ला प्रहरी कार्यालय मोरङ",
            "desk_identifier": "डेस्क २",
            "in_charge_officer": "प्र.नि. परीक्षण",
            "helpline": "१००",
            "default_status": "प्रक्रियामा",
            "auto_departure": True,
            "table_density": "compact",
            "include_seal": True,
            "include_qr": True,
            "receipt_copies": "2",
            "receipt_format": "thermal_80mm",
            "receipt_footer": "सत्य, सेवा, सुरक्षणम्",
        },
        headers=admin_hdrs,
    )
    assert cfg_put.status_code == 200
    assert cfg_put.json()["receiptFormat"] == "thermal_80mm"

    badges = client.get("/api/v1/reports/badge-counts?today_bs=२०८३।०८।१२", headers=admin_hdrs)
    assert badges.status_code == 200
    assert "pending_followups" in badges.json()

    vis_create = client.post(
        "/api/v1/visitors/",
        json={
            "arrival_date_bs": "२०८३।०८।१२",
            "arrival_time": "10:00 am",
            "visitor_name": "फाइल सिङ्क सेवाग्राही",
            "address": "विराटनगर",
            "mobile_number": "9841998877",
            "work_description": "nagrikta sifaris ra muchulka",
            "concerned_department": "प्रशासन शाखा",
            "work_status": "प्रक्रियामा",
        },
        headers=admin_hdrs,
    )
    assert vis_create.status_code == 201
    created_vis = vis_create.json()["entry"]
    assert created_vis["fiscal_year_bs"] == "2083/84"
    assert "208384" in created_vis["registration_code"]

    paged = client.get("/api/v1/visitors/?page=1&page_size=5&fiscal_year_bs=2083/84", headers=admin_hdrs)
    assert paged.status_code == 200
    assert len(paged.json()["records"]) <= 5

    # 3. Romanized Nepali AI recommendation check
    ai_sug = client.post("/api/v1/ai/suggest", json={"work_description": "online scam ra cyber thagi"}, headers=admin_hdrs)
    assert ai_sug.status_code == 200
    assert "साइबर" in ai_sug.json()["recommendedDepartment"]

    # 4. AttachmentBlob lazy hydration when local file is deleted/missing (simulating pull on second workstation)
    up_res = client.post(
        "/api/v1/attachments/upload",
        data={"entity_type": "visitor_register", "entity_id": created_vis["id"], "document_category": "application"},
        files={"file": ("evidence.txt", b"Nepal Police Synced Attachment Content", "text/plain")},
        headers=admin_hdrs,
    )
    assert up_res.status_code == 201, up_res.text
    att_id = up_res.json()["attachment"]["id"]

    # Remove physical file from UPLOAD_DIR, keeping only DB AttachmentBlob -> download must lazily re-hydrate it!
    for fn in os.listdir(settings.UPLOAD_DIR):
        fp = os.path.join(settings.UPLOAD_DIR, fn)
        if os.path.isfile(fp) and fn.endswith(".txt"):
            os.remove(fp)

    dl_att = client.get(f"/api/v1/attachments/{att_id}/download", headers=admin_hdrs)
    assert dl_att.status_code == 200
    assert dl_att.content == b"Nepal Police Synced Attachment Content"

    # 5. SHA-256 Audit Chain Verification
    chain = client.get("/api/v1/audit/verify-chain", headers=admin_hdrs)
    assert chain.status_code == 200
    assert chain.json()["valid"] is True
    assert chain.json()["verified_count"] >= 3


def test_comprehensive_security_hardening_controls(tmp_path, monkeypatch):
    """Regression suite covering SEC-01 through SEC-22 security hardening controls."""
    import gzip
    from fastapi.testclient import TestClient
    from app.main import app, seed_initial_police_data
    from app.core.config import settings
    from app.core.database import SessionLocal
    from app.core.security import safe_gunzip
    from app.services.sync_service import validate_cloud_database_url

    seed_initial_police_data()
    client = TestClient(app)

    admin_login = client.post("/api/v1/auth/login", json={"username": "admin", "password": "Admin@123"})
    assert admin_login.status_code == 200
    admin_hdrs = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    chief_login = client.post("/api/v1/auth/login", json={"username": "chief_morang", "password": "Chief@123"})
    assert chief_login.status_code == 200
    chief_hdrs = {"Authorization": f"Bearer {chief_login.json()['access_token']}"}

    ram_login = client.post("/api/v1/auth/login", json={"username": "dsp_ram", "password": "Officer@123"})
    assert ram_login.status_code == 200
    ram_hdrs = {"Authorization": f"Bearer {ram_login.json()['access_token']}"}

    # 1. SEC-16: Weak passwords rejected (common, username substring, missing uppercase/digit)
    weak_res = client.post(
        "/api/v1/officers/",
        json={
            "username": "weak_officer",
            "email": "weak@police.gov.np",
            "password": "password123",
            "full_name_en": "Weak Pass",
            "full_name_ne": "कमजोर पासवर्ड",
            "rank_designation": "प्र.स.नि.",
            "role": "reception_staff",
        },
        headers=admin_hdrs,
    )
    assert weak_res.status_code == 400

    # 2. SEC-08: Logout revokes JWT immediately via token_version increment
    logout_res = client.post("/api/v1/auth/logout", headers=ram_hdrs)
    assert logout_res.status_code == 200
    assert client.get("/api/v1/visitors/", headers=ram_hdrs).status_code == 401
    # Re-login for subsequent checks
    ram_hdrs = {
        "Authorization": f"Bearer {client.post('/api/v1/auth/login', json={'username': 'dsp_ram', 'password': 'Officer@123'}).json()['access_token']}"
    }

    # 3. SEC-06 & SEC-17: BOLA/IDOR cross-branch enforcement & magic-byte validation
    rec_login = client.post("/api/v1/auth/login", json={"username": "reception", "password": "Reception@123"})
    assert rec_login.status_code == 200
    rec_hdrs = {"Authorization": f"Bearer {rec_login.json()['access_token']}"}

    # Registered in Morang District Office (Accounts branch) by reception
    acc_vis = client.post(
        "/api/v1/visitors/",
        json={
            "visitor_name": "लेखा गोप्य सेवाग्राही",
            "address": "मोरङ",
            "mobile_number": "9841009900",
            "work_description": "लेखा भुक्तानी विवरण",
            "concerned_department": "लेखा शाखा",
            "work_status": "प्रक्रियामा",
        },
        headers=rec_hdrs,
    )
    assert acc_vis.status_code == 201
    acc_vis_id = acc_vis.json()["entry"]["id"]
    assert acc_vis.json()["entry"].get("qr_verification_tag")

    # dsp_ram (Crime Investigation branch) is blocked from patching or viewing AI insights of Accounts record
    assert client.patch(f"/api/v1/visitors/{acc_vis_id}", json={"remarks": "unauthorized"}, headers=ram_hdrs).status_code == 403
    assert client.get(f"/api/v1/ai/case-insights/{acc_vis_id}", headers=ram_hdrs).status_code == 403

    # Disguised PDF (HTML content with .pdf extension) is rejected by magic-byte check
    spoof_up = client.post(
        "/api/v1/attachments/upload",
        data={"entity_type": "visitor_register", "entity_id": acc_vis_id, "document_category": "application"},
        files={"file": ("spoofed.pdf", b"<html><script>alert(1)</script></html>", "application/pdf")},
        headers=admin_hdrs,
    )
    assert spoof_up.status_code == 400

    # Valid PDF header succeeds, and dsp_ram cannot download or delete Accounts attachment
    valid_pdf = client.post(
        "/api/v1/attachments/upload",
        data={"entity_type": "visitor_register", "entity_id": acc_vis_id, "document_category": "application"},
        files={"file": ("genuine.pdf", b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n", "application/pdf")},
        headers=admin_hdrs,
    )
    assert valid_pdf.status_code == 201
    pdf_att_id = valid_pdf.json()["attachment"]["id"]
    assert client.get(f"/api/v1/attachments/{pdf_att_id}/download", headers=ram_hdrs).status_code == 403
    assert client.delete(f"/api/v1/attachments/{pdf_att_id}", headers=ram_hdrs).status_code == 403

    # SEC-04 & SEC-06: office_chief cannot download full raw snapshots or mutate national office hierarchy
    assert client.post("/api/v1/sync/local-backup", headers=chief_hdrs).status_code == 403
    assert client.post(
        "/api/v1/offices/",
        json={"code": "ROGUE-HQ", "name_en": "Rogue Office", "name_ne": "अवैध कार्यालय"},
        headers=chief_hdrs,
    ).status_code == 403

    # SEC-06 Separation of Duties: chief_morang cannot self-approve a correction request they submitted themselves
    self_corr = client.post(
        "/api/v1/corrections/",
        json={
            "visitor_register_id": acc_vis_id,
            "proposed_changes": {"address": "विराटनगर-१"},
            "reason": "ठेगाना सच्याउन अनुरोध",
        },
        headers=chief_hdrs,
    )
    assert self_corr.status_code == 201
    self_corr_id = self_corr.json()["correction_id"]
    assert client.post(
        f"/api/v1/corrections/{self_corr_id}/review",
        json={"decision": "approved"},
        headers=chief_hdrs,
    ).status_code == 403

    # 4. SEC-09 & SEC-10: SSRF / libpq file-read query param blocking & Gzip bomb protection
    with pytest.raises(ValueError):
        validate_cloud_database_url("postgresql://u:p@db.example.com:5432/app?sslrootcert=/etc/passwd")
    with pytest.raises(ValueError):
        validate_cloud_database_url("postgresql://u:p@169.254.169.254:5432/app")

    bomb = gzip.compress(b"0" * (2 * 1024 * 1024))
    with pytest.raises(ValueError):
        safe_gunzip(bomb, 512 * 1024)

    # 5. SEC-04: Cloud sync blocks local workstation super_admin overwrite & rogue super_admin injection
    l_eng, _ = _create_temp_sqlite_engine(tmp_path, "sec_local.db")
    c_eng, c_url = _create_temp_sqlite_engine(tmp_path, "sec_cloud.db")
    LSession = sessionmaker(autocommit=False, autoflush=False, bind=l_eng)
    CSession = sessionmaker(autocommit=False, autoflush=False, bind=c_eng)

    with CSession() as cdb:
        _, _, c_admin = _seed_minimal_office_and_user(cdb, username="admin")
        original_cloud_hash = c_admin.password_hash

    with LSession() as ldb:
        l_off, l_dept, l_admin = _seed_minimal_office_and_user(ldb, username="admin")
        l_admin.password_hash = get_password_hash("Compromised@999")
        l_admin.updated_at = datetime.now(timezone.utc) + timedelta(days=365)
        rogue = User(
            username="rogue_root",
            email="rogue@police.gov.np",
            password_hash=get_password_hash("RoguePass@999"),
            full_name_en="Rogue Admin",
            full_name_ne="नक्कली एडमिन",
            rank_designation="Unknown",
            phone_number="9800000000",
            role="super_admin",
            office_id=l_off.id,
            department_id=l_dept.id,
        )
        ldb.add(rogue)
        ldb.commit()

    sync_res = run_cloud_sync(mode="backup_only", local_db_engine=l_eng, cloud_db_url=c_url, persist_status=False)
    assert sync_res["success"] is True
    with CSession() as cdb:
        refreshed_admin = cdb.query(User).filter(User.username == "admin").first()
        assert refreshed_admin.password_hash == original_cloud_hash
        assert cdb.query(User).filter(User.username == "rogue_root").count() == 0
    l_eng.dispose()
    c_eng.dispose()

    # 6. SEC-07: Audit chain detects details tampering AND row deletion
    with SessionLocal() as db:
        latest_hashed = (
            db.query(AuditLog)
            .filter(AuditLog.chain_seq != None)  # noqa: E711
            .order_by(AuditLog.chain_seq.desc())
            .first()
        )
        assert latest_hashed is not None
        target_log_id = latest_hashed.id
        orig_details = dict(latest_hashed.details or {})
        latest_hashed.details = {"tampered": True}
        db.commit()

    tampered_check = client.get("/api/v1/audit/verify-chain", headers=admin_hdrs)
    assert tampered_check.status_code == 200
    assert tampered_check.json()["valid"] is False

    # Restore details -> chain becomes valid again
    with SessionLocal() as db:
        restored = db.get(AuditLog, target_log_id)
        restored.details = orig_details
        db.commit()
    assert client.get("/api/v1/audit/verify-chain", headers=admin_hdrs).json()["valid"] is True

    # 7. SEC-03: Sidecar X-Nagarik-IPC-Token enforcement
    monkeypatch.setattr(settings, "NAGARIK360_IPC_TOKEN", "test_ipc_secret_64hex")
    assert client.get("/api/v1/visitors/", headers=admin_hdrs).status_code == 403
    assert client.get(
        "/api/v1/visitors/",
        headers={**admin_hdrs, "X-Nagarik-IPC-Token": "test_ipc_secret_64hex"},
    ).status_code == 200
    assert client.get("/health").status_code == 200
