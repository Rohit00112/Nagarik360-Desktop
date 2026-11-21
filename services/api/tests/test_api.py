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
