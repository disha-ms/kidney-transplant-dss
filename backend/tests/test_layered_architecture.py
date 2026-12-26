import pytest
from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

def test_layer1_pass_status():
    """Verify that a clean compatible pair achieves Layer 1 PASS."""
    payload = {
        "donor": {
            "id": "D-L1-PASS", "age": 30, "gender": "Male", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "creatinine": 0.9,
            "diabetes": False, "hypertension": False, "infection": False, "malignancy": False
        },
        "recipient": {
            "id": "R-L1-PASS", "age": 32, "gender": "Female", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 5.0, "crossmatch": "negative",
            "egfr": 15.0, "diabetes": False, "hypertension": False, "infection": False,
            "other_comorbidities": "none"
        }
    }
    res = client.post("/api/assess", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["rules_status"] == "PASS"
    assert "PASS" in data["tier"]
    assert data["requires_clinician_review"] is False
    assert len(data["contraindications"]) == 0

def test_layer1_hla_mismatch_is_graded_not_hard_fail():
    """
    Verify that 6/6 HLA mismatch alone is NOT a hard FAIL in Layer 1,
    but an advisory FLAG, and is evaluated as graded risk in Layer 2.
    """
    payload = {
        "donor": {
            "id": "D-HLA-6MIS", "age": 30, "gender": "Male", "blood_group": "O+",
            "hla_a1": "A24", "hla_a2": "A33", "hla_b1": "B51", "hla_b2": "B52",
            "hla_dr1": "DR11", "hla_dr2": "DR12", "creatinine": 0.9,
            "diabetes": False, "hypertension": False, "infection": False, "malignancy": False
        },
        "recipient": {
            "id": "R-HLA-6MIS", "age": 32, "gender": "Female", "blood_group": "O+",
            "hla_a1": "A1", "hla_a2": "A2", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 5.0, "crossmatch": "negative",
            "egfr": 15.0, "diabetes": False, "hypertension": False, "infection": False,
            "other_comorbidities": "none"
        }
    }
    res = client.post("/api/assess", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["hla_mismatch"] == 6
    # Layer 1 must NOT be FAIL for HLA mismatch alone!
    assert data["rules_status"] == "FLAG"
    assert "FAIL" not in data["rules_status"]
    assert len(data["contraindications"]) == 0
    # Layer 2 risk reflects model inference
    assert data["risk_score"] > 0
    # Explainable risk factor for HLA mismatch is present
    hla_rf = [rf for rf in data["risk_factors"] if "HLA" in rf["name"]]
    assert len(hla_rf) > 0
    assert hla_rf[0]["severity"] == "HIGH"

def test_layer1_fail_precedence_over_flag():
    """
    Verify that FAIL strictly takes precedence over FLAG when both contraindications
    and advisory flags are triggered.
    """
    payload = {
        "donor": {
            "id": "D-L1-FAIL", "age": 68, "gender": "Male", "blood_group": "A+",
            "hla_a1": "A24", "hla_a2": "A33", "hla_b1": "B51", "hla_b2": "B52",
            "hla_dr1": "DR11", "hla_dr2": "DR12", "creatinine": 2.2, # causes FLAG
            "diabetes": True, "hypertension": True, "infection": False, "malignancy": False
        },
        "recipient": {
            "id": "R-L1-FAIL", "age": 69, "gender": "Female", "blood_group": "B+", # causes FAIL (ABO)
            "hla_a1": "A1", "hla_a2": "A2", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 85.0, "crossmatch": "positive", # causes FAIL (Crossmatch)
            "egfr": 8.0, "diabetes": True, "hypertension": True, "infection": False,
            "other_comorbidities": "none"
        }
    }
    res = client.post("/api/assess", json=payload)
    assert res.status_code == 200
    data = res.json()
    # FAIL must strictly take precedence over FLAG!
    assert data["rules_status"] == "FAIL"
    assert "FAIL" in data["tier"]
    assert len(data["contraindications"]) >= 2
    assert data["requires_clinician_review"] is True

def test_rag_grounding_status_verified():
    """Verify that RAG retrieves evidence and marks grounding_status as VERIFIED."""
    payload = {
        "donor": {
            "id": "D-RAG-01", "age": 35, "gender": "Male", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "creatinine": 1.0,
            "diabetes": False, "hypertension": False, "infection": False, "malignancy": False
        },
        "recipient": {
            "id": "R-RAG-01", "age": 40, "gender": "Female", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 10.0, "crossmatch": "negative",
            "egfr": 14.0, "diabetes": False, "hypertension": False, "infection": False,
            "other_comorbidities": "none"
        }
    }
    res = client.post("/api/assess", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert "grounding_status" in data
    assert data["grounding_status"] == "VERIFIED"
    assert len(data["evidence"]) > 0
    # Check that each evidence item has valid real metadata
    for ev in data["evidence"]:
        assert ev["source"] is not None
        assert ev["relevance_score"] > 0
        assert len(ev["passage"]) > 10

def test_rag_guided_retrieval_triggers():
    """Verify that triggered rules and key ML risk drivers guide RAG retrieval topics."""
    payload = {
        "donor": {
            "id": "D-RAG-GUIDE", "age": 67, "gender": "Male", "blood_group": "A+",
            "hla_a1": "A24", "hla_a2": "A33", "hla_b1": "B51", "hla_b2": "B52",
            "hla_dr1": "DR11", "hla_dr2": "DR12", "creatinine": 2.4,
            "diabetes": True, "hypertension": True, "infection": True, "malignancy": False
        },
        "recipient": {
            "id": "R-RAG-GUIDE", "age": 68, "gender": "Female", "blood_group": "B+",
            "hla_a1": "A1", "hla_a2": "A2", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 90.0, "crossmatch": "positive",
            "egfr": 6.0, "diabetes": True, "hypertension": True, "infection": False,
            "other_comorbidities": "active malignancy"
        }
    }
    res = client.post("/api/assess", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["grounding_status"] == "VERIFIED"
    evidence_topics = [ev.get("topic") for ev in data["evidence"] if ev.get("topic")]
    assert len(evidence_topics) > 0
    # Verify clinical explanation mentions Grounding Status
    assert "Grounding" in data["explanation"]

def test_rag_citations_no_hallucinations():
    """Verify that all evidence passages strictly originate from the local guidelines document."""
    from pathlib import Path
    kb_file = Path("knowledge_base/transplant_compatibility_guidelines.txt")
    if not kb_file.exists():
        kb_file = Path("../knowledge_base/transplant_compatibility_guidelines.txt")
    assert kb_file.exists(), "Guidelines knowledge base file must exist"
    kb_text = kb_file.read_text(encoding="utf-8")

    payload = {
        "donor": {
            "id": "D-RAG-GEN", "age": 45, "gender": "Male", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A3", "hla_b1": "B7", "hla_b2": "B44",
            "hla_dr1": "DR4", "hla_dr2": "DR15", "creatinine": 1.1,
            "diabetes": False, "hypertension": False, "infection": False, "malignancy": False
        },
        "recipient": {
            "id": "R-RAG-GEN", "age": 50, "gender": "Female", "blood_group": "A+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 25.0, "crossmatch": "negative",
            "egfr": 11.0, "diabetes": False, "hypertension": False, "infection": False,
            "other_comorbidities": "none"
        }
    }
    res = client.post("/api/assess", json=payload)
    assert res.status_code == 200
    data = res.json()
    for ev in data["evidence"]:
        # Clean words sequence to verify genuine knowledge-base passage source
        clean_passage = " ".join(ev["passage"].split())
        words = clean_passage.split()
        # Check that a 4-word sequence from the passage exists in the knowledge base
        phrase = " ".join(words[2:6]) if len(words) >= 6 else clean_passage
        clean_kb = " ".join(kb_text.split())
        assert phrase in clean_kb, f"Passage phrase '{phrase}' not found in actual knowledge base!"
