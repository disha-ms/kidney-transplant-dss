import os
import random
import pandas as pd
import numpy as np

# Ensure data directory exists
os.makedirs("data", exist_ok=True)

# Seed for reproducibility
np.random.seed(42)
random.seed(42)

# Config
NUM_RECORDS = 5000

BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
GENDERS = ['Male', 'Female', 'Other']

# HLA common antigens
HLA_A_ALLELES = ['A2', 'A1', 'A3', 'A24', 'A11', 'A30', 'A68', 'A23', 'A26', 'A29']
HLA_B_ALLELES = ['B7', 'B8', 'B44', 'B35', 'B18', 'B51', 'B60', 'B62', 'B13', 'B27']
HLA_DR_ALLELES = ['DR1', 'DR4', 'DR15', 'DR3', 'DR7', 'DR11', 'DR13', 'DR8', 'DR9', 'DR10']

def generate_hla():
    return {
        'hla_a1': random.choice(HLA_A_ALLELES),
        'hla_a2': random.choice(HLA_A_ALLELES),
        'hla_b1': random.choice(HLA_B_ALLELES),
        'hla_b2': random.choice(HLA_B_ALLELES),
        'hla_dr1': random.choice(HLA_DR_ALLELES),
        'hla_dr2': random.choice(HLA_DR_ALLELES)
    }

def check_abo_compatibility(d_group, r_group):
    # Strip Rh factor for ABO mapping
    d = d_group[:-1]
    r = r_group[:-1]
    
    if d == 'O':
        return True
    if d == 'A' and r in ['A', 'AB']:
        return True
    if d == 'B' and r in ['B', 'AB']:
        return True
    if d == 'AB' and r == 'AB':
        return True
    return False

def calculate_hla_mismatch(d, r):
    mismatch = 0
    # Compare HLA-A
    d_a = {d['hla_a1'], d['hla_a2']}
    r_a = {r['hla_a1'], r['hla_a2']}
    # Number of donor alleles not present in recipient
    mismatch += len(d_a - r_a)
    
    # Compare HLA-B
    d_b = {d['hla_b1'], d['hla_b2']}
    r_b = {r['hla_b1'], r['hla_b2']}
    mismatch += len(d_b - r_b)
    
    # Compare HLA-DR
    d_dr = {d['hla_dr1'], d['hla_dr2']}
    r_dr = {r['hla_dr1'], r['hla_dr2']}
    mismatch += len(d_dr - r_dr)
    
    return min(mismatch, 6)

def generate_records():
    donors = []
    recipients = []
    pairs = []

    for i in range(NUM_RECORDS):
        donor_id = f"D-{10000 + i}"
        recipient_id = f"R-{20000 + i}"
        
        # Donor details
        d_age = int(np.clip(np.random.normal(45, 15), 18, 75))
        d_gender = random.choice(GENDERS)
        d_bg = random.choice(BLOOD_GROUPS)
        d_hla = generate_hla()
        d_creatinine = round(float(np.clip(np.random.normal(0.9, 0.3), 0.4, 2.5)), 2)
        d_diabetes = random.choices([True, False], weights=[0.12, 0.88])[0]
        d_hypertension = random.choices([True, False], weights=[0.25, 0.75])[0]
        d_infection = random.choices([True, False], weights=[0.02, 0.98])[0]
        d_malignancy = random.choices([True, False], weights=[0.01, 0.99])[0]
        
        donors.append({
            'id': donor_id,
            'age': d_age,
            'gender': d_gender,
            'blood_group': d_bg,
            **d_hla,
            'creatinine': d_creatinine,
            'diabetes': d_diabetes,
            'hypertension': d_hypertension,
            'infection': d_infection,
            'malignancy': d_malignancy,
            'is_synthetic': True
        })

        # Recipient details
        r_age = int(np.clip(np.random.normal(50, 12), 12, 80))
        r_gender = random.choice(GENDERS)
        r_bg = random.choice(BLOOD_GROUPS)
        r_hla = generate_hla()
        r_pra = round(float(np.clip(np.random.exponential(15), 0, 100)), 1)
        r_crossmatch = random.choices(["positive", "negative"], weights=[0.04, 0.96])[0]
        r_egfr = round(float(np.clip(np.random.normal(12, 3), 3, 30)), 1) # typically low egfr when needing transplant
        r_diabetes = random.choices([True, False], weights=[0.30, 0.70])[0]
        r_hypertension = random.choices([True, False], weights=[0.60, 0.40])[0]
        r_infection = random.choices([True, False], weights=[0.05, 0.95])[0]
        
        # Comorbidities
        comorb_list = []
        if random.random() < 0.15:
            comorb_list.append("cardiovascular disease")
        if random.random() < 0.08:
            comorb_list.append("obesity")
        if random.random() < 0.05:
            comorb_list.append("copd")
        r_comorbs = ", ".join(comorb_list) if comorb_list else "none"
        
        recipients.append({
            'id': recipient_id,
            'age': r_age,
            'gender': r_gender,
            'blood_group': r_bg,
            **r_hla,
            'pra': r_pra,
            'crossmatch': r_crossmatch,
            'egfr': r_egfr,
            'diabetes': r_diabetes,
            'hypertension': r_hypertension,
            'infection': r_infection,
            'other_comorbidities': r_comorbs,
            'is_synthetic': True
        })

        # Calculations
        abo_comp = check_abo_compatibility(d_bg, r_bg)
        hla_mis = calculate_hla_mismatch(d_hla, r_hla)
        age_diff = abs(d_age - r_age)
        
        # Rule out absolute contraindications (Active infection, active malignancy, positive crossmatch)
        # Note: If a pair has absolute contraindications, we should model it, but let's label it for the ML risk score.
        # Research risk score: probability of graft failure / high complications at 1 year.
        # High risk factors:
        # - High HLA Mismatch (e.g. count >= 4 increases risk)
        # - High PRA (sensitized recipient, PRA >= 50%)
        # - Incompatible ABO (extremely high risk if not desensitized)
        # - Older donor age (> 65)
        # - Recipient comorbidities
        # Let's write a formula to compute base probability, add noise, and threshold it to 0 or 1.
        
        base_prob = 0.05 # base risk
        if not abo_comp:
            base_prob += 0.45
        if hla_mis >= 4:
            base_prob += 0.15
        if r_pra >= 50:
            base_prob += 0.20
        if d_age > 60:
            base_prob += 0.10
        if r_age > 65:
            base_prob += 0.08
        if d_creatinine > 1.5:
            base_prob += 0.12
        if r_diabetes or d_diabetes:
            base_prob += 0.08
        if r_crossmatch == "positive":
            base_prob += 0.50 # positive crossmatch causes rejection
            
        # Add random normal noise to probability
        risk_prob = np.clip(base_prob + np.random.normal(0, 0.08), 0.0, 1.0)
        
        # Risk binary label (1 = High Risk / Complication / Graft failure within 1yr, 0 = Low Risk / Success)
        research_risk_label = 1 if risk_prob > 0.35 else 0

        pairs.append({
            'donor_id': donor_id,
            'recipient_id': recipient_id,
            'donor_age': d_age,
            'recipient_age': r_age,
            'age_difference': age_diff,
            'abo_compatible': int(abo_comp),
            'hla_mismatch': hla_mis,
            'pra': r_pra,
            'crossmatch': r_crossmatch,
            'donor_creatinine': d_creatinine,
            'recipient_egfr': r_egfr,
            'donor_diabetes': int(d_diabetes),
            'recipient_diabetes': int(r_diabetes),
            'donor_hypertension': int(d_hypertension),
            'recipient_hypertension': int(r_hypertension),
            'donor_infection': int(d_infection),
            'recipient_infection': int(r_infection),
            'donor_malignancy': int(d_malignancy),
            'comorbidities_count': len(comorb_list),
            'research_risk_probability': round(float(risk_prob), 4),
            'research_risk_label': research_risk_label,
            'is_synthetic': True
        })

    # Save to CSV
    pd.DataFrame(donors).to_csv("data/donors.csv", index=False)
    pd.DataFrame(recipients).to_csv("data/recipients.csv", index=False)
    pd.DataFrame(pairs).to_csv("data/transplant_pairs.csv", index=False)
    print(f"Generated {NUM_RECORDS} synthetic records.")
    print("Files saved: data/donors.csv, data/recipients.csv, data/transplant_pairs.csv")

if __name__ == "__main__":
    generate_records()
