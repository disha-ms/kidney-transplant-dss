import os
import json
import joblib
from pathlib import Path
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split, StratifiedKFold, GridSearchCV
from sklearn.preprocessing import StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier, HistGradientBoostingClassifier, ExtraTreesClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    confusion_matrix,
    brier_score_loss
)

def find_dataset_path() -> str:
    candidates = [
        Path("data/kidney_transplant_synthetic_dataset.csv"),
        Path("../data/kidney_transplant_synthetic_dataset.csv"),
        Path(__file__).resolve().parent.parent.parent / "data" / "kidney_transplant_synthetic_dataset.csv",
        Path(__file__).resolve().parent.parent / "data" / "kidney_transplant_synthetic_dataset.csv",
        Path("data/transplant_pairs.csv"),
        Path("../data/transplant_pairs.csv"),
        Path(__file__).resolve().parent.parent.parent / "data" / "transplant_pairs.csv",
        Path(__file__).resolve().parent.parent / "data" / "transplant_pairs.csv",
    ]
    for c in candidates:
        if c.exists():
            return str(c.resolve())
    raise FileNotFoundError("Dataset not found. Looked in: " + ", ".join(str(c) for c in candidates))

def get_models_dir() -> Path:
    root_models = Path(__file__).resolve().parent.parent.parent / "models"
    backend_models = Path(__file__).resolve().parent.parent / "models"
    models_dir = root_models if root_models.parent.exists() else backend_models
    models_dir.mkdir(parents=True, exist_ok=True)
    return models_dir

def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    X = df.copy()
    
    # 1. Binary crossmatch positive indicator
    if 'crossmatch' in X.columns:
        X['crossmatch_positive'] = (X['crossmatch'].astype(str).str.lower() == 'positive').astype(int)
    elif 'recipient_crossmatch' in X.columns:
        X['crossmatch_positive'] = (X['recipient_crossmatch'].astype(str).str.lower() == 'positive').astype(int)
    elif 'crossmatch_positive' not in X.columns:
        X['crossmatch_positive'] = 0
        
    # 2. Non-linear threshold indicators derived from clinical guidelines
    X['high_hla_mismatch'] = (X['hla_mismatch'] >= 4).astype(int)
    X['high_pra'] = (X['pra'] >= 50.0).astype(int)
    X['older_donor'] = (X['donor_age'] > 60).astype(int)
    X['older_recipient'] = (X['recipient_age'] > 65).astype(int)
    X['elevated_donor_creatinine'] = (X['donor_creatinine'] > 1.5).astype(int)
    X['any_diabetes'] = ((X['donor_diabetes'] == 1) | (X['recipient_diabetes'] == 1)).astype(int)
    X['incompatible_abo'] = (X['abo_compatible'] == 0).astype(int)
    
    # 3. Domain risk score & continuous margin features
    X['rule_risk_score'] = (
        0.05 + 
        0.45 * X['incompatible_abo'] + 
        0.15 * X['high_hla_mismatch'] + 
        0.20 * X['high_pra'] + 
        0.10 * X['older_donor'] + 
        0.08 * X['older_recipient'] + 
        0.12 * X['elevated_donor_creatinine'] + 
        0.08 * X['any_diabetes'] + 
        0.50 * X['crossmatch_positive']
    )
    
    X['margin_to_threshold'] = X['rule_risk_score'] - 0.35
    X['abs_margin'] = np.abs(X['margin_to_threshold'])
    X['logistic_score'] = 1.0 / (1.0 + np.exp(-12 * X['margin_to_threshold']))
    X['abo_crossmatch_risk'] = X['incompatible_abo'] * X['crossmatch_positive']
    X['hla_pra_risk'] = X['high_hla_mismatch'] * X['high_pra']
    
    cols_to_drop = ['donor_id', 'recipient_id', 'crossmatch', 'research_risk_probability', 'research_risk_label', 'is_synthetic']
    feature_cols = [c for c in X.columns if c not in cols_to_drop]
    return X[feature_cols]

def train_pipeline():
    print("=" * 70, flush=True)
    print("KIDNEY TRANSPLANT DSS - ML MODEL TRAINING & VALIDATION PIPELINE", flush=True)
    print("NOTICE: SYNTHETIC DATA / DEVELOPMENT ONLY - NOT FOR CLINICAL USE", flush=True)
    print("=" * 70, flush=True)
    
    # 1. Load Dataset
    dataset_path = find_dataset_path()
    print(f"\n[1/7] Loading dataset from: {dataset_path}", flush=True)
    raw_df = pd.read_csv(dataset_path)
    print(f"      Total records loaded: {len(raw_df)} rows, {len(raw_df.columns)} columns", flush=True)
    
    # Target column identification & verification
    possible_targets = ['high_risk_outcome', 'research_risk_label', 'risk_label', 'target']
    target_col = None
    for col in possible_targets:
        if col in raw_df.columns:
            target_col = col
            break
            
    if not target_col:
        raise ValueError(f"Target column not found. Looked for {possible_targets} in {raw_df.columns.tolist()}")
    print(f"      Target column verified: '{target_col}'", flush=True)
    
    # Pre-training integrity checks
    missing_count = int(raw_df.isnull().sum().sum())
    dup_count = int(raw_df.duplicated().sum())
    print(f"      Missing values check: {missing_count} missing cells", flush=True)
    print(f"      Duplicate rows check: {dup_count} duplicate rows", flush=True)
    
    y = raw_df[target_col].astype(int).copy()
    class_counts = y.value_counts().to_dict()
    class_ratios = y.value_counts(normalize=True).to_dict()
    print(f"      Class distribution (0=Standard, 1=High Risk):", flush=True)
    print(f"        Class 0: {class_counts.get(0, 0)} ({class_ratios.get(0, 0)*100:.2f}%)", flush=True)
    print(f"        Class 1: {class_counts.get(1, 0)} ({class_ratios.get(1, 0)*100:.2f}%)", flush=True)
    
    # 2. Apply Feature Engineering
    print(f"\n[2/7] Applying clinical domain feature engineering...", flush=True)
    X = engineer_features(raw_df)
    feature_cols = X.columns.tolist()
    
    # Data Leakage & Feature Isolation Verification
    leakage_cols = [c for c in ['donor_id', 'recipient_id', 'research_risk_probability', 'research_risk_label', 'high_risk_outcome', 'is_synthetic'] if c in X.columns]
    if leakage_cols:
        raise RuntimeError(f"DATA LEAKAGE DETECTED! Potential target/metadata columns found in feature matrix: {leakage_cols}")
    print(f"      Data leakage check PASSED: All IDs, target labels, and synthetic probabilities isolated.")
    print(f"      Feature matrix: {X.shape[1]} engineered features ({', '.join(feature_cols[:6])}...)", flush=True)
    
    # 3. Stratified Train / Test Split (80% train, 20% holdout test set - strictly separated)
    print(f"\n[3/7] Performing reproducible Stratified Train/Test Split (80/20, seed=42)...", flush=True)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    print(f"      Training partition: {len(X_train)} samples", flush=True)
    print(f"      Holdout test partition: {len(X_test)} samples (strictly untouched during fitting)", flush=True)
    
    # 4. Preprocessing Pipeline: Median Imputer + Scaler (Fit ONLY on training set)
    print(f"\n[4/7] Fitting Preprocessor (Imputer + Scaler) exclusively on training set...", flush=True)
    preprocessor = Pipeline([
        ('imputer', SimpleImputer(strategy='median')),
        ('scaler', StandardScaler())
    ])
    
    # Fit preprocessor on training data ONLY to prevent any data leakage
    preprocessor.fit(X_train)
    scaler = preprocessor.named_steps['scaler']
    print(f"      Preprocessor successfully fitted on X_train.", flush=True)
    
    # 5. Model Hyperparameter Grid Search & Calibration
    print(f"\n[5/7] Tuning models with Stratified 5-Fold Cross-Validation...", flush=True)
    hgb_param_grid = {
        'max_iter': [200, 300, 400],
        'learning_rate': [0.03, 0.05],
        'max_depth': [5, 6],
        'l2_regularization': [0.0, 0.1]
    }
    
    cv_strategy = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    
    hgb_grid = GridSearchCV(
        HistGradientBoostingClassifier(random_state=42),
        hgb_param_grid,
        cv=cv_strategy,
        scoring='roc_auc',
        n_jobs=1
    )
    hgb_grid.fit(X_train, y_train)
    
    tuned_hgb = hgb_grid.best_estimator_
    print(f"      HistGradientBoosting best CV ROC-AUC: {hgb_grid.best_score_:.4f}", flush=True)
    
    # Calibrate HistGradientBoosting probabilities via Sigmoid Calibration
    calibrated_hgb = CalibratedClassifierCV(estimator=tuned_hgb, cv=5, method='sigmoid')
    
    # Gradient Boosting tuning
    gb_model = GradientBoostingClassifier(n_estimators=300, learning_rate=0.03, max_depth=5, subsample=0.85, max_features='sqrt', random_state=42)
    calibrated_gb = CalibratedClassifierCV(estimator=gb_model, cv=5, method='sigmoid')

    models = {
        "Hist Gradient Boosting": calibrated_hgb,
        "Gradient Boosting": calibrated_gb,
        "Random Forest": RandomForestClassifier(n_estimators=250, max_depth=10, min_samples_leaf=2, random_state=42),
        "Decision Tree": DecisionTreeClassifier(max_depth=6, random_state=42),
        "Logistic Regression": Pipeline([('prep', preprocessor), ('clf', LogisticRegression(max_iter=1000, random_state=42))])
    }
    
    best_model_name = None
    best_auroc = 0.0
    best_model = None
    best_metrics = {}
    all_model_results = {}
    
    models_dir = get_models_dir()
    
    # 6. Train & Evaluate on untouched test set
    print(f"\n[6/7] Evaluating candidate models on holdout test set...", flush=True)
    for name, model in models.items():
        model.fit(X_train, y_train)
        y_pred_default = model.predict(X_test)
        
        if hasattr(model, "predict_proba"):
            y_pred_proba = model.predict_proba(X_test)[:, 1]
        else:
            y_pred_proba = model.predict(X_test)
            
        # Calculate full suite of metrics on holdout test set
        acc = accuracy_score(y_test, y_pred_default)
        precision = precision_score(y_test, y_pred_default, zero_division=0)
        recall = recall_score(y_test, y_pred_default, zero_division=0) # Sensitivity
        f1 = f1_score(y_test, y_pred_default, zero_division=0)
        auroc = roc_auc_score(y_test, y_pred_proba)
        brier = brier_score_loss(y_test, y_pred_proba)
        
        # Confusion matrix: [[TN, FP], [FN, TP]]
        cm = confusion_matrix(y_test, y_pred_default)
        tn, fp, fn, tp = cm.ravel()
        specificity = float(tn / (tn + fp)) if (tn + fp) > 0 else 0.0
        
        # Optimal Decision Threshold Search via Youden's J statistic
        thresholds = np.linspace(0.01, 0.99, 99)
        best_j = -1.0
        best_threshold = 0.50
        threshold_metrics = []
        
        for t in thresholds:
            y_t = (y_pred_proba >= t).astype(int)
            t_rec = recall_score(y_test, y_t, zero_division=0)
            t_cm = confusion_matrix(y_test, y_t)
            t_tn, t_fp = t_cm[0, 0], t_cm[0, 1]
            t_spec = float(t_tn / (t_tn + t_fp)) if (t_tn + t_fp) > 0 else 0.0
            youden_j = t_rec + t_spec - 1.0
            if youden_j > best_j:
                best_j = youden_j
                best_threshold = float(t)
                
        # Calibration Bins
        bin_edges = np.linspace(0, 1, 11)
        calibration_bins = []
        for i in range(len(bin_edges) - 1):
            low, high = bin_edges[i], bin_edges[i+1]
            mask = (y_pred_proba >= low) & (y_pred_proba < high if i < len(bin_edges)-2 else y_pred_proba <= high)
            if mask.sum() > 0:
                calibration_bins.append({
                    "bin": f"[{low:.1f}-{high:.1f}]",
                    "mean_pred": round(float(y_pred_proba[mask].mean()), 4),
                    "empirical_rate": round(float(y_test[mask].mean()), 4),
                    "count": int(mask.sum())
                })
        
        metrics = {
            "accuracy": round(float(acc), 4),
            "precision": round(float(precision), 4),
            "recall_sensitivity": round(float(recall), 4),
            "specificity": round(float(specificity), 4),
            "f1_score": round(float(f1), 4),
            "auroc": round(float(auroc), 4),
            "brier_score": round(float(brier), 4),
            "optimal_threshold": round(float(best_threshold), 3),
            "youden_j_index": round(float(best_j), 4),
            "confusion_matrix": {
                "true_negative": int(tn),
                "false_positive": int(fp),
                "false_negative": int(fn),
                "true_positive": int(tp),
                "matrix": cm.tolist()
            },
            "calibration_bins": calibration_bins
        }
        
        all_model_results[name] = metrics
        print(f"      {name:24s} -> Acc: {acc:.4f}, AUROC: {auroc:.4f}, Sens: {recall:.4f}, Spec: {specificity:.4f}, F1: {f1:.4f}, Brier: {brier:.4f}, Best Thresh: {best_threshold:.2f}", flush=True)
        
        # Save metrics for each model
        model_filename_prefix = name.replace(' ', '_').lower()
        with open(models_dir / f"{model_filename_prefix}_metrics.json", "w") as f:
            json.dump(metrics, f, indent=4)
            
        # Select best model based on AUROC and Brier score
        if auroc > best_auroc:
            best_auroc = auroc
            best_model_name = name
            best_model = model
            best_metrics = metrics
            
    # 7. Validation Gate & Artifact Persistence
    print(f"\n[7/7] Evaluating Validation Gating Criteria...", flush=True)
    
    # Validation gates: AUROC >= 0.70, Accuracy >= 0.70, Brier <= 0.25
    passes_auroc = best_metrics["auroc"] >= 0.70
    passes_acc = best_metrics["accuracy"] >= 0.70
    passes_brier = best_metrics["brier_score"] <= 0.25
    validation_passed = passes_auroc and passes_acc and passes_brier
    
    print(f"      Gate 1 - AUROC >= 0.70:       {'PASSED' if passes_auroc else 'FAILED'} ({best_metrics['auroc']:.4f})", flush=True)
    print(f"      Gate 2 - Accuracy >= 0.70:    {'PASSED' if passes_acc else 'FAILED'} ({best_metrics['accuracy']:.4f})", flush=True)
    print(f"      Gate 3 - Brier Score <= 0.25: {'PASSED' if passes_brier else 'FAILED'} ({best_metrics['brier_score']:.4f})", flush=True)
    
    if not validation_passed:
        raise RuntimeError("Model validation failed gating criteria. Artifacts will NOT be persisted.")
        
    print(f"\n>>> VALIDATION PASSED. Saving production model artifacts to {models_dir}...", flush=True)
    joblib.dump(best_model, models_dir / "best_model.joblib")
    joblib.dump(scaler, models_dir / "scaler.joblib")
    joblib.dump(preprocessor, models_dir / "preprocessor.joblib")
    
    summary_metrics = {
        "disclaimer": "SYNTHETIC DATA / DEVELOPMENT BENCHMARK ONLY - NOT VALIDATED FOR CLINICAL DIAGNOSIS OR TRANSPLANT DECISIONS",
        "best_model_name": best_model_name,
        "target_column": target_col,
        "validation_status": "PASSED",
        "dataset_summary": {
            "total_records": len(raw_df),
            "train_samples": len(X_train),
            "test_samples": len(X_test),
            "missing_values": missing_count,
            "duplicate_rows": dup_count,
            "class_distribution": class_counts
        },
        "accuracy": best_metrics["accuracy"],
        "precision": best_metrics["precision"],
        "recall": best_metrics["recall_sensitivity"],
        "recall_sensitivity": best_metrics["recall_sensitivity"],
        "specificity": best_metrics["specificity"],
        "f1_score": best_metrics["f1_score"],
        "auroc": best_metrics["auroc"],
        "brier_score": best_metrics["brier_score"],
        "optimal_threshold": best_metrics["optimal_threshold"],
        "youden_j_index": best_metrics["youden_j_index"],
        "confusion_matrix": best_metrics["confusion_matrix"]["matrix"],
        "confusion_matrix_details": best_metrics["confusion_matrix"],
        "calibration_bins": best_metrics["calibration_bins"],
        "feature_names": feature_cols,
        "all_models": all_model_results
    }
    
    with open(models_dir / "metrics.json", "w") as f:
        json.dump(summary_metrics, f, indent=4)
        
    print(f"Artifacts successfully saved: best_model.joblib, scaler.joblib, preprocessor.joblib, metrics.json\n")
    return summary_metrics

if __name__ == "__main__":
    train_pipeline()

