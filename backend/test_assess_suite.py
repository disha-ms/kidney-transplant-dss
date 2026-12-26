import json
from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

def test_endpoints():
    print("Testing /api/health...")
    r_health = client.get("/api/health")
    assert r_health.status_code == 200

    print("Testing /api/system/validate...")
    r_val = client.get("/api/system/validate")
    assert r_val.status_code == 200
    val_data = r_val.json()
    print(f"System Validation Status: {val_data['overall_status']} ({len(val_data['checks'])} checks evaluated)")

    print("Testing /api/model/metrics...")
    r_metrics = client.get("/api/model/metrics")
    assert r_metrics.status_code == 200
    metrics = r_metrics.json()
    print("Model Metrics:")
    print(json.dumps(metrics, indent=2))


    cases = [
        {
            "desc": "Young Compatible Pair (Ideal)",
            "donor": {
                "id": "D-TEST-1", "age": 32, "gender": "Male", "blood_group": "O+",
                "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
                "hla_dr1": "DR1", "hla_dr2": "DR4", "creatinine": 0.8,
                "diabetes": False, "hypertension": False, "infection": False, "malignancy": False
            },
            "recipient": {
                "id": "R-TEST-1", "age": 35, "gender": "Female", "blood_group": "O+",
                "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
                "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 5.0, "crossmatch": "negative",
                "egfr": 10.0, "diabetes": False, "hypertension": False, "infection": False,
                "other_comorbidities": "none"
            }
        },
        {
            "desc": "High PRA / Incompatible Pair (High Risk / Contraindication)",
            "donor": {
                "id": "D-TEST-2", "age": 68, "gender": "Male", "blood_group": "A+",
                "hla_a1": "A24", "hla_a2": "A11", "hla_b1": "B35", "hla_b2": "B51",
                "hla_dr1": "DR7", "hla_dr2": "DR11", "creatinine": 1.8,
                "diabetes": True, "hypertension": True, "infection": False, "malignancy": False
            },
            "recipient": {
                "id": "R-TEST-2", "age": 67, "gender": "Female", "blood_group": "B+",
                "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
                "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 85.0, "crossmatch": "positive",
                "egfr": 6.5, "diabetes": True, "hypertension": True, "infection": False,
                "other_comorbidities": "cardiovascular disease, obesity"
            }
        }
    ]

    for c in cases:
        print(f"\n--- Testing: {c['desc']} ---")
        payload = {"donor": c["donor"], "recipient": c["recipient"]}
        res = client.post("/api/assess", json=payload)
        assert res.status_code == 200, f"Assess failed: {res.text}"
        data = res.json()
        print(f"Tier: {data['tier']}")
        print(f"ML Risk Score: {data['risk_score'] * 100:.2f}%")
        print(f"ABO: {data['abo_result']}, HLA Mismatch: {data['hla_mismatch']}, Crossmatch: {data['crossmatch']}")
        print(f"Rule Flags ({len(data['rule_flags'])}): {data['rule_flags']}")
        print(f"Requires Review: {data['requires_clinician_review']}")
        print(f"Agent Steps ({len(data['steps'])}): {[s['agent'] for s in data['steps']]}")

    print("\n>>> ALL MULTI-SCENARIO TESTS PASSED SUCCESSFULLY! <<<")

if __name__ == "__main__":
    test_endpoints()
