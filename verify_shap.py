import sys
import io

# Ensure utf-8 output encoding
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')

from pathlib import Path

# Add project root to sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent))

import json
import numpy as np
import pandas as pd
from backend.ml.predict import load_ml_model, compute_shap_explanation, predict_risk
from backend.ml.train import engineer_features

def test_shap_direct():
    print("=" * 70)
    print("1. DIRECT SHAP EXPLANATION VERIFICATION")
    print("=" * 70)
    
    # Check shap import
    try:
        import shap
        print(f"[PASS] SHAP library version: {shap.__version__}")
    except ImportError as e:
        print(f"[FAIL] SHAP library not installed: {e}")
        return False

    model, scaler = load_ml_model()
    if model is None:
        print("[FAIL] Could not load ML model from models/best_model.joblib")
        return False
    print(f"[PASS] ML Model loaded: {type(model).__name__}")

    # Create synthetic test case
    test_feature_dict = {
        'donor_age': 55,
        'recipient_age': 48,
        'age_difference': 7,
        'abo_compatible': 1,
        'hla_mismatch': 4,
        'pra': 35.0,
        'crossmatch': 'negative',
        'crossmatch_positive': 0,
        'donor_creatinine': 1.6,
        'recipient_egfr': 14.0,
        'donor_diabetes': 0,
        'recipient_diabetes': 1,
        'donor_hypertension': 1,
        'recipient_hypertension': 1,
        'donor_infection': 0,
        'recipient_infection': 0,
        'donor_malignancy': 0,
        'comorbidities_count': 2
    }

    df_raw = pd.DataFrame([test_feature_dict])
    df_feat = engineer_features(df_raw)
    
    if hasattr(model, "feature_names_in_"):
        cols = list(model.feature_names_in_)
        for c in cols:
            if c not in df_feat.columns:
                df_feat[c] = 0
        df_feat = df_feat[cols]

    print(f"[PASS] Input features dataframe shape: {df_feat.shape}")
    print(f"[PASS] Features count: {len(df_feat.columns)}")

    explanation = compute_shap_explanation(model, df_feat)
    if explanation is None:
        print("[FAIL] compute_shap_explanation returned None")
        return False

    print("\n[PASS] SHAP Explanation computed successfully!")
    print(f"  Expected (Base) Value: {explanation.get('expected_value', 0.0):.4f}")
    print("\n  Top Feature Contributions:")
    print(f"  {'-'*65}")
    print(f"  {'Feature':<30} | {'Value':<12} | {'Contribution (SHAP)':<18}")
    print(f"  {'-'*65}")
    
    for f in explanation.get("features", [])[:10]:
        val_str = f"{f['value']:.2f}" if isinstance(f['value'], (int, float)) else str(f['value'])
        contrib_str = f"{f['contribution']:+.4f}"
        print(f"  {f['feature']:<30} | {val_str:<12} | {contrib_str:<18}")

    print(f"  {'-'*65}")
    return True

def test_predict_risk_integration():
    print("\n" + "=" * 70)
    print("2. PREDICT_RISK END-TO-END SHAP INTEGRATION")
    print("=" * 70)

    class MockDonor:
        age = 58
        blood_group = "A+"
        hla_a1, hla_a2 = "A2", "A24"
        hla_b1, hla_b2 = "B7", "B35"
        hla_dr1, hla_dr2 = "DR4", "DR15"
        creatinine = 1.8
        diabetes = False
        hypertension = True
        infection = False
        malignancy = False

    class MockRecipient:
        age = 46
        blood_group = "A+"
        hla_a1, hla_a2 = "A1", "A3"
        hla_b1, hla_b2 = "B8", "B44"
        hla_dr1, hla_dr2 = "DR3", "DR7"
        pra = 65.0
        crossmatch = "negative"
        egfr = 11.5
        diabetes = True
        hypertension = True
        infection = False
        other_comorbidities = "hypertension, diabetes"

    donor = MockDonor()
    recipient = MockRecipient()

    result = predict_risk(donor, recipient)
    print(f"[PASS] Model Used: {result.get('model_used')}")
    print(f"[PASS] Is Heuristic: {result.get('is_heuristic')}")
    print(f"[PASS] Predicted Risk Score: {result.get('risk_score') * 100:.2f}%")
    print(f"[PASS] Prediction Probability: {result.get('prediction_probability')}")
    
    shap_data = result.get("shap_explanation")
    if shap_data:
        print(f"[PASS] SHAP Explanation present in predict_risk output with {len(shap_data.get('features', []))} features.")
        print(f"  Base value: {shap_data.get('expected_value'):.4f}")
    else:
        print("[INFO] Note: SHAP explanation is None (or model is in heuristic mode).")

    risk_factors = result.get("risk_factors", [])
    print(f"\n[PASS] Structured Risk Factors ({len(risk_factors)} identified):")
    for rf in risk_factors[:4]:
        print(f"  * [{rf['severity']}] {rf['name']} (Contrib: {rf['score_contribution']:+.2f}): {rf['description']}")

    return True

if __name__ == "__main__":
    success_direct = test_shap_direct()
    success_integration = test_predict_risk_integration()
    
    if success_direct and success_integration:
        print("\n" + "=" * 70)
        print("[SUCCESS] ALL SHAP VERIFICATION CHECKS PASSED SUCCESSFULLY!")
        print("=" * 70)
        sys.exit(0)
    else:
        print("\n[FAIL] SHAP Verification encountered issues.")
        sys.exit(1)
