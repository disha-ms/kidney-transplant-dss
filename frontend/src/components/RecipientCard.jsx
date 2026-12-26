import React from 'react'
import { Users, Activity, Dna, AlertTriangle, CheckCircle2, ShieldAlert, FileText } from 'lucide-react'

export default function RecipientCard({ recipient }) {
  if (!recipient) {
    return (
      <div className="medical-card recipient-card empty">
        <div className="card-header-bar recipient-accent">
          <Users size={18} />
          <h4>Recipient Profile</h4>
        </div>
        <div className="card-empty-body">
          <p>No recipient profile selected</p>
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
    pra = 0,
    crossmatch = 'negative',
    egfr = 0,
    diabetes = false,
    hypertension = false,
    infection = false,
    other_comorbidities = '',
  } = recipient

  const isPositiveCrossmatch = String(crossmatch).toLowerCase().includes('positive')
  const isHighPra = Number(pra) > 50
  const isModPra = Number(pra) >= 20 && Number(pra) <= 50

  return (
    <div className={`medical-card recipient-card ${isPositiveCrossmatch ? 'has-danger' : ''}`}>
      <div className="card-header-bar recipient-accent">
        <div className="card-title-group">
          <div className="card-icon-bubble recipient-bubble">
            <Users size={18} />
          </div>
          <div>
            <div className="card-subtitle-tag">RECIPIENT CANDIDATE</div>
            <h4 className="card-main-title">
              ID: <code>{id}</code>
            </h4>
          </div>
        </div>
        <div className="card-header-actions">
          <span className="blood-group-badge">{blood_group}</span>
          <span className={`crossmatch-badge ${isPositiveCrossmatch ? 'crossmatch-pos' : 'crossmatch-neg'}`}>
            XM: {isPositiveCrossmatch ? 'Positive (Incompatible)' : 'Negative (Safe)'}
          </span>
        </div>
      </div>

      <div className="medical-card-body">
        {/* Key recipient vitals & kidney function */}
        <div className="clinical-grid-3">
          <div className="clinical-stat-box">
            <span className="clinical-stat-label">Age / Gender</span>
            <span className="clinical-stat-value">
              {age} yrs <span className="stat-sub">{gender}</span>
            </span>
          </div>
          <div className="clinical-stat-box">
            <span className="clinical-stat-label">PRA Sensitization</span>
            <span className={`clinical-stat-value ${isHighPra ? 'stat-danger' : isModPra ? 'stat-warning' : 'stat-normal'}`}>
              {Number(pra).toFixed(1)}% <span className="stat-sub">{isHighPra ? '(High)' : isModPra ? '(Mod)' : '(Low)'}</span>
            </span>
          </div>
          <div className="clinical-stat-box">
            <span className="clinical-stat-label">Baseline eGFR</span>
            <span className="clinical-stat-value">
              {Number(egfr).toFixed(1)} <span className="stat-sub">mL/min</span>
            </span>
          </div>
        </div>

        {/* HLA Allele Matrix */}
        <div className="hla-matrix-section">
          <div className="hla-section-header">
            <Dna size={14} className="hla-icon" />
            <span>HLA Recipient Typing (6 Antigens)</span>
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

        {/* Medical History & Etiology */}
        <div className="medical-history-section">
          <span className="section-mini-title">Comorbidities & Clinical Notes</span>
          <div className="health-badges-row">
            <div className={`health-flag ${diabetes ? 'flag-active' : 'flag-clear'}`}>
              {diabetes ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
              <span>Diabetes: {diabetes ? 'Yes' : 'No'}</span>
            </div>
            <div className={`health-flag ${hypertension ? 'flag-active' : 'flag-clear'}`}>
              {hypertension ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
              <span>HTN: {hypertension ? 'Yes' : 'No'}</span>
            </div>
            <div className={`health-flag ${infection ? 'flag-danger' : 'flag-clear'}`}>
              {infection ? <ShieldAlert size={12} /> : <CheckCircle2 size={12} />}
              <span>Infection: {infection ? 'Active' : 'No'}</span>
            </div>
          </div>
          {other_comorbidities && other_comorbidities !== 'None' && (
            <div className="comorbidities-callout">
              <FileText size={13} />
              <span><strong>Notes:</strong> {other_comorbidities}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
