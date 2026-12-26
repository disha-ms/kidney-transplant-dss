from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON, ForeignKey
from sqlalchemy.sql import func
from .database import Base

class Donor(Base):
    __tablename__ = "donors"

    id = Column(String, primary_key=True, index=True)  # donor ID
    age = Column(Integer, nullable=False)
    gender = Column(String, nullable=False)
    blood_group = Column(String, nullable=False)
    hla_a1 = Column(String, nullable=False)
    hla_a2 = Column(String, nullable=False)
    hla_b1 = Column(String, nullable=False)
    hla_b2 = Column(String, nullable=False)
    hla_dr1 = Column(String, nullable=False)
    hla_dr2 = Column(String, nullable=False)
    creatinine = Column(Float, nullable=False)
    diabetes = Column(Boolean, default=False)
    hypertension = Column(Boolean, default=False)
    infection = Column(Boolean, default=False)
    malignancy = Column(Boolean, default=False)
    is_synthetic = Column(Boolean, default=True)

class Recipient(Base):
    __tablename__ = "recipients"

    id = Column(String, primary_key=True, index=True)  # recipient ID
    age = Column(Integer, nullable=False)
    gender = Column(String, nullable=False)
    blood_group = Column(String, nullable=False)
    hla_a1 = Column(String, nullable=False)
    hla_a2 = Column(String, nullable=False)
    hla_b1 = Column(String, nullable=False)
    hla_b2 = Column(String, nullable=False)
    hla_dr1 = Column(String, nullable=False)
    hla_dr2 = Column(String, nullable=False)
    pra = Column(Float, nullable=False)
    crossmatch = Column(String, nullable=False)  # "positive" or "negative"
    egfr = Column(Float, nullable=False)
    diabetes = Column(Boolean, default=False)
    hypertension = Column(Boolean, default=False)
    infection = Column(Boolean, default=False)
    other_comorbidities = Column(String, default="")  # comma-separated values
    is_synthetic = Column(Boolean, default=True)

class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    donor_id = Column(String, nullable=False)
    recipient_id = Column(String, nullable=False)
    tier = Column(String, nullable=False)
    risk_score = Column(Float, nullable=False)
    abo_result = Column(String, nullable=False)
    hla_mismatch = Column(Integer, nullable=False)
    pra_category = Column(String, nullable=False)
    crossmatch = Column(String, nullable=False)
    rule_flags = Column(JSON, nullable=True)  # List of rules triggered
    evidence = Column(JSON, nullable=True)     # Retrieved RAG passage objects
    explanation = Column(String, nullable=False)
    requires_clinician_review = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
