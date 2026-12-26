import React, { useState } from 'react'
import { ShieldAlert, AlertTriangle, Info, ChevronDown, ChevronUp, CheckCircle2, Sparkles, Activity } from 'lucide-react'

export default function SafetyBanner() {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="safety-disclaimer-banner" role="alert" aria-label="Clinical Decision Support Safety Disclaimer">
      <div className="safety-banner-main">
        <div className="safety-banner-icon-badge">
          <ShieldAlert className="safety-icon" size={20} />
        </div>
        <div className="safety-banner-content">
          <div className="safety-banner-header">
            <div className="safety-tag-group">
              <span className="safety-tag">CLINICAL DECISION SUPPORT SAFETY PROTOCOL</span>
              <span className="safety-version-pill">Research Benchmark v0.1</span>
              <span className="safety-status-pill">
                <span className="safety-pulse-dot"></span>
                Synthetic Validation Cohort
              </span>
            </div>
          </div>
          <p className="safety-banner-primary-text">
            <strong>Clinical Safety Notice:</strong> This platform is an <em>academic decision-support & histocompatibility research prototype</em>.
            It illustrates multi-agent AI verification and does <strong>not</strong> provide autonomous surgical allocations or prescriptive medical orders.
            All immunological crossmatches and transplant approvals require board-certified transplant nephrology and histocompatibility laboratory verification.
          </p>
        </div>
        <button
          type="button"
          className="safety-banner-toggle-btn"
          onClick={() => setExpanded(!expanded)}
          title={expanded ? "Hide regulatory details" : "Show regulatory and data details"}
        >
          <span>{expanded ? 'Less Details' : 'Governance & Cohort'}</span>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {expanded && (
        <div className="safety-banner-expanded">
          <div className="safety-grid">
            <div className="safety-col">
              <div className="safety-col-title">
                <div className="safety-col-icon-wrap ideal">
                  <CheckCircle2 size={15} />
                </div>
                <span>Intended Clinical Use</span>
              </div>
              <p>
                Demonstrates multi-agent AI coordination, deterministic Landsteiner & 6-antigen HLA rule verification, calibrated ML risk quantification, and guideline-grounded RAG retrieval for educational and transplant board exploration.
              </p>
            </div>
            <div className="safety-col">
              <div className="safety-col-title">
                <div className="safety-col-icon-wrap warning">
                  <AlertTriangle size={15} />
                </div>
                <span>Synthetic Research Cohort</span>
              </div>
              <p>
                All 5,000 donor-recipient profiles and test cases utilize synthetically generated clinical parameters aligned with KDIGO/UNOS statistical distributions. Zero Protected Health Information (PHI) is processed or retained.
              </p>
            </div>
            <div className="safety-col">
              <div className="safety-col-title">
                <div className="safety-col-icon-wrap info">
                  <Info size={15} />
                </div>
                <span>Multi-Disciplinary Oversight</span>
              </div>
              <p>
                Deterministic rules simulate standard ABO and HLA loci algorithms, while clinical crossmatching (CDC-XM, FCXM) and desensitization protocols (IVIG, plasmapheresis) require certified histocompatibility laboratory execution.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
