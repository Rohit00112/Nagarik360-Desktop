from datetime import timedelta
import io
import uuid
import pytest
from fastapi.testclient import TestClient
from app.main import app, seed_initial_police_data
from app.core.permissions import get_nepal_today

seed_initial_police_data()
client = TestClient(app)


_SEEDED_PASSWORDS = {
    "admin": "Admin@123",
    "chief_morang": "Chief@123",
    "gunaso_morang": "Gunaso@123",
    "reception": "Reception@123",
    "lekhadhikari": "Officer@123",
    "dsp_ram": "Officer@123",
    "taluk_koshi": "Taluk@123",
    "auditor": "Audit@123",
}


def get_auth_headers(username: str, password: str | None = None) -> dict:
    pwd = password or _SEEDED_PASSWORDS[username]
    login_res = client.post("/api/v1/auth/login", json={"username": username, "password": pwd})
    assert login_res.status_code == 200, login_res.text
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    assert "Nagarik360" in response.json()["system"]


def test_list_departments():
    response = client.get("/api/v1/departments/", headers=get_auth_headers("admin"))
    assert response.status_code == 200
    data = response.json()
    assert "departments" in data
    assert len(data["departments"]) >= 10


def test_list_officers():
    response = client.get("/api/v1/officers/", headers=get_auth_headers("admin"))
    assert response.status_code == 200
    data = response.json()
    assert "officers" in data
    assert "permission_catalog" in data
    assert len(data["officers"]) >= 5


def test_visitor_register_crud():
    headers = get_auth_headers("admin")
    get_res = client.get("/api/v1/visitors/", headers=headers)
    assert get_res.status_code == 200
    data = get_res.json()
    assert "records" in data
    assert "stats" in data

    create_payload = {
        "visitor_name": "प्रमोद अधिकारी",
        "address": "इलाम",
        "mobile_number": "९८०३३४४५५६",
        "vehicle_used": "पैदल",
        "work_description": "नाता प्रमाणित सम्बन्धी सिफारिस पत्र माग",
        "concerned_department": "प्रशासन शाखा (प्र.अ.)",
        "concerned_officer": "प्रशासन अधिकृत",
        "work_status": "काम भएको"
    }
    post_res = client.post("/api/v1/visitors/", json=create_payload, headers=headers)
    assert post_res.status_code == 201
    post_data = post_res.json()
    assert post_data["success"] is True
    record_id = post_data["record"]["id"]

    patch_res = client.patch(f"/api/v1/visitors/{record_id}", json={"checkout": True}, headers=headers)
    assert patch_res.status_code == 200
    patch_data = patch_res.json()
    assert patch_data["success"] is True
    assert patch_data["record"]["departure_time"] is not None


def test_ai_suggestion():
    payload = {"work_description": "नाता प्रमाणित सम्बन्धी सिफारिस पत्र माग"}
    response = client.post("/api/v1/ai/suggest", json=payload, headers=get_auth_headers("admin"))
    assert response.status_code == 200
    data = response.json()
    assert "recommendedDepartment" in data
    assert len(data["matches"]) >= 1


def test_ai_query():
    response = client.post("/api/v1/ai/query", json={"query": "कति वटा काम नभएका केस छन्?"}, headers=get_auth_headers("admin"))
    assert response.status_code == 200
    assert "answer" in response.json()


def test_audit_logs():
    response = client.get("/api/v1/audit/", headers=get_auth_headers("admin"))
    assert response.status_code == 200
    data = response.json()
    assert "logs" in data
    assert "total" in data


def test_requests_crud_and_status_update():
    headers = get_auth_headers("admin")
    create_payload = {
        "citizen_name": "राम बहादुर थापा",
        "citizen_phone": "९८५१२३४५६७",
        "title": "सडक ढल निकास तथा पानी जमेको समस्या",
        "description": "सडक अगाडि ढल थुनिएर आवतजावतमा कठिनाई",
        "category": "पूर्वाधार",
        "priority": "high",
        "registration_date_bs": "२०८१।०५।३०"
    }
    res = client.post("/api/v1/requests/", json=create_payload, headers=headers)
    assert res.status_code == 201
    case_id = res.json()["case_id"]

    get_res = client.get(f"/api/v1/requests/{case_id}", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json()["status"] == "registered"

    patch_res = client.patch(
        f"/api/v1/requests/{case_id}",
        json={"status": "in_progress", "justification": "स्थलगत निरीक्षण टोली खटाइयो"},
        headers=headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "in_progress"

    mile_res = client.post(
        f"/api/v1/requests/{case_id}/milestones",
        json={"milestone": "स्थलगत निरीक्षण", "description": "प्राविधिक टोलीले स्थलगत नापजाँच सम्पन्न गर्यो"},
        headers=headers,
    )
    assert mile_res.status_code == 200
    assert mile_res.json()["success"] is True


def test_reports_summary():
    res = client.get("/api/v1/reports/summary", headers=get_auth_headers("admin"))
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "success"
    assert "average_resolution_days" in data["kpi"]
    assert "average_delay_days" in data["kpi"]
    assert "grievance_summary" in data
    assert "office_breakdown" in data


def test_officer_crud_and_checkbox_permissions():
    admin_headers = get_auth_headers("admin")
    suffix = uuid.uuid4().hex[:6]
    unique = f"test_perm_{suffix}"
    payload = {
        "username": unique,
        "email": f"{unique}@police.gov.np",
        "password": "Password@123",
        "full_name_en": "Test Checkbox Officer",
        "full_name_ne": "परीक्षण अधिकार अधिकृत",
        "rank_designation": "प्रहरी सहायक निरीक्षक",
        "role": "department_officer",
        "badge_number": f"POL-{suffix}",
        "permissions": {
            "can_register_visitor": False,
            "can_view_own_department": True,
            "can_update_followup": True,
        }
    }
    res = client.post("/api/v1/officers/", json=payload, headers=admin_headers)
    assert res.status_code == 201, res.text
    officer_id = res.json()["officer"]["id"]

    # Initial login forces password change before any operational API call (SEC-08)
    temp_headers = get_auth_headers(unique, "Password@123")
    blocked_must_change = client.get("/api/v1/visitors/", headers=temp_headers)
    assert blocked_must_change.status_code == 403

    pw_chg = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "Password@123", "new_password": "UpdatedPass@456"},
        headers=temp_headers,
    )
    assert pw_chg.status_code == 200, pw_chg.text
    user_headers = {"Authorization": f"Bearer {pw_chg.json()['access_token']}"}

    # New officer cannot register visitors until ticked
    denied = client.post(
        "/api/v1/visitors/",
        json={
            "visitor_name": "अनुमति परीक्षण",
            "address": "मोरङ",
            "mobile_number": "9800001122",
            "work_description": "सिफारिस",
            "concerned_department": "प्रशासन शाखा"
        },
        headers=user_headers
    )
    assert denied.status_code == 403

    # Admin ticks can_register_visitor checkbox -> now permitted
    upd = client.patch(
        f"/api/v1/officers/{officer_id}",
        json={"permissions": {"can_register_visitor": True, "can_view_own_department": True}},
        headers=admin_headers
    )
    assert upd.status_code == 200
    assert upd.json()["officer"]["permissions"]["can_register_visitor"] is True


def test_one_day_edit_lock_and_approved_correction_workflow():
    reception_headers = get_auth_headers("reception")
    chief_headers = get_auth_headers("chief_morang")
    admin_headers = get_auth_headers("admin")

    # 1. Create a same-day record as reception -> direct edit succeeds
    today_res = client.post(
        "/api/v1/visitors/",
        json={
            "visitor_name": "सोही दिन सेवाग्राही",
            "address": "विराटनगर",
            "mobile_number": "9842000111",
            "work_description": "नाता प्रमाणित",
            "concerned_department": "प्रशासन शाखा",
            "work_status": "काम भएको"
        },
        headers=reception_headers
    )
    assert today_res.status_code == 201
    today_id = today_res.json()["record"]["id"]

    same_day_edit = client.patch(
        f"/api/v1/visitors/{today_id}",
        json={"address": "विराटनगर-४, मोरङ"},
        headers=reception_headers
    )
    assert same_day_edit.status_code == 200

    # 2. Create a yesterday record -> direct edit must be blocked (1-day lock)
    yesterday = (get_nepal_today() - timedelta(days=1)).isoformat()
    old_res = client.post(
        "/api/v1/visitors/",
        json={
            "visitor_name": "हिजोको सेवाग्राही",
            "address": "सुनसरी",
            "mobile_number": "9842000222",
            "work_description": "सिफारिस माग",
            "concerned_department": "प्रशासन शाखा",
            "work_status": "काम भएको",
            "registered_date_ad": yesterday
        },
        headers=reception_headers
    )
    assert old_res.status_code == 201
    old_id = old_res.json()["record"]["id"]

    blocked_rec = client.patch(
        f"/api/v1/visitors/{old_id}",
        json={"address": "गलत ठेगाना परिवर्तन"},
        headers=reception_headers
    )
    assert blocked_rec.status_code == 403

    blocked_admin = client.patch(
        f"/api/v1/visitors/{old_id}",
        json={"address": "प्रशासक प्रत्यक्ष परिवर्तन"},
        headers=admin_headers
    )
    assert blocked_admin.status_code == 403

    # 3. Request correction -> cannot apply before approval -> Chief approves -> Admin applies
    corr_res = client.post(
        "/api/v1/corrections/",
        json={
            "visitor_register_id": old_id,
            "proposed_changes": {"address": "सुनसरी, इटहरी-५"},
            "reason": "नागरिकता प्रमाणपत्र अनुसार वडा नम्बर संशोधन आवश्यक भएको।"
        },
        headers=reception_headers
    )
    assert corr_res.status_code == 201
    corr_id = corr_res.json()["correction_id"]

    apply_early = client.post(f"/api/v1/corrections/{corr_id}/apply", json={}, headers=admin_headers)
    assert apply_early.status_code == 400

    approve_res = client.post(
        f"/api/v1/corrections/{corr_id}/review",
        json={"decision": "approved", "approval_remarks": "प्रमाण जाँच गरी स्वीकृत"},
        headers=chief_headers
    )
    assert approve_res.status_code == 200

    apply_res = client.post(f"/api/v1/corrections/{corr_id}/apply", json={}, headers=admin_headers)
    assert apply_res.status_code == 200

    detail_res = client.get(f"/api/v1/visitors/{old_id}", headers=admin_headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["address"] == "सुनसरी, इटहरी-५"
    assert detail["latest_approved_correction"] is not None
    assert "कार्यालय" in detail["latest_approved_correction"]["approved_by_designation"]


def test_three_step_taluk_monitoring_and_branch_scoping():
    admin_headers = get_auth_headers("admin")
    taluk_headers = get_auth_headers("taluk_koshi")
    ram_headers = get_auth_headers("dsp_ram")

    # Taluk Koshi monitors Morang + Pathari, does not see HQ entries
    offices_taluk = client.get("/api/v1/offices/", headers=taluk_headers).json()["offices"]
    codes = {o["code"] for o in offices_taluk}
    assert "PROV-KOSHI" in codes
    assert "DIST-MORANG" in codes
    assert "AREA-PATHARI" in codes
    assert "NP-HQ" not in codes

    # Create a 4th-step deep office below AREA-PATHARI and confirm HQ (level 0) only monitors up to 3 steps down
    pathari_id = next(o["id"] for o in offices_taluk if o["code"] == "AREA-PATHARI")
    deep_code = f"BEAT_{uuid.uuid4().hex[:5].upper()}"
    deep_res = client.post(
        "/api/v1/offices/",
        json={
            "code": deep_code,
            "name_en": "Local Police Beat",
            "name_ne": "अस्थायी प्रहरी बिट",
            "office_type": "area_unit",
            "hierarchy_level": 4,
            "parent_office_id": pathari_id
        },
        headers=admin_headers
    )
    assert deep_res.status_code == 201
    hq_offices = client.get("/api/v1/offices/", headers=admin_headers).json()["offices"]
    hq_codes = {o["code"] for o in hq_offices}
    assert "AREA-PATHARI" in hq_codes  # Step 3 from NP-HQ
    assert deep_code not in hq_codes     # Step 4 excluded by 3-step limit

    # Branch officer (dsp_ram in CRIME_INVESTIGATION) does not see ACCOUNTS entries
    ram_visitors = client.get("/api/v1/visitors/", headers=ram_headers).json()["records"]
    assert all("लेखा" not in v["concerned_department"] for v in ram_visitors)


def test_ineligible_repeat_followup_grievance_and_file_upload():
    reception_headers = get_auth_headers("reception")
    gunaso_headers = get_auth_headers("gunaso_morang")
    ram_headers = get_auth_headers("dsp_ram")

    # 1. Ineligible closed requires reason
    bad_inelig = client.post(
        "/api/v1/visitors/",
        json={
            "visitor_name": "नहुनुपर्ने परीक्षण",
            "address": "मोरङ",
            "mobile_number": "9801112233",
            "work_description": "व्यक्तिगत जग्गा सिमाना",
            "concerned_department": "प्रशासन शाखा",
            "outcome_category": "ineligible_closed"
        },
        headers=reception_headers
    )
    assert bad_inelig.status_code == 400

    # 2. Repeat visitor + multi-step investigation follow-up
    v1_res = client.post(
        "/api/v1/visitors/",
        json={
            "visitor_name": "सीता माया गुरुङ",
            "address": "बेलबारी",
            "mobile_number": "9842556677",
            "work_description": "मोबाइल चोरी जाहेरी दर्ता तथा मुचुल्का",
            "concerned_department": "अनुसन्धान तथा अपराध नियन्त्रण शाखा",
            "work_status": "प्रक्रियामा",
            "outcome_category": "in_progress",
            "workflow_type": "jaheri_darta",
            "expected_days": 2
        },
        headers=reception_headers
    )
    assert v1_res.status_code == 201
    v1_id = v1_res.json()["record"]["id"]

    # Lookup previous by English digits finds the visitor
    lookup = client.get("/api/v1/visitors/lookup-previous?mobile=9842556677", headers=reception_headers).json()
    assert len(lookup["matches"]) >= 1

    # Link repeat visit
    v2_res = client.post(
        "/api/v1/visitors/",
        json={
            "visitor_name": "सीता माया गुरुङ",
            "address": "बेलबारी",
            "mobile_number": "9842556677",
            "work_description": "मोबाइल चोरी मुचुल्का फलो-अप",
            "concerned_department": "अनुसन्धान तथा अपराध नियन्त्रण शाखा",
            "work_status": "काम भएको",
            "outcome_category": "completed",
            "parent_visit_id": v1_id
        },
        headers=reception_headers
    )
    assert v2_res.status_code == 201
    assert v2_res.json()["record"]["is_repeat_visit"] is True
    assert v2_res.json()["record"]["visit_sequence"] >= 2

    # Log investigation stage on v1
    fu_res = client.post(
        f"/api/v1/visitors/{v1_id}/followup",
        json={
            "stage_name": "स्थलगत मुचुल्का सम्पन्न",
            "notes": "घटनास्थल मुचुल्का तयार गरी काम सम्पन्न गरिएको।",
            "outcome_status": "काम भएको",
            "outcome_category": "completed"
        },
        headers=ram_headers
    )
    assert fu_res.status_code == 200

    # 3. Upload written complaint file & create grievance with gist
    griev_res = client.post(
        "/api/v1/grievances/",
        json={
            "visitor_register_id": v1_id,
            "citizen_name": "सीता माया गुरुङ",
            "citizen_phone": "9842556677",
            "submission_mode": "written",
            "gist_category": "काम ढिलो भयो",
            "gist_summary": "मुचुल्का टोली आउन ढिलाइ भएको गुनासो",
            "full_narrative": "लिखित निवेदनको विस्तृत व्यहोरा।"
        },
        headers=reception_headers
    )
    assert griev_res.status_code == 201
    griev_id = griev_res.json()["grievance"]["id"]

    up_res = client.post(
        "/api/v1/attachments/upload",
        data={
            "entity_type": "grievance",
            "entity_id": griev_id,
            "document_category": "written_complaint",
            "notes": "लिखित निवेदन स्क्यान"
        },
        files={"file": ("complaint_letter.txt", io.BytesIO(b"Written complaint letter text"), "text/plain")},
        headers=reception_headers
    )
    assert up_res.status_code == 201
    att_id = up_res.json()["attachment"]["id"]

    dl_res = client.get(f"/api/v1/attachments/{att_id}/download", headers=reception_headers)
    assert dl_res.status_code == 200
    assert b"Written complaint" in dl_res.content

    just_res = client.patch(
        f"/api/v1/grievances/{griev_id}",
        json={
            "status": "resolved",
            "office_justification": "मुचुल्का टोली तत्काल खटाई समस्या समाधान गरिएको।"
        },
        headers=gunaso_headers
    )
    assert just_res.status_code == 200

    # Clean up test uploaded file
    del_res = client.delete(f"/api/v1/attachments/{att_id}", headers=reception_headers)
    assert del_res.status_code == 200


def test_login_validation_and_cors():
    ok_res = client.post("/api/v1/auth/login", json={"username": "admin", "password": "Admin@123"})
    assert ok_res.status_code == 200
    assert "access_token" in ok_res.json()

    bad_pw = client.post("/api/v1/auth/login", json={"username": "admin", "password": "wrong-password"})
    assert bad_pw.status_code == 401

    bad_user = client.post("/api/v1/auth/login", json={"username": "no_such_user", "password": "any"})
    assert bad_user.status_code == 401

    preflight = client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "http://localhost:4173",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "http://localhost:4173"

    # Production auth enforcement: reject anonymous, demo, mock tokens, and verify switch-profile is removed (SEC-05)
    assert client.get("/api/v1/visitors/").status_code == 401
    assert client.get("/api/v1/officers/").status_code == 401
    assert client.get("/api/v1/auth/profiles").status_code == 404
    assert client.get("/api/v1/visitors/", headers={"Authorization": "Bearer demo_token_admin_shift"}).status_code == 401
    assert client.get("/api/v1/visitors/", headers={"Authorization": "Bearer mock_token_super_admin"}).status_code == 401
    assert client.post("/api/v1/auth/switch-profile", json={"username": "admin"}).status_code == 404


def test_ai_progress_grouping_and_citizen_feedback():
    admin_headers = get_auth_headers("admin")
    reception_headers = get_auth_headers("reception")

    # 1. Create a pending jaheri_darta visitor case
    v_res = client.post(
        "/api/v1/visitors/",
        json={
            "visitor_name": "हरि माया राई",
            "address": "मोरङ",
            "mobile_number": "9842778899",
            "work_description": "सामान चोरी जाहेरी दर्ता तथा मुचुल्का सिफारिस",
            "concerned_department": "अनुसन्धान तथा अपराध नियन्त्रण शाखा",
            "work_status": "प्रक्रियामा",
            "outcome_category": "in_progress",
            "workflow_type": "jaheri_darta",
            "expected_days": 2,
        },
        headers=reception_headers,
    )
    assert v_res.status_code == 201
    vid = v_res.json()["record"]["id"]

    # 2. Check case-level progress analysis shows Completed vs Remaining + Suggested Next Action
    ci_res = client.get(f"/api/v1/ai/case-insights/{vid}", headers=admin_headers)
    assert ci_res.status_code == 200
    ci = ci_res.json()
    assert len(ci["completed_items"]) >= 1
    assert len(ci["remaining_items"]) >= 1
    assert ci["suggested_next_action_ne"]

    # Detail endpoint also includes progress_analysis & feedbacks
    det_res = client.get(f"/api/v1/visitors/{vid}", headers=admin_headers)
    assert det_res.status_code == 200
    assert "progress_analysis" in det_res.json()
    assert "feedbacks" in det_res.json()

    # 3. Record citizen feedback & verify AI sentiment/topics + action_taken
    fb_res = client.post(
        "/api/v1/feedback/",
        json={
            "visitor_register_id": vid,
            "citizen_name": "हरि माया राई",
            "citizen_phone": "9842778899",
            "rating": 2,
            "service_speed": "slow",
            "staff_behavior": "polite",
            "feedback_category": "समयपालना",
            "comments": "कर्मचारी व्यवहार राम्रो छ तर मुचुल्का र फलो-अप प्रक्रिया ढिलो भयो।",
        },
        headers=reception_headers,
    )
    assert fb_res.status_code == 201
    fb_data = fb_res.json()["feedback"]
    assert fb_data["ai_sentiment"] == "negative"
    assert "timeliness" in fb_data["ai_topics"]
    assert fb_data["validity_status"] == "valid"
    assert fb_data["work_progress_pct"] == 0

    act_res = client.patch(
        f"/api/v1/feedback/{fb_data['id']}",
        json={
            "action_taken": "मुचुल्का टोली तत्काल पठाइयो।",
            "validity_status": "valid",
            "work_status": "in_progress",
            "work_progress_pct": 60,
        },
        headers=admin_headers,
    )
    assert act_res.status_code == 200
    assert "मुचुल्का" in act_res.json()["feedback"]["action_taken"]
    assert act_res.json()["feedback"]["work_progress_pct"] == 60

    # 4. Portfolio insights (completed vs remaining + topic groups + valid feedback progress tracker)
    ins_res = client.get("/api/v1/ai/insights", headers=admin_headers)
    assert ins_res.status_code == 200
    ins = ins_res.json()
    assert ins["progress_summary"]["total"] >= 1
    assert len(ins["topic_groups"]) >= 1
    assert ins["feedback_insights"]["total_feedback"] >= 1
    assert ins["feedback_insights"]["valid_count"] >= 1
    assert len(ins["feedback_insights"]["valid_feedback_tracker"]) >= 1
    assert len(ins["feedback_insights"]["ai_recommendations"]) >= 1

    # 5. Natural language query covers completed vs remaining + valid feedback progress
    q_res = client.post(
        "/api/v1/ai/query",
        json={"query": "valid feedback ma kati work vako chha progress ra suggest garnuhos"},
        headers=admin_headers,
    )
    assert q_res.status_code == 200
    assert "Valid प्रतिक्रिया" in q_res.json()["answer"] or "समग्र प्रगति" in q_res.json()["answer"]
