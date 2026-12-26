import os
import joblib
from pathlib import Path
try:
    import pandas as pd
except Exception:
    pd = None
import numpy as np
from typing import Any, Dict, List, Optional, Tuple

from ..app.rules_engine import check_abo_compatibility, calculate_hla_mismatches

# Paths resolution for model artifacts
def _resolve_artifact_path(filename: str) -> Path:
    candidates = [
        Path("models") / filename,
        Path("../models") / filename,
        Path(__file__).resolve().parent.parent.parent / "models" / filename,
        Path(__file__).resolve().parent.parent / "models" / filename,
    ]
    for c in candidates:
        if c.exists():
            return c
    return candidates[0]

# Global cache for model and scaler
_model = None
_scaler = None
_preprocessor = None

def load_ml_model():
    global _model, _scaler, _preprocessor
    if _model is None:
        model_path = _resolve_artifact_path("best_model.joblib")
        scaler_path = _resolve_artifact_path("scaler.joblib")
        prep_path = _resolve_artifact_path("preprocessor.joblib")
        
        if model_path.exists():
            try:
                _model = joblib.load(model_path)
                if scaler_path.exists():
                    _scaler = joblib.load(scaler_path)
                if prep_path.exists():
                    _preprocessor = joblib.load(prep_path)
                print(f"ML Model loaded successfully from {model_path}")
            except Exception as e:
                print(f"Error loading ML model components: {e}")
        else:
            print(f"ML Model components not found at {model_path}. Prediction falling back to heuristic scoring.")
    return _model, _scaler

def get_comorbidity_count(comorbs_str: Any) -> int:
    if not comorbs_str:
        return 0
    if not isinstance(comorbs_str, str):
        return 0
    cleaned = comorbs_str.strip().lower()
    if cleaned in ["none", "", "null"]:
        return 0
    return len([c for c in cleaned.split(",") if c.strip()])

def extract_explainable_risk_factors(
    donor: Any, 
    recipient: Any, 
    features: Dict[str, Any], 
    risk_score: float, 
    abo_comp: bool, 
    hla_mismatch: int
) -> List[Dict[str, Any]]:
    """
    Extracts structured, explainable clinical and ML risk factors driving the transplant risk score.
    """
    factors: List[Dict[str, Any]] = []

    # 1. ABO Compatibility
    if not abo_comp:
        factors.append({
            "name": "ABO Incompatibility",
            "category": "Immunologic",
            "severity": "HIGH",
            "impact": "increases_risk",
            "score_contribution": 0.35,
            "description": f"Donor blood group ({getattr(donor, 'blood_group', 'Unknown')}) is incompatible with recipient ({getattr(recipient, 'blood_group', 'Unknown')}), requiring pre-transplant desensitization."
        })
    else:
        factors.append({
            "name": "ABO Compatibility",
            "category": "Immunologic",
            "severity": "PROTECTIVE",
            "impact": "decreases_risk",
            "score_contribution": -0.10,
            "description": f"Donor and recipient blood groups are ABO compatible."
        })

    # 2. HLA Mismatch (Layer 2 Graded ML Risk Feature)
    if hla_mismatch >= 5:
        factors.append({
            "name": f"High HLA Antigen Mismatch ({hla_mismatch}/6)",
            "category": "Immunologic",
            "severity": "HIGH",
            "impact": "increases_risk",
            "score_contribution": 0.25,
            "description": f"{hla_mismatch} out of 6 major HLA antigens are mismatched (Layer 2 graded risk feature; increases cellular and humoral rejection probability)."
        })
    elif hla_mismatch >= 3:
        factors.append({
            "name": f"Moderate HLA Antigen Mismatch ({hla_mismatch}/6)",
            "category": "Immunologic",
            "severity": "MEDIUM",
            "impact": "increases_risk",
            "score_contribution": 0.12,
            "description": f"Moderate HLA mismatch ({hla_mismatch}/6 loci) managed via standard baseline maintenance immunosuppression."
        })
    elif hla_mismatch >= 1:
        factors.append({
            "name": f"Low HLA Antigen Mismatch ({hla_mismatch}/6)",
            "category": "Immunologic",
            "severity": "PROTECTIVE",
            "impact": "decreases_risk",
            "score_contribution": -0.05,
            "description": f"Favorable low HLA antigenic disparity ({hla_mismatch}/6 loci), associated with superior graft tolerance."
        })
    elif hla_mismatch == 0:
        factors.append({
            "name": "Zero HLA Mismatch (0/6)",
            "category": "Immunologic",
            "severity": "PROTECTIVE",
            "impact": "decreases_risk",
            "score_contribution": -0.20,
            "description": "Complete 6-antigen HLA match confers superior graft survival and lowest rejection probability."
        })

    # 3. PRA Sensitization
    pra = float(getattr(recipient, 'pra', 0.0))
    if pra >= 80.0:
        factors.append({
            "name": f"High PRA Sensitization ({pra:.1f}%)",
            "category": "Immunologic",
            "severity": "HIGH",
            "impact": "increases_risk",
            "score_contribution": 0.28,
            "description": "High preformed panel reactive antibodies substantially elevate the hazard of acute antibody-mediated rejection (ABMR)."
        })
    elif pra >= 20.0:
        factors.append({
            "name": f"Moderate PRA Sensitization ({pra:.1f}%)",
            "category": "Immunologic",
            "severity": "MEDIUM",
            "impact": "increases_risk",
            "score_contribution": 0.10,
            "description": "Moderate pre-sensitization indicates presence of circulating anti-HLA antibodies."
        })
    else:
        factors.append({
            "name": f"Low PRA Sensitization ({pra:.1f}%)",
            "category": "Immunologic",
            "severity": "PROTECTIVE",
            "impact": "decreases_risk",
            "score_contribution": -0.08,
            "description": "Minimal circulating anti-HLA antibodies, favorable for post-transplant graft acceptance."
        })

    # 4. Crossmatch
    cm = str(getattr(recipient, 'crossmatch', 'negative')).strip().lower()
    if cm == "positive":
        factors.append({
            "name": "Positive Physical Crossmatch",
            "category": "Immunologic",
            "severity": "HIGH",
            "impact": "increases_risk",
            "score_contribution": 0.45,
            "description": "Positive lymphocytotoxic crossmatch indicates pre-existing donor-specific antibodies (DSA) with high risk of hyperacute rejection."
        })

    # 5. Donor Renal Status
    d_creat = float(getattr(donor, 'creatinine', 1.0))
    if d_creat > 2.0:
        factors.append({
            "name": f"Elevated Donor Creatinine ({d_creat:.2f} mg/dL)",
            "category": "Donor",
            "severity": "HIGH",
            "impact": "increases_risk",
            "score_contribution": 0.18,
            "description": "Donor kidney has pre-existing acute injury or reduced nephron function, increasing delayed graft function (DGF) risk."
        })
    elif d_creat > 1.4:
        factors.append({
            "name": f"Borderline Donor Creatinine ({d_creat:.2f} mg/dL)",
            "category": "Donor",
            "severity": "MEDIUM",
            "impact": "increases_risk",
            "score_contribution": 0.08,
            "description": "Donor creatinine is slightly elevated; close post-operative graft monitoring advised."
        })

    # 6. Age Disparity
    d_age = int(getattr(donor, 'age', 45))
    r_age = int(getattr(recipient, 'age', 50))
    age_gap = abs(d_age - r_age)
    if age_gap >= 30:
        factors.append({
            "name": f"Significant Age Disparity ({age_gap} years)",
            "category": "Demographic",
            "severity": "MEDIUM",
            "impact": "increases_risk",
            "score_contribution": 0.07,
            "description": f"A {age_gap}-year difference between donor ({d_age}y) and recipient ({r_age}y) can impact metabolic adaptation and longevity."
        })
    if d_age >= 65:
        factors.append({
            "name": f"Expanded Criteria Donor Age ({d_age}y)",
            "category": "Donor",
            "severity": "MEDIUM",
            "impact": "increases_risk",
            "score_contribution": 0.10,
            "description": "Advanced donor age is associated with lower glomerular filtration reserve and increased vulnerability to ischemia-reperfusion injury."
        })

    # 7. Comorbidities
    d_diab = bool(getattr(donor, 'diabetes', False))
    r_diab = bool(getattr(recipient, 'diabetes', False))
    d_htn = bool(getattr(donor, 'hypertension', False))
    r_htn = bool(getattr(recipient, 'hypertension', False))
    
    if d_diab or r_diab:
        factors.append({
            "name": "Diabetes Mellitus Comorbidity",
            "category": "Recipient",
            "severity": "MEDIUM",
            "impact": "increases_risk",
            "score_contribution": 0.08,
            "description": "Diabetes in donor or recipient increases cardiovascular risks and susceptibility to post-transplant infectious complications."
        })

    if d_htn or r_htn:
        factors.append({
            "name": "Hypertension History",
            "category": "Clinical",
            "severity": "LOW",
            "impact": "increases_risk",
            "score_contribution": 0.05,
            "description": "Hypertension requires strict post-transplant blood pressure optimization and calcineurin inhibitor dose balancing."
        })

    return factors

def compute_shap_explanation(model: Any, df_feat: Any) -> Optional[Dict[str, Any]]:
    try:
        import shap
        # Check if it's a CalibratedClassifierCV
        if hasattr(model, 'calibrated_classifiers_'):
            estimator = model.calibrated_classifiers_[0].estimator
        else:
            estimator = model
            
        explainer = shap.TreeExplainer(estimator)
        shap_values = explainer.shap_values(df_feat)
        
        # Depending on the model, shap_values might be a list (for classification) or an array
        if isinstance(shap_values, list):
            shap_values = shap_values[1] if len(shap_values) > 1 else shap_values[0]
            
        expected_value = explainer.expected_value
        if isinstance(expected_value, (list, np.ndarray)):
            expected_value = expected_value[1] if len(expected_value) > 1 else expected_value[0]
            
        # Create structured output
        feature_names = df_feat.columns.tolist()
        values = df_feat.iloc[0].tolist()
        # shap_values could be 2D array: (1, n_features)
        if len(shap_values.shape) == 2:
            contributions = shap_values[0].tolist()
        else:
            contributions = shap_values.tolist()
        
        features_impact = []
        for name, val, contrib in zip(feature_names, values, contributions):
            # Try to convert np numeric types to float safely
            try:
                val_float = float(val)
            except (ValueError, TypeError):
                val_float = val
                
            features_impact.append({
                "feature": name,
                "value": val_float,
                "contribution": float(contrib)
            })
            
        # Sort by absolute contribution to highlight top factors
        features_impact.sort(key=lambda x: abs(x["contribution"]), reverse=True)
        
        return {
            "expected_value": float(expected_value),
            "features": features_impact
        }
        
    except ImportError:
        print("shap library not installed. Skipping SHAP explanation.")
        return None
    except Exception as e:
        print(f"Error computing SHAP values: {e}")
        return None

def predict_risk(donor: Any, recipient: Any) -> Dict[str, Any]:
    """
    Predicts the transplant risk score (0.0 to 1.0) using the trained ML model.
    Falls back to a deterministic heuristic risk score if the model is not trained.
    Returns prediction_probability and structured explainable risk factors.
    """
    model, scaler = load_ml_model()
    
    # Calculate derived features safely with fallbacks
    donor_bg = getattr(donor, 'blood_group', 'O+')
    recip_bg = getattr(recipient, 'blood_group', 'O+')
    abo_comp = check_abo_compatibility(donor_bg, recip_bg)
    
    try:
        hla_mismatch = calculate_hla_mismatches(donor, recipient)["total_mismatch"]
    except Exception:
        hla_mismatch = 3  # median default
        
    d_age = getattr(donor, 'age', 45)
    r_age = getattr(recipient, 'age', 50)
    age_diff = abs(d_age - r_age)
    
    comorbs = getattr(recipient, 'other_comorbidities', 'none')
    comorb_count = get_comorbidity_count(comorbs)
    
    cm_str = str(getattr(recipient, 'crossmatch', 'negative')).strip().lower()
    crossmatch_pos = 1 if cm_str == 'positive' else 0

    # Features dictionary
    raw_features = {
        'donor_age': int(d_age),
        'recipient_age': int(r_age),
        'age_difference': int(age_diff),
        'abo_compatible': int(bool(abo_comp)),
        'hla_mismatch': int(hla_mismatch),
        'pra': float(getattr(recipient, 'pra', 0.0)),
        'crossmatch': cm_str,
        'crossmatch_positive': int(crossmatch_pos),
        'donor_creatinine': float(getattr(donor, 'creatinine', 1.0)),
        'recipient_egfr': float(getattr(recipient, 'egfr', 15.0)),
        'donor_diabetes': int(bool(getattr(donor, 'diabetes', False))),
        'recipient_diabetes': int(bool(getattr(recipient, 'diabetes', False))),
        'donor_hypertension': int(bool(getattr(donor, 'hypertension', False))),
        'recipient_hypertension': int(bool(getattr(recipient, 'hypertension', False))),
        'donor_infection': int(bool(getattr(donor, 'infection', False))),
        'recipient_infection': int(bool(getattr(recipient, 'infection', False))),
        'donor_malignancy': int(bool(getattr(donor, 'malignancy', False))),
        'comorbidities_count': int(comorb_count)
    }

    df_feat = None
    if pd is not None:
        try:
            from .train import engineer_features
            df_raw = pd.DataFrame([raw_features])
            df_feat = engineer_features(df_raw)
        except Exception:
            try:
                df_feat = pd.DataFrame([raw_features])
            except Exception:
                df_feat = None

    features = raw_features
    
    risk_score = None
    model_name = "Heuristic Fallback Engine"
    is_heuristic = True

    # Check if model is available
    if model is not None and df_feat is not None:
        try:
            # Reorder columns to match fit feature ordering exactly
            if hasattr(model, "feature_names_in_"):
                cols = list(model.feature_names_in_)
                # Ensure any missing columns are set to 0
                for c in cols:
                    if c not in df_feat.columns:
                        df_feat[c] = 0
                df_feat = df_feat[cols]
                
            # Predict probability of graft complication/risk
            model_name = type(model).__name__
            if hasattr(model, "predict_proba"):
                risk_score = float(model.predict_proba(df_feat)[0, 1])
                is_heuristic = False
            elif hasattr(model, "decision_function"):
                df_scaled = scaler.transform(df_feat) if scaler else df_feat
                dec = float(model.decision_function(df_scaled)[0])
                risk_score = 1.0 / (1.0 + np.exp(-dec))
                is_heuristic = False
            else:
                risk_score = float(model.predict(df_feat)[0])
                is_heuristic = False
        except Exception as e:
            print(f"Error predicting with ML model: {e}. Falling back to heuristic.")
            risk_score = None

    # Fallback if model was not available or encountered an exception
    if risk_score is None:
        base_prob = 0.05
        if not abo_comp:
            base_prob += 0.40
        if hla_mismatch >= 4:
            base_prob += 0.15
        if getattr(recipient, 'pra', 0.0) >= 50.0:
            base_prob += 0.20
        if d_age > 60:
            base_prob += 0.10
        if r_age > 65:
            base_prob += 0.08
        if getattr(donor, 'creatinine', 1.0) > 1.5:
            base_prob += 0.12
        if getattr(recipient, 'diabetes', False) or getattr(donor, 'diabetes', False):
            base_prob += 0.08
        if str(getattr(recipient, 'crossmatch', '')).lower() == "positive":
            base_prob += 0.50
        risk_score = base_prob
        model_name = "Heuristic Fallback Engine"
        is_heuristic = True

    bounded_risk_score = round(float(np.clip(risk_score, 0.0, 1.0)), 4)
    prediction_probability = bounded_risk_score

    # Extract explainable risk factors
    risk_factors = extract_explainable_risk_factors(
        donor=donor,
        recipient=recipient,
        features=features,
        risk_score=bounded_risk_score,
        abo_comp=abo_comp,
        hla_mismatch=hla_mismatch
    )

    # Compute SHAP explanation if not heuristic
    shap_explanation = None
    if not is_heuristic and model is not None:
        shap_explanation = compute_shap_explanation(model, df_feat)

    return {
        "risk_score": bounded_risk_score,
        "prediction_probability": prediction_probability,
        "model_used": model_name,
        "is_heuristic": is_heuristic,
        "features": features,
        "risk_factors": risk_factors,
        "shap_explanation": shap_explanation
    }


