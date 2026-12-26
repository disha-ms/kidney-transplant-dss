import pytest
from fastapi.testclient import TestClient
# pyrefly: ignore [missing-import]
from backend.app.main import app

client = TestClient(app)

# ---------------------------------------------------------------------------
# CASE 1: Ideal / Compatible Pair
# ---------------------------------------------------------------------------
def test_case_1_ideal_compatible_pair():
    payload = {
        "donor": {
            "id": "D-IDEAL-01",
            "age": 28,
            "gender": "Male",
            "blood_group": "O+",
            "hla_a1": "A2",
            "hla_a2": "A1",
            "hla_b1": "B7",
            "hla_b2": "B8",
            "hla_dr1": "DR1",
            "hla_dr2": "DR4",
            "creatinine": 0.85,
            "diabetes": False,
            "hypertension": False,
            "infection": False,
            "malignancy": False
        },
        "recipient": {
            "id": "R-IDEAL-01",
            "age": 30,
            "gender": "Female",
            "blood_group": "O+",
            "hla_a1": "A2",
            "hla_a2": "A1",
            "hla_b1": "B7",
            "hla_b2": "B8",
            "hla_dr1": "DR1",
            "hla_dr2": "DR4",
            "pra": 0.0,
            "crossmatch": "negative",
            "egfr": 12.5,
            "diabetes": False,
            "hypertension": False,
            "infection": False,
            "other_comorbidities": "none"
        }
    }
    response = client.post("/api/assess", json=payload)
    assert response.status_code == 200, f"Assess failed: {response.text}"
    data = response.json()
    assert data["abo_result"] == "compatible"
    assert data["hla_mismatch"] == 0
    assert data["crossmatch"] == "negative"
    assert data["pra_category"] == "Low sensitization"
    assert "IDEAL" in data["tier"]
    assert data["requires_clinician_review"] is False
    assert len(data["steps"]) == 5
    assert len(data["evidence"]) > 0
    assert len(data["explanation"]) > 0

# ---------------------------------------------------------------------------
# CASE 2: Contraindicated / Incompatible Pair
# ---------------------------------------------------------------------------
def test_case_2_incompatible_contraindicated_pair():
    payload = {
        "donor": {
            "id": "D-CONTRA-02",
            "age": 69,
            "gender": "Male",
            "blood_group": "A+",
            "hla_a1": "A24",
            "hla_a2": "A11",
            "hla_b1": "B35",
            "hla_b2": "B51",
            "hla_dr1": "DR7",
            "hla_dr2": "DR11",
            "creatinine": 2.1,
            "diabetes": True,
            "hypertension": True,
            "infection": True,
            "malignancy": False
        },
        "recipient": {
            "id": "R-CONTRA-02",
            "age": 68,
            "gender": "Female",
            "blood_group": "B+",
            "hla_a1": "A2",
            "hla_a2": "A1",
            "hla_b1": "B7",
            "hla_b2": "B8",
            "hla_dr1": "DR1",
            "hla_dr2": "DR4",
            "pra": 90.0,
            "crossmatch": "positive",
            "egfr": 5.0,
            "diabetes": True,
            "hypertension": True,
            "infection": False,
            "other_comorbidities": "active malignancy"
        }
    }
    response = client.post("/api/assess", json=payload)
    assert response.status_code == 200, f"Assess failed: {response.text}"
    data = response.json()
    assert data["abo_result"] == "incompatible"
    assert data["hla_mismatch"] == 6
    assert data["crossmatch"] == "positive"
    assert data["pra_category"] == "High sensitization"
    assert "NOT ELIGIBLE" in data["tier"] or "HIGH-RISK" in data["tier"]
    assert data["requires_clinician_review"] is True
    assert len(data["rule_flags"]) > 0
    assert len(data["steps"]) == 5

# ---------------------------------------------------------------------------
# CASE 3: Intermediate / Acceptable Pair
# ---------------------------------------------------------------------------
def test_case_3_intermediate_pair():
    payload = {
        "donor": {
            "id": "D-INTER-03",
            "age": 45,
            "gender": "Female",
            "blood_group": "O+",
            "hla_a1": "A2",
            "hla_a2": "A3",
            "hla_b1": "B7",
            "hla_b2": "B44",
            "hla_dr1": "DR1",
            "hla_dr2": "DR15",
            "creatinine": 1.1,
            "diabetes": False,
            "hypertension": True,
            "infection": False,
            "malignancy": False
        },
        "recipient": {
            "id": "R-INTER-03",
            "age": 48,
            "gender": "Male",
            "blood_group": "A+",
            "hla_a1": "A2",
            "hla_a2": "A1",
            "hla_b1": "B7",
            "hla_b2": "B8",
            "hla_dr1": "DR1",
            "hla_dr2": "DR4",
            "pra": 35.0,
            "crossmatch": "negative",
            "egfr": 9.0,
            "diabetes": False,
            "hypertension": True,
            "infection": False,
            "other_comorbidities": "hypertension"
        }
    }
    response = client.post("/api/assess", json=payload)
    assert response.status_code == 200, f"Assess failed: {response.text}"
    data = response.json()
    assert data["abo_result"] == "compatible"
    assert data["crossmatch"] == "negative"
    assert data["pra_category"] == "Moderate sensitization"
    assert "ACCEPTABLE" in data["tier"] or "HIGH-RISK" in data["tier"]
    assert len(data["steps"]) == 5

# ---------------------------------------------------------------------------
# Validation & Error Handling Tests
# ---------------------------------------------------------------------------
def test_missing_required_fields():
    payload = {
        "donor": {
            "id": "D-MISSING",
            "age": 30
            # missing required blood_group, HLA alleles, creatinine
        },
        "recipient": {
            "id": "R-MISSING",
            "age": 35,
            "blood_group": "O+"
        }
    }
    response = client.post("/api/assess", json=payload)
    assert response.status_code == 422
    data = response.json()
    assert "errors" in data or "detail" in data

def test_invalid_blood_group():
    payload = {
        "donor": {
            "id": "D-INV-BG", "age": 30, "gender": "Male", "blood_group": "INVALID_BG",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "creatinine": 1.0,
            "diabetes": False, "hypertension": False, "infection": False, "malignancy": False
        },
        "recipient": {
            "id": "R-INV-BG", "age": 35, "gender": "Female", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 10.0, "crossmatch": "negative",
            "egfr": 10.0, "diabetes": False, "hypertension": False, "infection": False,
            "other_comorbidities": "none"
        }
    }
    response = client.post("/api/assess", json=payload)
    assert response.status_code == 422

def test_invalid_numeric_values():
    payload = {
        "donor": {
            "id": "D-INV-NUM", "age": -5, "gender": "Male", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "creatinine": -2.0,
            "diabetes": False, "hypertension": False, "infection": False, "malignancy": False
        },
        "recipient": {
            "id": "R-INV-NUM", "age": 35, "gender": "Female", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 150.0, "crossmatch": "negative",
            "egfr": -10.0, "diabetes": False, "hypertension": False, "infection": False,
            "other_comorbidities": "none"
        }
    }
    response = client.post("/api/assess", json=payload)
    assert response.status_code == 422

def test_invalid_crossmatch_value():
    payload = {
        "donor": {
            "id": "D-INV-CM", "age": 30, "gender": "Male", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "creatinine": 1.0,
            "diabetes": False, "hypertension": False, "infection": False, "malignancy": False
        },
        "recipient": {
            "id": "R-INV-CM", "age": 35, "gender": "Female", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 10.0, "crossmatch": "unknown_value",
            "egfr": 10.0, "diabetes": False, "hypertension": False, "infection": False,
            "other_comorbidities": "none"
        }
    }
    response = client.post("/api/assess", json=payload)
    assert response.status_code == 422

def test_system_validation_endpoint():
    response = client.get("/api/system/validate")
    assert response.status_code == 200
    data = response.json()
    assert data["overall_status"] in ["PASS", "WARNING", "ERROR"]
    assert len(data["checks"]) >= 10
    check_names = [c["name"] for c in data["checks"]]
    assert "Backend API" in check_names
    assert "Database" in check_names
    assert "ML Model" in check_names
    assert "Agents" in check_names

def test_model_metrics_endpoint():
    response = client.get("/api/model/metrics")
    assert response.status_code == 200
    data = response.json()
    assert "precision" in data
    assert "recall" in data
    assert "auroc" in data
    assert "confusion_matrix" in data

def test_assessment_history_endpoint():
    response = client.get("/api/assessments")
    assert response.status_code == 200
    assert isinstance(response.json(), list)

def test_assessment_not_found():
    response = client.get("/api/assessments/99999999")
    assert response.status_code == 404

def test_donor_lookup_success_and_404():
    donor_payload = {
        "id": "D-LOOKUP-TEST",
        "age": 42,
        "gender": "Male",
        "blood_group": "A+",
        "hla_a1": "A1",
        "hla_a2": "A2",
        "hla_b1": "B7",
        "hla_b2": "B8",
        "hla_dr1": "DR1",
        "hla_dr2": "DR3",
        "creatinine": 1.1,
        "diabetes": False,
        "hypertension": False,
        "infection": False,
        "malignancy": False
    }
    # Create donor
    create_res = client.post("/api/donors", json=donor_payload)
    assert create_res.status_code == 200

    # Successful lookup
    get_res = client.get("/api/donors/D-LOOKUP-TEST")
    assert get_res.status_code == 200
    data = get_res.json()
    assert data["id"] == "D-LOOKUP-TEST"
    assert data["blood_group"] == "A+"
    assert data["age"] == 42

    # 404 lookup for nonexistent donor
    not_found_res = client.get("/api/donors/NONEXISTENT_DONOR_99999")
    assert not_found_res.status_code == 404

def test_recipient_lookup_success_and_404():
    recipient_payload = {
        "id": "R-LOOKUP-TEST",
        "age": 45,
        "gender": "Female",
        "blood_group": "B+",
        "hla_a1": "A1",
        "hla_a2": "A3",
        "hla_b1": "B7",
        "hla_b2": "B14",
        "hla_dr1": "DR1",
        "hla_dr2": "DR4",
        "pra": 15.0,
        "crossmatch": "negative",
        "egfr": 14.0,
        "diabetes": False,
        "hypertension": False,
        "infection": False,
        "other_comorbidities": "none"
    }
    # Create recipient
    create_res = client.post("/api/recipients", json=recipient_payload)
    assert create_res.status_code == 200

    # Successful lookup
    get_res = client.get("/api/recipients/R-LOOKUP-TEST")
    assert get_res.status_code == 200
    data = get_res.json()
    assert data["id"] == "R-LOOKUP-TEST"
    assert data["blood_group"] == "B+"
    assert data["crossmatch"] == "negative"

    # 404 lookup for nonexistent recipient
    not_found_res = client.get("/api/recipients/NONEXISTENT_RECIPIENT_99999")
    assert not_found_res.status_code == 404

