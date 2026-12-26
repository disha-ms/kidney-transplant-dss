from typing import Dict, List, Any
import re
from .config import settings

def clean_blood_group(bg: str) -> str:
    """Normalizes blood group string (e.g. ' a+ ' -> 'A', 'O-' -> 'O')."""
    if not bg:
        return 'O'
    s = str(bg).strip().upper()
    match = re.match(r'^(A|B|AB|O)', s)
    if match:
        return match.group(1)
    return 'O'

def check_abo_compatibility(donor_bg: str, recipient_bg: str) -> bool:
    """
    Determines if donor and recipient blood groups are compatible for kidney transplant.
    Ignores Rh factor as only ABO carbohydrate antigens are expressed on vascular endothelium and kidney tissue.
    - O donor is universal donor (compatible with O, A, B, AB)
    - A donor is compatible with A and AB
    - B donor is compatible with B and AB
    - AB donor is compatible only with AB
    """
    d = clean_blood_group(donor_bg)
    r = clean_blood_group(recipient_bg)
    
    if d == 'O':
        return True
    if d == 'A' and r in ['A', 'AB']:
        return True
    if d == 'B' and r in ['B', 'AB']:
        return True
    if d == 'AB' and r == 'AB':
        return True
    return False

def normalize_hla_allele(allele: Any) -> str:
    """Normalizes HLA allele strings (e.g. 'HLA-A*02' -> 'A2', 'a02' -> 'A2', 'DR1' -> 'DR1')."""
    if not allele:
        return ""
    s = str(allele).strip().upper()
    # Remove HLA- prefix if present
    s = re.sub(r'^HLA-', '', s)
    # Remove asterisk notation like A*02 -> A02 -> A2
    s = s.replace('*', '')
    # Simplify leading zeroes in allele number (e.g. A02 -> A2)
    s = re.sub(r'([A-Z]+)0+(\d+)', r'\1\2', s)
    return s

def calculate_hla_mismatches(donor: Any, recipient: Any) -> Dict[str, Any]:
    """
    Compares donor and recipient HLA-A, HLA-B, and HLA-DR antigens (6-antigen matching).
    Calculates mismatches based on donor antigens absent in the recipient.
    """
    d_a1 = normalize_hla_allele(getattr(donor, 'hla_a1', ''))
    d_a2 = normalize_hla_allele(getattr(donor, 'hla_a2', ''))
    r_a1 = normalize_hla_allele(getattr(recipient, 'hla_a1', ''))
    r_a2 = normalize_hla_allele(getattr(recipient, 'hla_a2', ''))

    d_b1 = normalize_hla_allele(getattr(donor, 'hla_b1', ''))
    d_b2 = normalize_hla_allele(getattr(donor, 'hla_b2', ''))
    r_b1 = normalize_hla_allele(getattr(recipient, 'hla_b1', ''))
    r_b2 = normalize_hla_allele(getattr(recipient, 'hla_b2', ''))

    d_dr1 = normalize_hla_allele(getattr(donor, 'hla_dr1', ''))
    d_dr2 = normalize_hla_allele(getattr(donor, 'hla_dr2', ''))
    r_dr1 = normalize_hla_allele(getattr(recipient, 'hla_dr1', ''))
    r_dr2 = normalize_hla_allele(getattr(recipient, 'hla_dr2', ''))

    # HLA-A comparison
    donor_a = {a for a in [d_a1, d_a2] if a}
    recipient_a = {a for a in [r_a1, r_a2] if a}
    mismatch_a = len(donor_a - recipient_a)

    # HLA-B comparison
    donor_b = {b for b in [d_b1, d_b2] if b}
    recipient_b = {b for b in [r_b1, r_b2] if b}
    mismatch_b = len(donor_b - recipient_b)

    # HLA-DR comparison
    donor_dr = {dr for dr in [d_dr1, d_dr2] if dr}
    recipient_dr = {dr for dr in [r_dr1, r_dr2] if dr}
    mismatch_dr = len(donor_dr - recipient_dr)

    total_mismatch = mismatch_a + mismatch_b + mismatch_dr

    return {
        "mismatch_a": mismatch_a,
        "mismatch_b": mismatch_b,
        "mismatch_dr": mismatch_dr,
        "total_mismatch": total_mismatch
    }

def get_pra_category(pra: float) -> str:
    """
    Categorizes the Percent Reactive Antibody (PRA) sensitization level.
    """
    if pra < settings.PRA_LOW_THRESHOLD:
        return "Low sensitization"
    elif pra < settings.PRA_HIGH_THRESHOLD:
        return "Moderate sensitization"
    else:
        return "High sensitization"

def evaluate_rules(donor: Any, recipient: Any, ml_risk_score: float = 0.0) -> Dict[str, Any]:
    """
    LAYER 1: DETERMINISTIC RULES GATE (AUTHORITATIVE)
    
    Evaluates hard clinical rules and advisory flags:
    - PASS: All hard criteria cleared, no adverse clinical flags.
    - FLAG: Hard criteria cleared, but advisory flags require specialist review.
    - FAIL: Hard clinical rule violation / absolute contraindication.
    
    *FAIL strictly takes precedence over FLAG.*
    *ABO compatibility, crossmatch/DSA, and absolute contraindications are hard FAIL rules.*
    *HLA mismatch is handled as an advisory flag in Layer 1 and a continuous graded risk in Layer 2.*
    """
    rule_flags: List[str] = []
    contraindications: List[str] = []
    advisory_flags: List[str] = []

    d_bg = getattr(donor, 'blood_group', 'O+')
    r_bg = getattr(recipient, 'blood_group', 'O+')
    d_age = getattr(donor, 'age', 40)
    r_age = getattr(recipient, 'age', 40)
    d_creat = getattr(donor, 'creatinine', 1.0)
    r_pra = float(getattr(recipient, 'pra', 0.0))
    crossmatch_status = str(getattr(recipient, 'crossmatch', 'negative')).strip().lower()

    # -------------------------------------------------------------------------
    # 1. HARD CLINICAL RULES (CONTRAINDICATIONS -> FAIL)
    # -------------------------------------------------------------------------
    
    # 1A. ABO Compatibility Check (Hard Clinical Rule)
    abo_comp = check_abo_compatibility(d_bg, r_bg)
    abo_result = "compatible" if abo_comp else "incompatible"
    if not abo_comp:
        contra_msg = f"ABO Incompatible: Donor {d_bg} to Recipient {r_bg} is an absolute immunological barrier under standard protocol"
        contraindications.append(contra_msg)
        rule_flags.append(f"ABO Incompatible: Donor {d_bg} to Recipient {r_bg} (Requires specialized desensitization protocol)")

    # 1B. Crossmatch Check / DSA (Hard Clinical Rule)
    if crossmatch_status == "positive":
        contra_msg = "Positive Crossmatch: Absolute immunologic contraindication (high risk of hyperacute rejection)"
        contraindications.append(contra_msg)
        rule_flags.append("Positive T/B-cell Crossmatch: Absolute contraindication")

    # 1C. Active Infection Checks (Hard Clinical Rule)
    if getattr(donor, 'infection', False):
        contraindications.append("Donor active infection (Risk of donor-derived systemic pathogen transmission)")
        rule_flags.append("Donor Active Infection Contraindication")
    if getattr(recipient, 'infection', False):
        contraindications.append("Recipient active infection (Contraindicates induction immunosuppression)")
        rule_flags.append("Recipient Active Infection Contraindication")

    # 1D. Active Malignancy Check (Hard Clinical Rule)
    if getattr(donor, 'malignancy', False):
        contraindications.append("Donor active malignancy (Risk of transmission of occult neoplastic cells)")
        rule_flags.append("Donor Active Malignancy Contraindication")

    # 1E. Recipient Absolute Medical Comorbidities (Hard Clinical Rule)
    r_comorbs = str(getattr(recipient, 'other_comorbidities', '')).lower()
    for contra in settings.ABSOLUTE_CONTRAINDICATIONS:
        if contra.lower() in r_comorbs:
            contraindications.append(f"Recipient absolute contraindication: {contra}")
            rule_flags.append(f"Absolute Contraindication Triggered: {contra}")

    # -------------------------------------------------------------------------
    # 2. ADVISORY / MONITORING CLINICAL FLAGS (FLAG)
    # -------------------------------------------------------------------------

    # 2A. HLA Mismatch (Graded ML Risk Feature - NOT a hard rejection rule)
    hla_result = calculate_hla_mismatches(donor, recipient)
    total_mismatch = hla_result["total_mismatch"]
    if total_mismatch == 0:
        rule_flags.append("Zero HLA Mismatch (0/6 loci): Optimal histocompatibility balance")
    elif total_mismatch >= 5:
        adv_msg = f"High HLA Antigen Mismatch ({total_mismatch}/6 loci): Handled as graded ML risk factor; enhanced surveillance recommended"
        advisory_flags.append(adv_msg)
        rule_flags.append(adv_msg)
    elif total_mismatch >= 3:
        adv_msg = f"Moderate HLA Antigen Mismatch ({total_mismatch}/6 loci): Standard maintenance immunosuppression required"
        advisory_flags.append(adv_msg)
        rule_flags.append(adv_msg)

    # 2B. PRA Sensitization Check (Advisory Flag)
    pra_category = get_pra_category(r_pra)
    if pra_category == "High sensitization":
        adv_msg = f"High Recipient Sensitization (PRA {r_pra:.1f}% >= 80%): Elevated ABMR hazard; desensitization required"
        advisory_flags.append(adv_msg)
        rule_flags.append(adv_msg)
    elif pra_category == "Moderate sensitization":
        adv_msg = f"Moderate Recipient Sensitization (PRA {r_pra:.1f}%: 20-80%): Elevated anti-HLA antibodies"
        advisory_flags.append(adv_msg)
        rule_flags.append(adv_msg)

    # 2C. Donor Renal Function Check (Advisory Flag)
    if d_creat > 2.0:
        adv_msg = f"Elevated Donor Serum Creatinine ({d_creat:.2f} mg/dL): High risk for Delayed Graft Function (DGF)"
        advisory_flags.append(adv_msg)
        rule_flags.append(adv_msg)

    # 2D. Age Disparity and Extremes (Advisory Flags)
    age_gap = abs(d_age - r_age)
    if age_gap >= settings.AGE_DIFFERENCE_WARN_THRESHOLD:
        adv_msg = f"Significant Donor-Recipient Age Gap ({age_gap} years): Longevity & nephron mass disparity"
        advisory_flags.append(adv_msg)
        rule_flags.append(adv_msg)
    if d_age >= 65:
        adv_msg = f"Expanded Criteria Donor (Age {d_age}): Increased vulnerability to chronic graft attrition"
        advisory_flags.append(adv_msg)
        rule_flags.append(adv_msg)
    if r_age >= 70:
        adv_msg = f"Geriatric Recipient (Age {r_age}): Requires tailored immunosuppressive dosage"
        advisory_flags.append(adv_msg)
        rule_flags.append(adv_msg)

    # 2E. Comorbidity Burden (Advisory Flags)
    d_diab = getattr(donor, 'diabetes', False)
    r_diab = getattr(recipient, 'diabetes', False)
    d_htn = getattr(donor, 'hypertension', False)
    r_htn = getattr(recipient, 'hypertension', False)
    if (d_diab and r_diab) or (d_htn and r_htn):
        adv_msg = "Concordant Metabolic Comorbidities (Diabetes/Hypertension present in pair)"
        advisory_flags.append(adv_msg)
        rule_flags.append(adv_msg)

    # -------------------------------------------------------------------------
    # 3. LAYER 1 GATE OUTCOME (PASS / FLAG / FAIL)
    # *FAIL strictly takes precedence over FLAG*
    # -------------------------------------------------------------------------
    if len(contraindications) > 0:
        rules_status = "FAIL"
        tier = "FAIL / NOT ELIGIBLE"
        requires_clinician_review = True
    elif len(advisory_flags) > 0:
        rules_status = "FLAG"
        tier = "FLAG / ACCEPTABLE WITH CLINICAL REVIEW"
        requires_clinician_review = True
    else:
        rules_status = "PASS"
        tier = "PASS / IDEAL MATCH"
        requires_clinician_review = False

    return {
        "rules_status": rules_status,
        "tier": tier,
        "abo_result": abo_result,
        "hla_mismatch": total_mismatch,
        "hla_mismatch_a": hla_result["mismatch_a"],
        "hla_mismatch_b": hla_result["mismatch_b"],
        "hla_mismatch_dr": hla_result["mismatch_dr"],
        "pra_category": pra_category,
        "crossmatch": crossmatch_status,
        "rule_flags": rule_flags,
        "contraindications": contraindications,
        "advisory_flags": advisory_flags,
        "requires_clinician_review": requires_clinician_review
    }

