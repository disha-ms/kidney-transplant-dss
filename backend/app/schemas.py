from pydantic import BaseModel, Field, field_validator, ConfigDict
from typing import List, Optional, Any, Dict
from datetime import datetime
import re

# Donor schemas
class DonorBase(BaseModel):
    id: str = Field(..., description="Unique Donor ID", min_length=1)
    age: int = Field(..., ge=0, le=120, description="Donor age (0-120)")
    gender: str = Field(..., description="Gender (Male, Female, Other)")
    blood_group: str = Field(..., description="ABO Blood Group with Rh (+/-)")
    hla_a1: str = Field(..., min_length=1, description="HLA-A allele 1")
    hla_a2: str = Field(..., min_length=1, description="HLA-A allele 2")
    hla_b1: str = Field(..., min_length=1, description="HLA-B allele 1")
    hla_b2: str = Field(..., min_length=1, description="HLA-B allele 2")
    hla_dr1: str = Field(..., min_length=1, description="HLA-DR allele 1")
    hla_dr2: str = Field(..., min_length=1, description="HLA-DR allele 2")
    creatinine: float = Field(..., ge=0.0, le=30.0, description="Serum Creatinine in mg/dL (0.0-30.0)")
    diabetes: bool = False
    hypertension: bool = False
    infection: bool = False
    malignancy: bool = False

    @field_validator('gender')
    @classmethod
    def validate_gender(cls, v: str) -> str:
        clean = v.strip().capitalize()
        if clean not in ["Male", "Female", "Other"]:
            raise ValueError("Gender must be 'Male', 'Female', or 'Other'")
        return clean

    @field_validator('blood_group')
    @classmethod
    def validate_blood_group(cls, v: str) -> str:
        clean = v.strip().upper()
        if not re.match(r'^(A|B|AB|O)[+-]?$', clean):
            raise ValueError(f"Invalid blood group: '{v}'. Must be one of A+, A-, B+, B-, AB+, AB-, O+, O-")
        if clean[-1] not in ['+', '-']:
            clean += '+'
        return clean

    @field_validator('hla_a1', 'hla_a2', 'hla_b1', 'hla_b2', 'hla_dr1', 'hla_dr2')
    @classmethod
    def validate_hla(cls, v: str) -> str:
        clean = v.strip().upper()
        if not clean:
            raise ValueError("HLA allele identifier cannot be empty")
        return clean

class DonorCreate(DonorBase):
    pass

class DonorResponse(DonorBase):
    is_synthetic: bool = False
    model_config = ConfigDict(from_attributes=True)

# Recipient schemas
class RecipientBase(BaseModel):
    id: str = Field(..., description="Unique Recipient ID", min_length=1)
    age: int = Field(..., ge=0, le=120, description="Recipient age (0-120)")
    gender: str = Field(..., description="Gender (Male, Female, Other)")
    blood_group: str = Field(..., description="ABO Blood Group with Rh (+/-)")
    hla_a1: str = Field(..., min_length=1, description="HLA-A allele 1")
    hla_a2: str = Field(..., min_length=1, description="HLA-A allele 2")
    hla_b1: str = Field(..., min_length=1, description="HLA-B allele 1")
    hla_b2: str = Field(..., min_length=1, description="HLA-B allele 2")
    hla_dr1: str = Field(..., min_length=1, description="HLA-DR allele 1")
    hla_dr2: str = Field(..., min_length=1, description="HLA-DR allele 2")
    pra: float = Field(..., ge=0.0, le=100.0, description="Percent Reactive Antibody (0.0-100.0%)")
    crossmatch: str = Field(..., description="Crossmatch outcome ('positive' or 'negative')")
    egfr: float = Field(..., ge=0.0, le=200.0, description="eGFR in mL/min/1.73m² (0.0-200.0)")
    diabetes: bool = False
    hypertension: bool = False
    infection: bool = False
    other_comorbidities: str = ""

    @field_validator('gender')
    @classmethod
    def validate_gender(cls, v: str) -> str:
        clean = v.strip().capitalize()
        if clean not in ["Male", "Female", "Other"]:
            raise ValueError("Gender must be 'Male', 'Female', or 'Other'")
        return clean

    @field_validator('blood_group')
    @classmethod
    def validate_blood_group(cls, v: str) -> str:
        clean = v.strip().upper()
        if not re.match(r'^(A|B|AB|O)[+-]?$', clean):
            raise ValueError(f"Invalid blood group: '{v}'. Must be one of A+, A-, B+, B-, AB+, AB-, O+, O-")
        if clean[-1] not in ['+', '-']:
            clean += '+'
        return clean

    @field_validator('crossmatch')
    @classmethod
    def validate_crossmatch(cls, v: str) -> str:
        clean = v.strip().lower()
        if clean not in ["positive", "negative"]:
            raise ValueError("Crossmatch must be 'positive' or 'negative'")
        return clean

    @field_validator('hla_a1', 'hla_a2', 'hla_b1', 'hla_b2', 'hla_dr1', 'hla_dr2')
    @classmethod
    def validate_hla(cls, v: str) -> str:
        clean = v.strip().upper()
        if not clean:
            raise ValueError("HLA allele identifier cannot be empty")
        return clean

class RecipientCreate(RecipientBase):
    pass

class RecipientResponse(RecipientBase):
    is_synthetic: bool = False
    model_config = ConfigDict(from_attributes=True)

# Explainable Risk Factor schema
class RiskFactorItem(BaseModel):
    name: str = Field(..., description="Name of the clinical or ML risk factor")
    category: str = Field(..., description="Category (e.g., Immunologic, Donor, Recipient, Demographic)")
    severity: str = Field(..., description="Severity level ('HIGH', 'MEDIUM', 'LOW', 'PROTECTIVE')")
    impact: str = Field(..., description="Impact direction ('increases_risk', 'decreases_risk', 'neutral')")
    score_contribution: Optional[float] = Field(None, description="Estimated relative contribution to risk")
    description: str = Field(..., description="Clinical explanation of how this factor influences outcome")

# RAG evidence citation schema
class EvidenceItem(BaseModel):
    source: str
    page: Optional[int] = None
    passage: str
    relevance_score: float
    topic: Optional[str] = None

# SHAP explainability schemas
class ShapFeatureContribution(BaseModel):
    feature: str
    value: Any
    contribution: float

class ShapExplanation(BaseModel):
    expected_value: float
    features: List[ShapFeatureContribution]

# Assessment schemas
class AssessmentInput(BaseModel):
    donor: DonorCreate
    recipient: RecipientCreate

class AssessmentResponse(BaseModel):
    id: Optional[int] = None
    donor_id: str
    recipient_id: str
    tier: str
    risk_score: float
    prediction_probability: Optional[float] = None
    abo_result: str
    hla_mismatch: int
    pra_category: str
    crossmatch: str
    rule_flags: List[str]
    rules_status: Optional[str] = "PASS"  # "PASS" | "FLAG" | "FAIL" (Layer 1 Gate)
    contraindications: Optional[List[str]] = None
    advisory_flags: Optional[List[str]] = None
    risk_factors: Optional[List[RiskFactorItem]] = None
    shap_explanation: Optional[ShapExplanation] = None
    evidence: List[EvidenceItem]
    grounding_status: Optional[str] = "VERIFIED"  # "VERIFIED" | "INSUFFICIENT"
    explanation: str
    requires_clinician_review: bool
    created_at: Optional[datetime] = None
    steps: Optional[List[Dict[str, Any]]] = None
    model_config = ConfigDict(from_attributes=True)

# Metrics schema
class MLModelMetrics(BaseModel):
    accuracy: Optional[float] = None
    precision: float
    recall: float
    f1_score: float
    auroc: float
    confusion_matrix: List[List[int]]
    best_model_name: str
    brier_score: Optional[float] = None

# System Validation schemas
class SystemCheckItem(BaseModel):
    name: str
    status: str  # PASS, WARNING, ERROR
    message: str
    details: Optional[Dict[str, Any]] = None

class SystemValidationResponse(BaseModel):
    overall_status: str  # PASS, WARNING, ERROR
    timestamp: str
    checks: List[SystemCheckItem]



