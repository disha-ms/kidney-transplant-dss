import React from 'react'
import { Heart, Activity, User, AlertTriangle, CheckCircle2, ShieldAlert, Dna } from 'lucide-react'

export default function DonorCard({ donor, isCompact = false }) {
  if (!donor) {
    return (
      <div className="medical-card donor-card empty">
        <div className="card-header-bar donor-accent">
          <Heart size={18} />
          <h4>Donor Profile</h4>
        </div>
        <div className="card-empty-body">
          <p>No donor profile selected</p>
        </div>
      </div>
    )
  }

  const {
    id = '—',
    age = '—',
    gender = '—',
    blood_group = '—',
    hla_a1 = '—',
    hla_a2 = '—',
    hla_b1 = '—',
    hla_b2 = '—',
    hla_dr1 = '—',
    hla_dr2 = '—',
    creatinine = 0,
    diabetes = false,
    hypertension = false,
    infection = false,
    malignancy = false,
    is_synthetic = false,
  } = donor

  const isCreatinineElevated = Number(creatinine) > 1.3
  const hasContraindications = malignancy || infection

  return (
    <div className={`medical-card donor-card ${hasContraindications ? 'has-warning' : ''}`}>
      <div className="card-header-bar donor-accent">
        <div className="card-title-group">
          <div className="card-icon-bubble donor-bubble">
            <Heart size={18} />
          </div>
          <div>
            <div className="card-subtitle-tag">DONOR PROFILE</div>
            <h4 className="card-main-title">
              ID: <code>{id}</code>
            </h4>
          </div>
        </div>
        <div className="card-header-actions">
          <span className="blood-group-badge">{blood_group}</span>
          {is_synthetic && <span className="synthetic-pill">Synthetic</span>}
        </div>
      </div>

      <div className="medical-card-body">
        {/* Key vitals & demographics */}
        <div className="clinical-grid-3">
          <div className="clinical-stat-box">
            <span className="clinical-stat-label">Age / Gender</span>
            <span className="clinical-stat-value">
              {age} yrs <span className="stat-sub">{gender}</span>
            </span>
          </div>
          <div className="clinical-stat-box">
            <span className="clinical-stat-label">Blood Group</span>
            <span className="clinical-stat-value highlight-abo">{blood_group}</span>
          </div>
          <div className="clinical-stat-box">
            <span className="clinical-stat-label">Serum Creatinine</span>
            <span className={`clinical-stat-value ${isCreatinineElevated ? 'stat-danger' : 'stat-normal'}`}>
              {creatinine} <span className="stat-sub">mg/dL</span>
            </span>
          </div>
        </div>

        {/* HLA Allele Matrix */}
        <div className="hla-matrix-section">
          <div className="hla-section-header">
            <Dna size={14} className="hla-icon" />
            <span>HLA Loci Typing (6 Antigens)</span>
          </div>
          <div className="hla-chips-grid">
            <div className="hla-chip">
              <span className="hla-locus">HLA-A</span>
              <span className="hla-alleles">{hla_a1} / {hla_a2}</span>
            </div>
            <div className="hla-chip">
              <span className="hla-locus">HLA-B</span>
              <span className="hla-alleles">{hla_b1} / {hla_b2}</span>
            </div>
            <div className="hla-chip">
              <span className="hla-locus">HLA-DR</span>
              <span className="hla-alleles">{hla_dr1} / {hla_dr2}</span>
            </div>
          </div>
        </div>

        {/* Clinical History & Safety Checks */}
        <div className="medical-history-section">
          <span className="section-mini-title">Medical History & Screening</span>
          <div className="health-badges-row">
            <div className={`health-flag ${diabetes ? 'flag-active' : 'flag-clear'}`}>
              {diabetes ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
              <span>Diabetes: {diabetes ? 'Present' : 'None'}</span>
            </div>
            <div className={`health-flag ${hypertension ? 'flag-active' : 'flag-clear'}`}>
              {hypertension ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
              <span>HTN: {hypertension ? 'Present' : 'None'}</span>
            </div>
            <div className={`health-flag ${infection ? 'flag-danger' : 'flag-clear'}`}>
              {infection ? <ShieldAlert size={12} /> : <CheckCircle2 size={12} />}
              <span>Infection: {infection ? 'Active (Risk)' : 'None'}</span>
            </div>
            <div className={`health-flag ${malignancy ? 'flag-danger' : 'flag-clear'}`}>
              {malignancy ? <ShieldAlert size={12} /> : <CheckCircle2 size={12} />}
              <span>Malignancy: {malignancy ? 'Positive (Contraindicated)' : 'Negative'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
