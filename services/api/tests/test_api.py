import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"

def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert "Nagarik360" in data["system"]

def test_list_departments():
    response = client.get("/api/v1/departments/")
    assert response.status_code == 200
    data = response.json()
    assert "departments" in data
    assert len(data["departments"]) >= 1

def test_list_officers():
    response = client.get("/api/v1/officers/")
    assert response.status_code == 200
    data = response.json()
    assert "officers" in data
    assert len(data["officers"]) >= 1

def test_visitor_register_crud():
    # 1. Get visitors
    get_res = client.get("/api/v1/visitors/")
    assert get_res.status_code == 200
    data = get_res.json()
    assert "records" in data
    assert "stats" in data

    # 2. Create new visitor entry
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
    post_res = client.post("/api/v1/visitors/", json=create_payload)
    assert post_res.status_code == 201
    post_data = post_res.json()
    assert post_data["success"] is True
    record_id = post_data["record"]["id"]

    # 3. Checkout visitor
    patch_res = client.patch(f"/api/v1/visitors/{record_id}", json={"checkout": True})
    assert patch_res.status_code == 200
    patch_data = patch_res.json()
    assert patch_data["success"] is True
    assert patch_data["record"]["departure_time"] is not None

def test_ai_suggestion():
    payload = {
        "work_description": "नाता प्रमाणित सम्बन्धी सिफारिस पत्र माग"
    }
    response = client.post("/api/v1/ai/suggest", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "recommendedDepartment" in data
    assert "matches" in data
    assert len(data["matches"]) >= 1

def test_ai_query():
    payload = {
        "query": "कति वटा काम नभएका केस छन्?"
    }
    response = client.post("/api/v1/ai/query", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "answer" in data

def test_audit_logs():
    response = client.get("/api/v1/audit/")
    assert response.status_code == 200
    data = response.json()
    assert "logs" in data
    assert "total" in data


def test_requests_crud_and_status_update():
    # 1. Create request
    create_payload = {
        "citizen_name": "राम बहादुर थापा",
        "citizen_phone": "९८५१२३४५६७",
        "title": "सडक ढल निकास तथा पानी जमेको समस्या",
        "description": "सडक अगाडि ढल थुनिएर आवतजावतमा कठिनाई",
        "category": "पूर्वाधार",
        "priority": "high",
        "registration_date_bs": "२०८१।०५।३०"
    }
    res = client.post("/api/v1/requests/", json=create_payload)
    assert res.status_code == 201
    created = res.json()
    assert created["success"] is True
    case_id = created["case_id"]

    # 2. Get request details
    get_res = client.get(f"/api/v1/requests/{case_id}")
    assert get_res.status_code == 200
    details = get_res.json()
    assert details["case_id"] == case_id
    assert details["status"] == "registered"

    # 3. Update status & add justification
    patch_res = client.patch(
        f"/api/v1/requests/{case_id}",
        json={"status": "in_progress", "justification": "स्थलगत निरीक्षण टोली खटाइयो"}
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "in_progress"

    # 4. Add milestone
    mile_res = client.post(
        f"/api/v1/requests/{case_id}/milestones",
        json={"milestone": "स्थलगत निरीक्षण", "description": "प्राविधिक टोलीले स्थलगत नापजाँच सम्पन्न गर्यो"}
    )
    assert mile_res.status_code == 200
    assert mile_res.json()["success"] is True

def test_reports_summary():
    res = client.get("/api/v1/reports/summary")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "success"
    assert "kpi" in data
    assert "total_visitors" in data["kpi"]
    assert "resolution_rate" in data["kpi"]
    assert "department_breakdown" in data
    assert len(data["department_breakdown"]) >= 1

def test_officer_crud():
    unique_suffix = "test_user_99"
    payload = {
        "username": unique_suffix,
        "email": f"{unique_suffix}@police.gov.np",
        "password": "Password@123",
        "full_name_en": "Test Officer",
        "full_name_ne": "परीक्षण अधिकृत",
        "rank_designation": "प्रहरी सहायक निरीक्षक",
        "role": "department_officer",
        "badge_number": "POL-TEST-99"
    }
    res = client.post("/api/v1/officers/", json=payload)
    assert res.status_code in [201, 400] # 201 if first time, 400 if already created
