from sqlalchemy.orm import Session
from . import models, schemas

def get_donor(db: Session, donor_id: str):
    return db.query(models.Donor).filter(models.Donor.id == donor_id).first()

def get_donors(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Donor).offset(skip).limit(limit).all()

def create_donor(db: Session, donor: schemas.DonorCreate, is_synthetic: bool = False):
    db_donor = models.Donor(**(donor.model_dump() if hasattr(donor, 'model_dump') else donor.dict()), is_synthetic=is_synthetic)
    db.merge(db_donor) # merges if exists, inserts if new
    db.commit()
    return db_donor

def get_recipient(db: Session, recipient_id: str):
    return db.query(models.Recipient).filter(models.Recipient.id == recipient_id).first()

def get_recipients(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Recipient).offset(skip).limit(limit).all()

def create_recipient(db: Session, recipient: schemas.RecipientCreate, is_synthetic: bool = False):
    db_recipient = models.Recipient(**(recipient.model_dump() if hasattr(recipient, 'model_dump') else recipient.dict()), is_synthetic=is_synthetic)
    db.merge(db_recipient)
    db.commit()
    return db_recipient

def create_assessment(db: Session, assessment: schemas.AssessmentResponse):
    db_assessment = models.Assessment(
        donor_id=assessment.donor_id,
        recipient_id=assessment.recipient_id,
        tier=assessment.tier,
        risk_score=assessment.risk_score,
        abo_result=assessment.abo_result,
        hla_mismatch=assessment.hla_mismatch,
        pra_category=assessment.pra_category,
        crossmatch=assessment.crossmatch,
        rule_flags=assessment.rule_flags,
        evidence=[(e.model_dump() if hasattr(e, 'model_dump') else e.dict()) for e in assessment.evidence],
        explanation=assessment.explanation,
        requires_clinician_review=assessment.requires_clinician_review
    )
    db.add(db_assessment)
    db.commit()
    db.refresh(db_assessment)
    return db_assessment

def get_assessment(db: Session, assessment_id: int):
    return db.query(models.Assessment).filter(models.Assessment.id == assessment_id).first()

def get_assessments(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Assessment).order_by(models.Assessment.created_at.desc()).offset(skip).limit(limit).all()
