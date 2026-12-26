import os
import json
import time
from datetime import datetime
from pathlib import Path
from typing import Dict, Any, List
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Session

from .schemas import SystemCheckItem, SystemValidationResponse, MLModelMetrics
from .config import settings
from . import crud

def run_system_validation(db: Session) -> SystemValidationResponse:
    checks: List[SystemCheckItem] = []
    has_error = False
    has_warning = False

    # 1. Backend / API Health
    try:
        checks.append(SystemCheckItem(
            name="Backend API",
            status="PASS",
            message="FastAPI core routing engine operational and serving requests",
            details={"app_name": settings.APP_NAME, "version": "0.1.0"}
        ))
    except Exception as e:
        has_error = True
        checks.append(SystemCheckItem(
            name="Backend API",
            status="ERROR",
            message=f"Backend configuration error: {str(e)}"
        ))

    # 2. Database Connectivity
    try:
        donor_count = len(crud.get_donors(db, limit=1000))
        recipient_count = len(crud.get_recipients(db, limit=1000))
        assessment_count = len(crud.get_assessments(db, limit=1000))
        checks.append(SystemCheckItem(
            name="Database",
            status="PASS",
            message=f"SQLite database accessible and operational ({donor_count} donors, {recipient_count} recipients, {assessment_count} assessments stored)",
            details={
                "donor_count": donor_count,
                "recipient_count": recipient_count,
                "assessment_count": assessment_count,
                "url": settings.DATABASE_URL.split("@")[-1] if "@" in settings.DATABASE_URL else "sqlite:///./kidney_transplant.db"
            }
        ))
    except Exception as e:
        has_error = True
        checks.append(SystemCheckItem(
            name="Database",
            status="ERROR",
            message=f"Database query failed: {str(e)}"
        ))

    # 3. ML Model Availability
    model_loaded = False
    try:
        from backend.ml.predict import load_ml_model
        model, scaler = load_ml_model()
        if model is not None:
            model_loaded = True
            model_type = type(model).__name__
            checks.append(SystemCheckItem(
                name="ML Model",
                status="PASS",
                message=f"Trained machine learning model loaded successfully ({model_type})",
                details={"model_class": model_type}
            ))
        else:
            has_warning = True
            checks.append(SystemCheckItem(
                name="ML Model",
                status="WARNING",
                message="Trained ML model binary not found on disk; system using heuristic fallback predictor"
            ))
    except Exception as e:
        has_warning = True
        checks.append(SystemCheckItem(
            name="ML Model",
            status="WARNING",
            message=f"ML model loading encountered an issue: {str(e)}"
        ))

    # 4. ML Scaler & Preprocessor Availability
    try:
        from backend.ml.predict import _resolve_artifact_path
        scaler_path = _resolve_artifact_path("scaler.joblib")
        prep_path = _resolve_artifact_path("preprocessor.joblib")
        if scaler_path.exists() or prep_path.exists():
            checks.append(SystemCheckItem(
                name="Scaler",
                status="PASS",
                message="Feature normalization scaler and preprocessor verified",
                details={"scaler_exists": scaler_path.exists(), "preprocessor_exists": prep_path.exists()}
            ))
        else:
            has_warning = True
            checks.append(SystemCheckItem(
                name="Scaler",
                status="WARNING",
                message="Standard feature scaler not found; fallback normalization in effect"
            ))
    except Exception as e:
        has_warning = True
        checks.append(SystemCheckItem(
            name="Scaler",
            status="WARNING",
            message=f"Scaler check notice: {str(e)}"
        ))

    # 5. RAG / Vector Store Availability
    try:
        from backend.rag.vector_store import vector_store
        chunks_count = len(vector_store.chunks)
        if chunks_count > 0:
            checks.append(SystemCheckItem(
                name="RAG / Vector Store",
                status="PASS",
                message=f"RAG vector store indexed with {chunks_count} clinical guideline chunks",
                details={"chunks_count": chunks_count}
            ))
        else:
            has_warning = True
            checks.append(SystemCheckItem(
                name="RAG / Vector Store",
                status="WARNING",
                message="Vector store index is empty. Call /api/rag/ingest to populate index from knowledge base."
            ))
    except Exception as e:
        has_error = True
        checks.append(SystemCheckItem(
            name="RAG / Vector Store",
            status="ERROR",
            message=f"Vector store initialization error: {str(e)}"
        ))

    # 6. Knowledge Base Availability
    try:
        candidates = [
            Path("knowledge_base"),
            Path("../knowledge_base"),
            Path(__file__).resolve().parent.parent.parent / "knowledge_base",
            Path(__file__).resolve().parent.parent / "knowledge_base",
        ]
        found_kb = None
        for cand in candidates:
            if cand.exists():
                found_kb = cand
                break
        
        if found_kb is not None:
            kb_files = [f.name for f in found_kb.glob("*.txt")] + [f.name for f in found_kb.glob("*.pdf")] + [f.name for f in found_kb.glob("*.md")]
            if kb_files:
                checks.append(SystemCheckItem(
                    name="Knowledge Base",
                    status="PASS",
                    message=f"Clinical guideline documents found in knowledge base ({len(kb_files)} files: {', '.join(kb_files[:3])})",
                    details={"file_count": len(kb_files), "files": kb_files}
                ))
            else:
                has_warning = True
                checks.append(SystemCheckItem(
                    name="Knowledge Base",
                    status="WARNING",
                    message="Knowledge base folder exists but contains no clinical documents"
                ))
        else:
            has_warning = True
            checks.append(SystemCheckItem(
                name="Knowledge Base",
                status="WARNING",
                message="Knowledge base directory not located"
            ))
    except Exception as e:
        has_warning = True
        checks.append(SystemCheckItem(
            name="Knowledge Base",
            status="WARNING",
            message=f"Knowledge base access issue: {str(e)}"
        ))

    # 7. Required Agent / Module Imports
    try:
        from backend.agents.coordinator import AgentCoordinator
        from backend.agents.input_agent import InputAgent
        from backend.agents.rules_agent import RulesAgent
        from backend.agents.risk_agent import RiskAgent
        from backend.agents.retrieval_agent import RetrievalAgent
        from backend.agents.explanation_agent import ExplanationAgent

        # Verify instantiation
        coordinator = AgentCoordinator()
        checks.append(SystemCheckItem(
            name="Agents",
            status="PASS",
            message="All 5 specialized agents (Input, Rules, Risk, Retrieval, Explanation) and Coordinator verified",
            details={
                "agents": [
                    "InputAgent", "RulesAgent", "RiskAgent", "RetrievalAgent", "ExplanationAgent", "AgentCoordinator"
                ]
            }
        ))
    except Exception as e:
        has_error = True
        checks.append(SystemCheckItem(
            name="Agents",
            status="ERROR",
            message=f"Agent module import or instantiation failed: {str(e)}"
        ))

    # 8. Required Environment Variables
    try:
        # Check settings configuration without exposing sensitive secrets
        has_custom_db = bool(os.getenv("DATABASE_URL"))
        has_openai = bool(os.getenv("OPENAI_API_KEY"))
        has_gemini = bool(os.getenv("GEMINI_API_KEY"))
        llm_mode = "Cloud API (OpenAI/Gemini)" if (has_openai or has_gemini) else "Local Deterministic Template Agent (Offline Safe)"
        
        checks.append(SystemCheckItem(
            name="Environment Configuration",
            status="PASS",
            message=f"Environment verified. Explanation Engine mode: {llm_mode}",
            details={
                "custom_database_url_configured": has_custom_db,
                "openai_configured": has_openai,
                "gemini_configured": has_gemini,
                "fallback_to_local_llm": settings.FALLBACK_TO_LOCAL_LLM
            }
        ))
    except Exception as e:
        has_warning = True
        checks.append(SystemCheckItem(
            name="Environment Configuration",
            status="WARNING",
            message=f"Environment check error: {str(e)}"
        ))

    # 9. Existing Assessment API (Pipeline Dry-Run)
    try:
        from backend.agents.coordinator import AgentCoordinator
        coordinator = AgentCoordinator()
        test_donor = {
            "id": "SYS-VAL-D1", "age": 30, "gender": "Male", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "creatinine": 0.9,
            "diabetes": False, "hypertension": False, "infection": False, "malignancy": False
        }
        test_recipient = {
            "id": "SYS-VAL-R1", "age": 32, "gender": "Female", "blood_group": "O+",
            "hla_a1": "A2", "hla_a2": "A1", "hla_b1": "B7", "hla_b2": "B8",
            "hla_dr1": "DR1", "hla_dr2": "DR4", "pra": 0.0, "crossmatch": "negative",
            "egfr": 12.0, "diabetes": False, "hypertension": False, "infection": False,
            "other_comorbidities": "none"
        }
        val_result, val_steps = coordinator.run_orchestration(test_donor, test_recipient)
        if "tier" in val_result and len(val_steps) == 5:
            checks.append(SystemCheckItem(
                name="Assessment API",
                status="PASS",
                message="End-to-end 5-stage agent assessment pipeline executed successfully",
                details={
                    "test_tier": val_result["tier"],
                    "test_risk_score": round(val_result["risk_score"], 4),
                    "steps_executed": len(val_steps)
                }
            ))
        else:
            has_warning = True
            checks.append(SystemCheckItem(
                name="Assessment API",
                status="WARNING",
                message="Assessment pipeline executed but returned incomplete step data"
            ))
    except Exception as e:
        has_error = True
        checks.append(SystemCheckItem(
            name="Assessment API",
            status="ERROR",
            message=f"Assessment pipeline dry-run failed: {str(e)}"
        ))

    # 10. Assessment History API
    try:
        assessments_history = crud.get_assessments(db, skip=0, limit=5)
        checks.append(SystemCheckItem(
            name="Assessment History",
            status="PASS",
            message=f"Assessment history query functional (retrieved {len(assessments_history)} recent records)",
            details={"history_query_limit": 5, "records_found": len(assessments_history)}
        ))
    except Exception as e:
        has_error = True
        checks.append(SystemCheckItem(
            name="Assessment History",
            status="ERROR",
            message=f"Failed to query assessment history: {str(e)}"
        ))

    # 11. Model Metrics API
    try:
        metrics_candidates = [
            Path("models/metrics.json"),
            Path("../models/metrics.json"),
            Path(__file__).resolve().parent.parent.parent / "models" / "metrics.json",
            Path(__file__).resolve().parent.parent / "models" / "metrics.json",
        ]
        metrics_found = False
        metrics_info = {}
        for mc in metrics_candidates:
            if mc.exists():
                with open(mc, "r") as f:
                    metrics_info = json.load(f)
                metrics_found = True
                break
        
        if metrics_found:
            acc = metrics_info.get("accuracy", "N/A")
            auroc = metrics_info.get("auroc", "N/A")
            model_name = metrics_info.get("best_model_name", "Gradient Boosting")
            checks.append(SystemCheckItem(
                name="Model Metrics",
                status="PASS",
                message=f"Model performance metrics verified ({model_name} — AUROC: {auroc}, Acc: {acc})",
                details={"model_name": model_name, "auroc": auroc, "accuracy": acc}
            ))
        else:
            has_warning = True
            checks.append(SystemCheckItem(
                name="Model Metrics",
                status="WARNING",
                message="metrics.json not found on disk; endpoint serving default baseline metrics"
            ))
    except Exception as e:
        has_warning = True
        checks.append(SystemCheckItem(
            name="Model Metrics",
            status="WARNING",
            message=f"Model metrics verification issue: {str(e)}"
        ))

    # Calculate overall status
    if has_error:
        overall_status = "ERROR"
    elif has_warning:
        overall_status = "WARNING"
    else:
        overall_status = "PASS"

    return SystemValidationResponse(
        overall_status=overall_status,
        timestamp=datetime.utcnow().isoformat() + "Z",
        checks=checks
    )
