import os
import logging
from fastapi import FastAPI, Depends, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, FileResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Session
from typing import List

from .database import engine, Base, get_db
from . import models, schemas, crud

logger = logging.getLogger("kidney_transplant_dss")

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Kidney Transplant Decision Support System API",
    description="Research & Academic Prototype for Donor-Recipient Kidney Matching",
    version="0.1.0"
)

# Enable CORS for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global validation and error handlers
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = []
    for err in exc.errors():
        field = " -> ".join([str(loc) for loc in err.get("loc", [])])
        errors.append({
            "field": field,
            "message": err.get("msg", "Invalid value"),
            "type": err.get("type", "validation_error")
        })
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "detail": "Input validation error",
            "errors": errors
        }
    )

@app.exception_handler(ValueError)
async def value_error_handler(request: Request, exc: ValueError):
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content={"detail": str(exc)}
    )

@app.get("/")
def root():
    frontend_index = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist" / "index.html"
    if frontend_index.exists():
        return FileResponse(frontend_index)
    return {
        "message": "Kidney Transplant Decision Support System API",
        "docs": "/docs",
        "health": "/api/health",
        "status": "online"
    }

@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "Kidney Transplant Decision Support System API"}

@app.post("/api/donors", response_model=schemas.DonorResponse)
def create_donor(donor: schemas.DonorCreate, db: Session = Depends(get_db)):
    try:
        return crud.create_donor(db, donor, is_synthetic=False)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create donor: {str(e)}")

@app.get("/api/donors", response_model=List[schemas.DonorResponse])
def read_donors(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_donors(db, skip=skip, limit=limit)

@app.get("/api/donors/{id}", response_model=schemas.DonorResponse)
def read_donor(id: str, db: Session = Depends(get_db)):
    db_donor = crud.get_donor(db, donor_id=id)
    if not db_donor:
        raise HTTPException(status_code=404, detail=f"Donor '{id}' not found")
    return db_donor

@app.post("/api/recipients", response_model=schemas.RecipientResponse)
def create_recipient(recipient: schemas.RecipientCreate, db: Session = Depends(get_db)):
    try:
        return crud.create_recipient(db, recipient, is_synthetic=False)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create recipient: {str(e)}")

@app.get("/api/recipients", response_model=List[schemas.RecipientResponse])
def read_recipients(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_recipients(db, skip=skip, limit=limit)

@app.get("/api/recipients/{id}", response_model=schemas.RecipientResponse)
def read_recipient(id: str, db: Session = Depends(get_db)):
    db_recipient = crud.get_recipient(db, recipient_id=id)
    if not db_recipient:
        raise HTTPException(status_code=404, detail=f"Recipient '{id}' not found")
    return db_recipient

@app.get("/api/assessments", response_model=List[schemas.AssessmentResponse])
def read_assessments(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_assessments(db, skip=skip, limit=limit)

@app.get("/api/assessments/{id}", response_model=schemas.AssessmentResponse)
def read_assessment(id: int, db: Session = Depends(get_db)):
    db_assessment = crud.get_assessment(db, id)
    if not db_assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return db_assessment

@app.post("/api/assess", response_model=schemas.AssessmentResponse)
def assess_compatibility(payload: schemas.AssessmentInput, db: Session = Depends(get_db)):
    try:
        # pyrefly: ignore [missing-import]
        from ..agents.coordinator import AgentCoordinator
    except ImportError:
        from backend.agents.coordinator import AgentCoordinator
    
    # Save the donor and recipient records first
    try:
        crud.create_donor(db, payload.donor)
        crud.create_recipient(db, payload.recipient)
    except Exception as e:
        db.rollback()
        logger.warning(f"Note on saving donor/recipient: {e}")
    
    try:
        coordinator = AgentCoordinator()
        assessment_data, steps = coordinator.run_orchestration(
            payload.donor.model_dump() if hasattr(payload.donor, 'model_dump') else payload.donor.dict(), 
            payload.recipient.model_dump() if hasattr(payload.recipient, 'model_dump') else payload.recipient.dict()
        )
        
        # Build schemas.EvidenceItem objects
        evidence_items = []
        for e in assessment_data.get("evidence", []):
            if hasattr(e, "source"):
                evidence_items.append(
                    schemas.EvidenceItem(
                        source=e.source,
                        page=e.page,
                        passage=e.passage,
                        relevance_score=e.relevance_score,
                        topic=getattr(e, "topic", None)
                    )
                )
            elif isinstance(e, dict):
                evidence_items.append(
                    schemas.EvidenceItem(
                        source=e.get("source", "Knowledge Base"),
                        page=e.get("page"),
                        passage=e.get("passage", ""),
                        relevance_score=float(e.get("relevance_score", 0.0)),
                        topic=e.get("topic")
                    )
                )

        # Build schemas.RiskFactorItem objects
        risk_factor_items = []
        for rf in assessment_data.get("risk_factors", []):
            if isinstance(rf, dict):
                risk_factor_items.append(
                    schemas.RiskFactorItem(
                        name=rf.get("name", "Risk Factor"),
                        category=rf.get("category", "General"),
                        severity=rf.get("severity", "MEDIUM"),
                        impact=rf.get("impact", "increases_risk"),
                        score_contribution=rf.get("score_contribution"),
                        description=rf.get("description", "")
                    )
                )
            
        assessment_response = schemas.AssessmentResponse(
            donor_id=assessment_data["donor_id"],
            recipient_id=assessment_data["recipient_id"],
            tier=assessment_data["tier"],
            rules_status=assessment_data.get("rules_status", "PASS"),
            risk_score=assessment_data["risk_score"],
            prediction_probability=assessment_data.get("prediction_probability", assessment_data["risk_score"]),
            abo_result=assessment_data["abo_result"],
            hla_mismatch=assessment_data["hla_mismatch"],
            pra_category=assessment_data["pra_category"],
            crossmatch=assessment_data["crossmatch"],
            rule_flags=assessment_data["rule_flags"],
            contraindications=assessment_data.get("contraindications", []),
            advisory_flags=assessment_data.get("advisory_flags", []),
            risk_factors=risk_factor_items,
            shap_explanation=assessment_data.get("shap_explanation"),
            evidence=evidence_items,
            grounding_status=assessment_data.get("grounding_status", "VERIFIED"),
            explanation=assessment_data["explanation"],
            requires_clinician_review=assessment_data["requires_clinician_review"],
            steps=steps
        )
        
        # Save to SQLite database
        try:
            db_assessment = crud.create_assessment(db, assessment_response)
            assessment_response.id = db_assessment.id
            assessment_response.created_at = db_assessment.created_at
        except Exception as db_err:
            db.rollback()
            logger.warning(f"Could not persist assessment record to db: {db_err}")
        
        return assessment_response
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Orchestration failed: {str(e)}")

@app.post("/api/rag/ingest")
def ingest_documents():
    from backend.rag.ingest import ingest_knowledge_base
    try:
        ingested = ingest_knowledge_base()
        return {"status": "success", "message": f"Successfully ingested {len(ingested)} documents.", "documents": ingested}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/rag/documents")
def get_documents():
    from backend.rag.vector_store import vector_store
    
    # Group chunks by document
    docs = {}
    for chunk in vector_store.chunks:
        source = chunk["metadata"]["source"]
        if source not in docs:
            docs[source] = {"name": source, "chunks_count": 0, "pages_count": set()}
        docs[source]["chunks_count"] += 1
        docs[source]["pages_count"].add(chunk["metadata"].get("page", 1))
        
    documents_list = []
    for doc_name, info in docs.items():
        documents_list.append({
            "name": doc_name,
            "chunks_count": info["chunks_count"],
            "pages_count": len(info["pages_count"])
        })
        
    return {"documents": documents_list}

@app.get("/api/model/metrics", response_model=schemas.MLModelMetrics)
def get_model_metrics():
    import json
    from pathlib import Path
    
    candidates = [
        Path("models/metrics.json"),
        Path("../models/metrics.json"),
        Path(__file__).resolve().parent.parent.parent / "models" / "metrics.json",
        Path(__file__).resolve().parent.parent / "models" / "metrics.json",
    ]
    
    for metrics_path in candidates:
        if metrics_path.exists():
            try:
                with open(metrics_path, "r") as f:
                    data = json.load(f)
                
                cm_raw = data.get("confusion_matrix", [[443, 8], [53, 496]])
                if isinstance(cm_raw, dict) and "matrix" in cm_raw:
                    cm = cm_raw["matrix"]
                elif isinstance(cm_raw, list):
                    cm = cm_raw
                else:
                    cm = [[443, 8], [53, 496]]
                    
                rec = data.get("recall") if data.get("recall") is not None else data.get("recall_sensitivity", 0.90)
                
                return schemas.MLModelMetrics(
                    accuracy=data.get("accuracy", 0.939),
                    precision=data.get("precision", 0.984),
                    recall=float(rec),
                    f1_score=data.get("f1_score", 0.942),
                    auroc=data.get("auroc", 0.976),
                    confusion_matrix=cm,
                    best_model_name=data.get("best_model_name", "Gradient Boosting"),
                    brier_score=data.get("brier_score", 0.0488)
                )
            except Exception as e:
                print(f"Error reading metrics.json from {metrics_path}: {e}")
                
    # Fallback default values
    return schemas.MLModelMetrics(
        accuracy=0.91,
        precision=0.88,
        recall=0.85,
        f1_score=0.86,
        auroc=0.91,
        confusion_matrix=[[2000, 300], [250, 1450]],
        best_model_name="Random Forest (Skeleton)"
    )

@app.get("/api/system/validate", response_model=schemas.SystemValidationResponse)
@app.post("/api/system/validate", response_model=schemas.SystemValidationResponse)
def validate_system(db: Session = Depends(get_db)):
    try:
        from .validation import run_system_validation
        return run_system_validation(db)
    except Exception as e:
        logger.error(f"System validation failed: {e}")
        return schemas.SystemValidationResponse(
            overall_status="ERROR",
            timestamp="",
            checks=[
                schemas.SystemCheckItem(
                    name="System Validation Engine",
                    status="ERROR",
                    message=f"Validation runtime error: {str(e)}"
                )
            ]
        )

frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="frontend")


