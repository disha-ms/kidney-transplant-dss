import React from 'react'
import { FlaskConical, CheckCircle2, AlertTriangle, XCircle, ShieldCheck, ShieldAlert, ChevronRight, Info } from 'lucide-react'
import RiskBadge from './RiskBadge'

export default function RuleEngineCard({ result, donor, recipient }) {
  if (!result) {
    return (
      <div className="medical-card rule-card empty">
        <div className="card-header-bar rules-accent">
          <FlaskConical size={18} />
          <h4>Deterministic Rule Engine</h4>
        </div>
        <div className="card-empty-body">
          <p>Run or select an assessment to evaluate deterministic matching rules</p>
        </div>
      </div>
    )
  }

  const {
    tier = 'Acceptable',
    rules_status = null,
    abo_result = 'Compatible',
    hla_mismatch = 0,
    pra_category = 'Low',
    crossmatch = 'negative',
    rule_flags = [],
    contraindications = [],
    requires_clinician_review = false,
  } = result

  // Derive Layer 1 gate status
  const gateStatus = rules_status || (
    String(tier).toUpperCase().includes('FAIL') || String(tier).toUpperCase().includes('NOT ELIGIBLE') || (contraindications && contraindications.length > 0)
      ? 'FAIL'
      : String(tier).toUpperCase().includes('FLAG') || rule_flags.length > 0
        ? 'FLAG'
        : 'PASS'
  )

  const isAboCompat = !String(abo_result).toLowerCase().includes('incompatible')
  const isXmSafe = String(crossmatch).toLowerCase() === 'negative'
  const isHlaZero = Number(hla_mismatch) === 0

  return (
    <div className="medical-card rule-card">
      <div className="card-header-bar rules-accent">
        <div className="card-title-group">
          <div className="card-icon-bubble rules-bubble">
            <FlaskConical size={18} />
          </div>
          <div>
            <div className="card-subtitle-tag">LAYER 1 DETERMINISTIC RULES GATE • AUTHORITATIVE</div>
            <h4 className="card-main-title">Protocol Evaluation Engine</h4>
          </div>
        </div>
        <div className="card-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span className={`risk-badge-pill size-sm ${gateStatus === 'PASS' ? 'risk-badge-green' : gateStatus === 'FLAG' ? 'risk-badge-yellow' : 'risk-badge-red'}`} style={{ fontWeight: 800 }}>
            {gateStatus === 'PASS' ? <ShieldCheck size={12} /> : gateStatus === 'FLAG' ? <AlertTriangle size={12} /> : <XCircle size={12} />}
            <span>GATE: {gateStatus}</span>
          </span>
          <RiskBadge tier={tier} size="sm" />
        </div>
      </div>

      <div className="medical-card-body">
        {/* Core Deterministic Criteria Checklist */}
        <div className="rules-metrics-grid">
          {/* ABO */}
          <div className={`rule-metric-box ${isAboCompat ? 'rule-pass' : 'rule-fail'}`}>
            <div className="rule-metric-top">
              <span className="rule-metric-name">ABO Blood Matching</span>
              {isAboCompat ? <CheckCircle2 size={16} className="pass-icon" /> : <XCircle size={16} className="fail-icon" />}
            </div>
            <div className="rule-metric-val">{abo_result}</div>
            <div className="rule-metric-sub">
              {donor?.blood_group || '?'} → {recipient?.blood_group || '?'} [Hard Rule]
            </div>
          </div>

          {/* HLA Mismatch (Layer 2 Graded ML Feature) */}
          <div className={`rule-metric-box ${hla_mismatch <= 2 ? 'rule-pass' : 'rule-warn'}`}>
            <div className="rule-metric-top">
              <span className="rule-metric-name">HLA Distance (Graded ML)</span>
              {hla_mismatch === 0 ? (
                <ShieldCheck size={16} className="pass-icon" />
              ) : hla_mismatch <= 3 ? (
                <CheckCircle2 size={16} className="pass-icon" />
              ) : (
                <AlertTriangle size={16} className="warn-icon" />
              )}
            </div>
            <div className="rule-metric-val">{hla_mismatch} / 6 <span className="stat-sub">Loci</span></div>
            <div className="rule-metric-sub">
              {hla_mismatch === 0 ? '0-Mismatch (Protective)' : hla_mismatch <= 3 ? 'Low Disparity (Layer 2 Graded)' : 'High Disparity (Layer 2 Graded)'}
            </div>
          </div>

          {/* Crossmatch */}
          <div className={`rule-metric-box ${isXmSafe ? 'rule-pass' : 'rule-fail'}`}>
            <div className="rule-metric-top">
              <span className="rule-metric-name">Crossmatch / DSA Safety</span>
              {isXmSafe ? <CheckCircle2 size={16} className="pass-icon" /> : <XCircle size={16} className="fail-icon" />}
            </div>
            <div className="rule-metric-val">{crossmatch.toUpperCase()}</div>
            <div className="rule-metric-sub">
              {isXmSafe ? 'Negative [Hard Rule Cleared]' : 'Positive [Hard FAIL - Precedence]'}
            </div>
          </div>

          {/* PRA Category */}
          <div className={`rule-metric-box ${pra_category === 'Low' || pra_category === 'Low sensitization' ? 'rule-pass' : 'rule-warn'}`}>
            <div className="rule-metric-top">
              <span className="rule-metric-name">PRA Sensitization</span>
              {pra_category === 'Low' || pra_category === 'Low sensitization' ? <CheckCircle2 size={16} className="pass-icon" /> : <AlertTriangle size={16} className="warn-icon" />}
            </div>
            <div className="rule-metric-val">{pra_category}</div>
            <div className="rule-metric-sub">
              {pra_category.toLowerCase().includes('low') ? 'Standard Protocol' : 'Desensitization Watch'}
            </div>
          </div>
        </div>

        {/* Absolute Contraindications Warning if FAIL */}
        {contraindications && contraindications.length > 0 && (
          <div style={{ margin: '0.85rem 0', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm, 8px)', background: 'var(--risk-red-bg)', border: '1px solid var(--risk-red-border)', color: 'var(--risk-red)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: '0.82rem', marginBottom: '0.25rem' }}>
              <XCircle size={14} color="var(--risk-red)" />
              <span>Layer 1 Authoritative Rejection (FAIL Precedence Triggered):</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.78rem', lineHeight: '1.4' }}>
              {contraindications.map((c, i) => (
                <li key={i}><strong>{c}</strong></li>
              ))}
            </ul>
          </div>
        )}

        {/* Clinical Flags Triggered */}
        <div className="rule-flags-container">
          <div className="rule-flags-header">
            <span className="section-mini-title">
              Evaluated Rule Flags & Advisories ({rule_flags.length})
            </span>
            {requires_clinician_review && (
              <span className="clinician-review-pill">
                <AlertTriangle size={12} /> Clinician Review Required
              </span>
            )}
          </div>

          {rule_flags.length === 0 ? (
            <div className="no-flags-notice">
              <CheckCircle2 size={15} style={{ color: 'var(--risk-green)' }} />
              <span>Layer 1 deterministic rules evaluated clean — all protocol safety criteria cleared (PASS).</span>
            </div>
          ) : (
            <div className="flags-list">
              {rule_flags.map((flag, idx) => (
                <div key={idx} className="flag-row-item">
                  <div className="flag-bullet">
                    <ChevronRight size={13} />
                  </div>
                  <span className="flag-text">{flag}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
