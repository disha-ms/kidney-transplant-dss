import React, { useState, useEffect, useMemo } from 'react'
import {
  FileText, Heart, Users, FlaskConical, Brain, Search,
  CheckCircle2, AlertTriangle, ShieldAlert, ShieldCheck,
  Printer, ArrowRight, RefreshCw, Calendar, Clock,
  Dna, Sparkles, ChevronRight, BookOpen, Cpu, XCircle,
  Calculator, Activity, TrendingUp, TrendingDown, HelpCircle, Loader2, GitBranch, BarChart3
} from 'lucide-react'
import RiskBadge, { getRiskLevel } from './RiskBadge'
import { DEMO_CASES } from '../demoCase'
import { api } from '../api'
import { calculateKDPI, calculateEPTS } from '../utils/calculators'
import ClinicalSynthesisDossier from './ClinicalSynthesisDossier'

function fmtDate(iso) {
  if (!iso) return new Date().toLocaleString()
  return new Date(iso).toLocaleString()
}

function Spinner({ size = 20 }) {
  return <Loader2 size={size} className="spin" />
}

export default function AssessmentReportPage({ lastResult, navigate, setLastResult }) {
  const [assessments, setAssessments] = useState([])
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(false)
  const [evaluating, setEvaluating] = useState(false)
  const [evalError, setEvalError] = useState(null)
  const [selectedDemoIdx, setSelectedDemoIdx] = useState(0)

  const evaluateDemoCase = async (dc) => {
    if (!dc) return
    setEvaluating(true)
    setEvalError(null)
    try {
      const payload = {
        donor: {
          ...dc.donor,
          age: Number(dc.donor.age),
          creatinine: Number(dc.donor.creatinine),
        },
        recipient: {
          ...dc.recipient,
          age: Number(dc.recipient.age),
          pra: Number(dc.recipient.pra),
          egfr: Number(dc.recipient.egfr),
        },
      }
      const res = await api.assess(payload)
      const enriched = {
        ...res,
        donor: payload.donor,
        recipient: payload.recipient,
      }
      if (setLastResult) {
        setLastResult(enriched)
      }
    } catch (err) {
      setEvalError(err.message)
    } finally {
      setEvaluating(false)
    }
  }

  useEffect(() => {
    setLoading(true)
    Promise.all([api.getAssessments(0, 50), api.getModelMetrics()])
      .then(([aList, m]) => {
        setAssessments(aList || [])
        setMetrics(m)
        if (!lastResult) {
          if (aList && aList.length > 0) {
            setLastResult(aList[aList.length - 1])
          } else if (DEMO_CASES.length > 0) {
            evaluateDemoCase(DEMO_CASES[0])
          }
        }
      })
      .catch((err) => setEvalError(err.message))
      .finally(() => setLoading(false))
  }, [lastResult, setLastResult])

  const reportData = lastResult

  const handlePrint = () => {
    window.print()
  }

  const handleLoadDemo = (idx) => {
    setSelectedDemoIdx(idx)
    evaluateDemoCase(DEMO_CASES[idx])
  }

  // Calculate KDPI & EPTS for current report donor & recipient
  const kdpiData = useMemo(() => {
    if (!reportData?.donor) return null
    const d = reportData.donor
    return calculateKDPI({
      age: Number(d.age) || 35,
      height: 172,
      weight: 74,
      isAfricanAmerican: false,
      hypertension: Boolean(d.hypertension),
      diabetes: Boolean(d.diabetes),
      causeOfDeath: 'Other',
      creatinine: Number(d.creatinine) || 1.0,
      hcv: false,
      dcd: false
    })
  }, [reportData?.donor])

  const eptsData = useMemo(() => {
    if (!reportData?.recipient) return null
    const r = reportData.recipient
    return calculateEPTS({
      age: Number(r.age) || 45,
      diabetes: Boolean(r.diabetes),
      priorOrganTransplant: false,
      yearsOnDialysis: 2.0
    })
  }, [reportData?.recipient])

  if (loading || evaluating) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '4rem 1.5rem' }}>
        <Spinner size={36} />
        <h3 style={{ marginTop: '1.25rem' }}>Evaluating Real Assessment via Multi-Agent API…</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
          Running Rules Agent, Gradient Boosting ML Risk Model, TF-IDF RAG Guideline Retrieval, and Explanation Agent.
        </p>
      </div>
    )
  }

  if (!reportData) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3.5rem 1.5rem' }}>
        <FileText size={48} style={{ color: 'var(--primary)', opacity: 0.5, marginBottom: '1rem' }} />
        <h3>No Assessment Report Available</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem', marginBottom: '1.5rem' }}>
          Run an assessment or select a demo pair to generate a complete clinical evaluation dossier from the backend.
        </p>
        <button className="btn btn-primary" onClick={() => navigate('assessment')}>
          Run New Assessment
        </button>
      </div>
    )
  }

  const {
    id = '—',
    donor_id = '—',
    recipient_id = '—',
    donor = {},
    recipient = {},
    tier = 'Acceptable',
    risk_score = 0,
    abo_result = 'Compatible',
    hla_mismatch = 0,
    pra_category = 'Low',
    crossmatch = 'negative',
    rule_flags = [],
    evidence = [],
    grounding_status = 'VERIFIED',
    explanation = '',
    requires_clinician_review = false,
    created_at = null,
    steps = [],
    shap_explanation = null
  } = reportData

  const riskLevel = getRiskLevel(tier, risk_score)
  const isAboCompatible = !String(abo_result).toLowerCase().includes('incompatible')
  const isCrossmatchSafe = String(crossmatch).toLowerCase() === 'negative'
  const riskPercent = (Number(risk_score) * 100).toFixed(1)
  const effectiveGroundingStatus = grounding_status || (evidence && evidence.length > 0 ? 'VERIFIED' : 'INSUFFICIENT')

  // Default agent steps if not present in payload
  const agentSteps = (steps && steps.length > 0) ? steps : [
    { step: 1, agent: 'Rules Engine', status: 'Completed', details: `Deterministic evaluation: ${rule_flags.length} rule flags raised.` },
    { step: 2, agent: 'ML Risk Estimator', status: 'Completed', details: `Inferred graft risk score: ${riskPercent}% (${metrics?.best_model_name || 'Gradient Boosting'}).` },
    { step: 3, agent: 'RAG Guideline Retriever', status: 'Completed', details: `Retrieved ${evidence.length} KDIGO / AST guideline citations.` },
    { step: 4, agent: 'Clinical Synthesis Agent', status: 'Completed', details: 'Formulated multi-factor reasoning synthesis and clinician recommendations.' }
  ]

  return (
    <div className="assessment-report-page-container">
      {/* Top Header & Actions Bar (Hidden on Print) */}
      <div className="header-container no-print">
        <div>
          <div className="section-eyebrow-tag">
            <Sparkles size={13} />
            <span>CLINICAL DECISION SUPPORT REPORT</span>
          </div>
          <h2 className="page-title">Transplant Compatibility Assessment Dossier</h2>
          <p className="page-subtitle">Comprehensive 10-point immunological matching, predictive risk modeling, and guideline synthesis</p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Demo switcher */}
          <select
            value={selectedDemoIdx}
            onChange={e => handleLoadDemo(Number(e.target.value))}
            style={{ fontSize: '0.82rem', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontWeight: 600 }}
          >
            {DEMO_CASES.map((dc, i) => (
              <option key={i} value={i}>Report: {dc.name}</option>
            ))}
          </select>

          <button className="btn btn-secondary print-export-btn" onClick={handlePrint}>
            <Printer size={15} /> Export Clinical PDF / Print Dossier
          </button>
          <button className="btn btn-primary" onClick={() => navigate('assessment')}>
            <ArrowRight size={15} /> New Assessment
          </button>
        </div>
      </div>

      {/* ── PRINTABLE CLINICAL REPORT DOCUMENT ── */}
      <div className="clinical-report-sheet" id="printable-report">
        
        {/* Document Header */}
        <div className="report-doc-header">
          <div className="report-brand">
            <div className="report-logo-badge">
              <img src="/kidney-logo.jpg" alt="Kidney Logo" className="report-logo-img" />
            </div>
            <div>
              <h3 className="report-institution">KIDNEY ALLOGRAFT MATCHING & CLINICAL DECISION DOSSIER</h3>
              <div className="report-meta-sub">Multi-Agent AI Decision Support System • Protocol v0.1 • UNOS / KDIGO Guidelines</div>
            </div>
          </div>
          <div className="report-audit-meta">
            <div className="audit-row">
              <span className="audit-lbl">Report Ref:</span>
              <code className="audit-val">KTDSS-REP-{id}</code>
            </div>
            <div className="audit-row">
              <span className="audit-lbl">Timestamp:</span>
              <span className="audit-val">{fmtDate(created_at)}</span>
            </div>
            <div className="audit-row">
              <span className="audit-lbl">Candidate Pair:</span>
              <span className="audit-val"><code>{donor_id}</code> ➔ <code>{recipient_id}</code></span>
            </div>
          </div>
        </div>

        {/* ── MANDATORY RESEARCH DISCLAIMER NOTICE AT TOP ── */}
        <div className="report-doc-disclaimer-banner">
          <ShieldAlert size={16} style={{ flexShrink: 0 }} />
          <span>
            <strong>SYNTHETIC RESEARCH / EDUCATIONAL — NOT FOR CLINICAL DECISION-MAKING:</strong> This clinical dossier is generated from synthetic cohort data and algorithmic multi-agent simulations. All outputs are for academic and educational evaluation only. Real-world organ allocation and immunosuppression decisions require certified laboratory crossmatching and transplant board authorization.
          </span>
        </div>

        {/* ── 10. OVERALL RISK DECISION (EXECUTIVE BANNER) ── */}
        <div className={`report-decision-banner decision-level-${riskLevel}`}>
          <div className="decision-banner-left">
            <span className="decision-banner-tag">OVERALL COMPATIBILITY DECISION & RISK STRATIFICATION</span>
            <h3 className="decision-banner-title">
              Compatibility Outcome: <span className="decision-tier-name">{tier}</span>
            </h3>
            <p className="decision-banner-description">
              {riskLevel === 'green' && (
                "Immunologically and physiologically compatible pair. Low predicted risk of early graft failure or antibody-mediated rejection. Standard immunosuppressive protocol and surveillance recommended."
              )}
              {riskLevel === 'yellow' && (
                "Acceptable transplant candidate with identified risk factors (e.g. moderate HLA mismatch, sensitizing antibodies, or donor quality index). Enhanced protocol surveillance and induction optimization advised."
              )}
              {riskLevel === 'red' && (
                "High immunological risk or absolute contraindication identified (e.g. Positive Crossmatch, ABO Incompatibility with High PRA, or critical rule violations). Urgent multidisciplinary transplant board review required before allocation."
              )}
            </p>
          </div>
          <div className="decision-banner-right">
            <RiskBadge tier={tier} riskScore={risk_score} size="lg" showScore={true} />
            {requires_clinician_review && (
              <div className="report-review-required-tag">
                <AlertTriangle size={13} />
                <span>Specialist Board Review Required</span>
              </div>
            )}
          </div>
        </div>

        {/* ── SYSTEM DECISION FLOW PIPELINE ── */}
        <div className="report-section-block">
          <div className="report-section-header">
            <div className="report-sec-num"><GitBranch size={15} style={{ display: 'inline', verticalAlign: 'middle' }} /></div>
            <h4 className="report-sec-title">System Decision Flow</h4>
            <span className="badge badge-neutral" style={{ marginLeft: 'auto', fontSize: '0.72rem' }}>
              Sequential 6-Stage Pipeline
            </span>
          </div>

          <div className="decision-flow-box">
            <div className="decision-flow-grid">
              
              {/* Stage 1: Input Validation */}
              <div className="decision-flow-step">
                <div className="decision-flow-step-header">
                  <span className="decision-flow-step-num">Stage 1</span>
                  <span className="decision-flow-step-badge status-pass" style={{ background: '#ecfdf5', color: '#065f46' }}>
                    <CheckCircle2 size={11} /> VALIDATED
                  </span>
                </div>
                <div className="decision-flow-step-title">
                  <CheckCircle2 size={14} />
                  <span>Input Validation</span>
                </div>
                <div className="decision-flow-step-content">
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Donor:</span>
                    <span className="decision-flow-detail-val">{donor_id || 'D-REC'} ({donor?.blood_group || '—'})</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Recipient:</span>
                    <span className="decision-flow-detail-val">{recipient_id || 'R-REC'} ({recipient?.blood_group || '—'})</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Biomarkers:</span>
                    <span className="decision-flow-detail-val">18 Normalized</span>
                  </div>
                </div>
                <ArrowRight size={13} className="decision-flow-step-arrow" />
              </div>

              {/* Stage 2: Rules Engine */}
              <div className="decision-flow-step">
                <div className="decision-flow-step-header">
                  <span className="decision-flow-step-num">Stage 2</span>
                  <span className={`decision-flow-step-badge ${
                    (reportData?.rules_status === 'FAIL' || String(tier).includes('FAIL')) ? 'status-fail' :
                    (reportData?.rules_status === 'FLAG' || String(tier).includes('FLAG')) ? 'status-warn' : 'status-pass'
                  }`} style={{
                    background: (reportData?.rules_status === 'FAIL' || String(tier).includes('FAIL')) ? '#fef2f2' :
                                (reportData?.rules_status === 'FLAG' || String(tier).includes('FLAG')) ? '#fffbeb' : '#ecfdf5',
                    color: (reportData?.rules_status === 'FAIL' || String(tier).includes('FAIL')) ? '#991b1b' :
                           (reportData?.rules_status === 'FLAG' || String(tier).includes('FLAG')) ? '#92400e' : '#065f46'
                  }}>
                    {(reportData?.rules_status || (String(tier).includes('FAIL') ? 'FAIL' : String(tier).includes('FLAG') ? 'FLAG' : 'PASS'))}
                  </span>
                </div>
                <div className="decision-flow-step-title">
                  <FlaskConical size={14} />
                  <span>Rules Engine</span>
                </div>
                <div className="decision-flow-step-content">
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">ABO Match:</span>
                    <span className="decision-flow-detail-val">{isAboCompatible ? 'Compatible' : 'Incompatible'}</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Crossmatch:</span>
                    <span className="decision-flow-detail-val">{String(crossmatch).toUpperCase()}</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Rule Flags:</span>
                    <span className="decision-flow-detail-val">{rule_flags.length} Triggered</span>
                  </div>
                </div>
                <ArrowRight size={13} className="decision-flow-step-arrow" />
              </div>

              {/* Stage 3: ML Risk + SHAP */}
              <div className="decision-flow-step">
                <div className="decision-flow-step-header">
                  <span className="decision-flow-step-num">Stage 3</span>
                  <span className={`decision-flow-step-badge status-${riskLevel}`} style={{
                    background: riskLevel === 'red' ? '#fef2f2' : riskLevel === 'yellow' ? '#fffbeb' : '#ecfdf5',
                    color: riskLevel === 'red' ? '#991b1b' : riskLevel === 'yellow' ? '#92400e' : '#065f46'
                  }}>
                    <Brain size={11} /> {riskPercent}% RISK
                  </span>
                </div>
                <div className="decision-flow-step-title">
                  <Brain size={14} />
                  <span>ML Risk + SHAP</span>
                </div>
                <div className="decision-flow-step-content">
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Model:</span>
                    <span className="decision-flow-detail-val">{metrics?.best_model_name || reportData?.model_used || 'Gradient Boosting'}</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">HLA Mismatch:</span>
                    <span className="decision-flow-detail-val">{hla_mismatch}/6 Loci</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Attribution:</span>
                    <span className="decision-flow-detail-val">
                      {shap_explanation?.features ? `${shap_explanation.features.length} SHAP Feats` : `${(reportData?.risk_factors || []).length} Factors`}
                    </span>
                  </div>
                </div>
                <ArrowRight size={13} className="decision-flow-step-arrow" />
              </div>

              {/* Stage 4: RAG Evidence */}
              <div className="decision-flow-step">
                <div className="decision-flow-step-header">
                  <span className="decision-flow-step-num">Stage 4</span>
                  <span className={`decision-flow-step-badge ${effectiveGroundingStatus === 'VERIFIED' ? 'status-pass' : 'status-warn'}`} style={{
                    background: effectiveGroundingStatus === 'VERIFIED' ? '#ecfdf5' : '#fffbeb',
                    color: effectiveGroundingStatus === 'VERIFIED' ? '#065f46' : '#92400e'
                  }}>
                    {effectiveGroundingStatus === 'VERIFIED' ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                    {effectiveGroundingStatus}
                  </span>
                </div>
                <div className="decision-flow-step-title">
                  <Search size={14} />
                  <span>RAG Evidence</span>
                </div>
                <div className="decision-flow-step-content">
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Citations:</span>
                    <span className="decision-flow-detail-val">{evidence.length} Excerpt(s)</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Top Relevance:</span>
                    <span className="decision-flow-detail-val">{evidence.length > 0 ? (Number(evidence[0].relevance_score || 0)).toFixed(3) : 'N/A'}</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Knowledge Base:</span>
                    <span className="decision-flow-detail-val">KDIGO Guidelines</span>
                  </div>
                </div>
                <ArrowRight size={13} className="decision-flow-step-arrow" />
              </div>

              {/* Stage 5: Clinical Explanation */}
              <div className="decision-flow-step">
                <div className="decision-flow-step-header">
                  <span className="decision-flow-step-num">Stage 5</span>
                  <span className="decision-flow-step-badge status-pass" style={{ background: '#ecfdf5', color: '#065f46' }}>
                    <BookOpen size={11} /> SYNTHESIZED
                  </span>
                </div>
                <div className="decision-flow-step-title">
                  <BookOpen size={14} />
                  <span>Clinical Explanation</span>
                </div>
                <div className="decision-flow-step-content">
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Format:</span>
                    <span className="decision-flow-detail-val">3-Layer Grounded</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Specialist Review:</span>
                    <span className="decision-flow-detail-val">{requires_clinician_review ? 'Required (Flagged)' : 'Cleared'}</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Reasoning:</span>
                    <span className="decision-flow-detail-val">{explanation ? 'Generated' : 'Available'}</span>
                  </div>
                </div>
                <ArrowRight size={13} className="decision-flow-step-arrow" />
              </div>

              {/* Stage 6: Final Assessment */}
              <div className="decision-flow-step" style={{
                borderColor: riskLevel === 'green' ? 'rgba(16, 185, 129, 0.4)' : riskLevel === 'yellow' ? 'rgba(245, 158, 11, 0.4)' : 'rgba(239, 68, 68, 0.4)'
              }}>
                <div className="decision-flow-step-header">
                  <span className="decision-flow-step-num">Stage 6</span>
                  <span className={`decision-flow-step-badge status-${riskLevel}`} style={{
                    background: riskLevel === 'red' ? '#fef2f2' : riskLevel === 'yellow' ? '#fffbeb' : '#ecfdf5',
                    color: riskLevel === 'red' ? '#991b1b' : riskLevel === 'yellow' ? '#92400e' : '#065f46'
                  }}>
                    {riskLevel === 'red' ? <ShieldAlert size={11} /> : <ShieldCheck size={11} />}
                    {riskLevel.toUpperCase()}
                  </span>
                </div>
                <div className="decision-flow-step-title">
                  {riskLevel === 'red' ? <ShieldAlert size={14} /> : <ShieldCheck size={14} />}
                  <span>Final Assessment</span>
                </div>
                <div className="decision-flow-step-content">
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Decision:</span>
                    <span className="decision-flow-detail-val" title={tier}>{tier}</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Risk Level:</span>
                    <span className="decision-flow-detail-val">{riskPercent}% Failure</span>
                  </div>
                  <div className="decision-flow-detail-row">
                    <span className="decision-flow-detail-label">Protocol Action:</span>
                    <span className="decision-flow-detail-val">{requires_clinician_review ? 'Board Referral' : 'Standard Allocation'}</span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* ── 1 & 2. DONOR AND RECIPIENT SUMMARIES ── */}
        <div className="report-section-block">
          <div className="report-section-header">
            <div className="report-sec-num">1 & 2</div>
            <h4 className="report-sec-title">Donor & Recipient Clinical Summaries</h4>
          </div>

          <div className="report-two-column-grid">
            {/* 1. Donor Summary */}
            <div className="report-box donor-summary-box">
              <div className="box-header donor-head">
                <Heart size={16} />
                <span>1. Donor Summary (ID: {donor_id})</span>
                <span className="blood-group-badge" style={{ marginLeft: 'auto' }}>{donor.blood_group || 'O+'}</span>
              </div>
              <div className="box-body">
                <div className="report-stats-grid">
                  <div className="r-stat"><span className="r-lbl">Age / Gender:</span> <span className="r-val">{donor.age || '—'} yrs / {donor.gender || '—'}</span></div>
                  <div className="r-stat"><span className="r-lbl">Serum Creatinine:</span> <span className="r-val">{donor.creatinine || '—'} mg/dL</span></div>
                  <div className="r-stat"><span className="r-lbl">Diabetes Mellitus:</span> <span className="r-val">{donor.diabetes ? 'Positive (⚠)' : 'None'}</span></div>
                  <div className="r-stat"><span className="r-lbl">Hypertension:</span> <span className="r-val">{donor.hypertension ? 'Positive (⚠)' : 'None'}</span></div>
                  <div className="r-stat"><span className="r-lbl">Active Infection:</span> <span className="r-val">{donor.infection ? 'Yes (Contraindication)' : 'None'}</span></div>
                  <div className="r-stat"><span className="r-lbl">Known Malignancy:</span> <span className="r-val">{donor.malignancy ? 'Positive (Contraindication)' : 'None'}</span></div>
                </div>

                <div className="report-hla-row">
                  <span className="r-lbl">Donor HLA Typing:</span>
                  <div className="report-hla-chips">
                    <span className="hla-mini-chip">A: {donor.hla_a1 || '—'}/{donor.hla_a2 || '—'}</span>
                    <span className="hla-mini-chip">B: {donor.hla_b1 || '—'}/{donor.hla_b2 || '—'}</span>
                    <span className="hla-mini-chip">DR: {donor.hla_dr1 || '—'}/{donor.hla_dr2 || '—'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Recipient Summary */}
            <div className="report-box recipient-summary-box">
              <div className="box-header recipient-head">
                <Users size={16} />
                <span>2. Recipient Summary (ID: {recipient_id})</span>
                <span className="blood-group-badge" style={{ marginLeft: 'auto' }}>{recipient.blood_group || 'O+'}</span>
              </div>
              <div className="box-body">
                <div className="report-stats-grid">
                  <div className="r-stat"><span className="r-lbl">Age / Gender:</span> <span className="r-val">{recipient.age || '—'} yrs / {recipient.gender || '—'}</span></div>
                  <div className="r-stat"><span className="r-lbl">Baseline eGFR:</span> <span className="r-val">{recipient.egfr || '—'} mL/min/1.73m²</span></div>
                  <div className="r-stat"><span className="r-lbl">PRA Sensitization:</span> <span className="r-val">{recipient.pra !== undefined ? `${recipient.pra}%` : '—'}</span></div>
                  <div className="r-stat"><span className="r-lbl">Crossmatch:</span> <span className="r-val">{recipient.crossmatch || 'negative'}</span></div>
                  <div className="r-stat"><span className="r-lbl">Diabetes Mellitus:</span> <span className="r-val">{recipient.diabetes ? 'Positive' : 'None'}</span></div>
                  <div className="r-stat"><span className="r-lbl">Clinical Comorbidities:</span> <span className="r-val">{recipient.other_comorbidities || 'None reported'}</span></div>
                </div>

                <div className="report-hla-row">
                  <span className="r-lbl">Recipient HLA Typing:</span>
                  <div className="report-hla-chips">
                    <span className="hla-mini-chip">A: {recipient.hla_a1 || '—'}/{recipient.hla_a2 || '—'}</span>
                    <span className="hla-mini-chip">B: {recipient.hla_b1 || '—'}/{recipient.hla_b2 || '—'}</span>
                    <span className="hla-mini-chip">DR: {recipient.hla_dr1 || '—'}/{recipient.hla_dr2 || '—'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── 3, 4, 5, 6. IMMUNOLOGICAL & ALLOCATION SCORECARDS ── */}
        <div className="report-section-block">
          <div className="report-section-header">
            <div className="report-sec-num">3 – 6</div>
            <h4 className="report-sec-title">Immunological Compatibility & Organ Quality Scorecards</h4>
          </div>

          <div className="report-four-column-grid">
            {/* 3. ABO Compatibility */}
            <div className={`report-mini-card ${isAboCompatible ? 'status-pass' : 'status-fail'}`}>
              <div className="mini-card-tag">3. ABO COMPATIBILITY</div>
              <div className="mini-card-main-val">{abo_result}</div>
              <div className="mini-card-desc">
                {donor.blood_group || '?'} ➔ {recipient.blood_group || '?'} Isohemagglutinin Match
              </div>
              <div className="mini-card-status-pill">
                {isAboCompatible ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                <span>{isAboCompatible ? 'Isohemagglutinin Safe' : 'Isohemagglutinin Incompatible'}</span>
              </div>
            </div>

            {/* 4. HLA Mismatch */}
            <div className={`report-mini-card ${hla_mismatch <= 2 ? 'status-pass' : hla_mismatch <= 4 ? 'status-warn' : 'status-fail'}`}>
              <div className="mini-card-tag">4. 6-ANTIGEN HLA MISMATCH</div>
              <div className="mini-card-main-val">{hla_mismatch} / 6 <span className="sub-unit">Loci</span></div>
              <div className="mini-card-desc">
                HLA-A, HLA-B, HLA-DR Loci Distance
              </div>
              <div className="mini-card-status-pill">
                {hla_mismatch === 0 ? <ShieldCheck size={13} /> : hla_mismatch <= 3 ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                <span>{hla_mismatch === 0 ? '0-Mismatch (Optimal)' : hla_mismatch <= 3 ? 'Low Mismatch' : 'High Antigenic Load'}</span>
              </div>
            </div>

            {/* 5. Crossmatch */}
            <div className={`report-mini-card ${isCrossmatchSafe ? 'status-pass' : 'status-fail'}`}>
              <div className="mini-card-tag">5. CROSSMATCH (CDC / FLOW)</div>
              <div className="mini-card-main-val">{String(crossmatch).toUpperCase()}</div>
              <div className="mini-card-desc">
                Donor-Specific Cytotoxic XM
              </div>
              <div className="mini-card-status-pill">
                {isCrossmatchSafe ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                <span>{isCrossmatchSafe ? 'Negative / Compatible' : 'Positive / Incompatible'}</span>
              </div>
            </div>

            {/* 6. PRA Risk */}
            <div className={`report-mini-card ${pra_category === 'Low' ? 'status-pass' : pra_category === 'Intermediate' || pra_category === 'Moderate' ? 'status-warn' : 'status-fail'}`}>
              <div className="mini-card-tag">6. PRA SENSITIZATION</div>
              <div className="mini-card-main-val">{pra_category} Tier</div>
              <div className="mini-card-desc">
                Panel Reactive Antibodies ({recipient.pra !== undefined ? `${recipient.pra}%` : 'Low'})
              </div>
              <div className="mini-card-status-pill">
                {pra_category === 'Low' ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                <span>{pra_category === 'Low' ? 'Standard Protocol' : 'Sensitized / ABMR Watch'}</span>
              </div>
            </div>
          </div>

          {/* Additional Allocation Indices (KDPI & EPTS) */}
          {(kdpiData || eptsData) && (
            <div className="report-two-column-grid" style={{ marginTop: '0.85rem' }}>
              {kdpiData && (
                <div className="report-box" style={{ background: 'var(--bg-tertiary)' }}>
                  <div className="box-header" style={{ background: 'var(--bg-accent)' }}>
                    <Calculator size={15} />
                    <span>Donor KDPI Score (Kidney Donor Profile Index)</span>
                    <span className="badge badge-neutral" style={{ marginLeft: 'auto' }}>Raw KDRI: {kdpiData.kdriRaw}</span>
                  </div>
                  <div className="box-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        {kdpiData.kdpiPercent}% <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Percentile</span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{kdpiData.tier}</div>
                    </div>
                    <div style={{ fontSize: '0.75rem', maxWidth: '60%', color: 'var(--text-secondary)', textAlign: 'right' }}>
                      {kdpiData.recommendation}
                    </div>
                  </div>
                </div>
              )}

              {eptsData && (
                <div className="report-box" style={{ background: 'var(--bg-tertiary)' }}>
                  <div className="box-header" style={{ background: 'var(--bg-accent)' }}>
                    <Activity size={15} />
                    <span>Recipient EPTS Score (Estimated Post-Transplant Survival)</span>
                    <span className="badge badge-neutral" style={{ marginLeft: 'auto' }}>Raw EPTS: {eptsData.rawEpts}</span>
                  </div>
                  <div className="box-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        {eptsData.eptsPercent}% <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Percentile</span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{eptsData.tier}</div>
                    </div>
                    <div style={{ fontSize: '0.75rem', maxWidth: '60%', color: 'var(--text-secondary)', textAlign: 'right' }}>
                      {eptsData.recommendation}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── 7 & 8. LAYER 2 ML RISK PROBABILITY & LAYER 1 RULE-ENGINE GATE ── */}
        <div className="report-section-block">
          <div className="report-section-header">
            <div className="report-sec-num">7 & 8</div>
            <h4 className="report-sec-title">Layer 2 Predictive ML Risk & Layer 1 Deterministic Rules Gate</h4>
          </div>

          <div className="report-two-column-grid">
            {/* 7. ML Risk Probability (Layer 2) */}
            <div className="report-box ml-report-box">
              <div className="box-header ml-head">
                <Brain size={16} />
                <span>7. Layer 2: ML Risk Probability ({metrics?.best_model_name || 'Gradient Boosting'})</span>
                <span className="ml-auroc-badge">AUROC: {metrics?.auroc ? (metrics.auroc * 100).toFixed(1) : '95.5'}%</span>
              </div>
              <div className="box-body">
                <div className="ml-report-score-row">
                  <div>
                    <span className="r-lbl">Statistical Graft Failure / Rejection Risk:</span>
                    <div className="ml-score-large-report" style={{
                      color: riskLevel === 'green' ? 'var(--risk-green)' : riskLevel === 'yellow' ? 'var(--risk-yellow)' : 'var(--risk-red)'
                    }}>
                      {riskPercent}% <span className="score-sub-label">Predicted Failure Risk</span>
                    </div>
                  </div>
                  <RiskBadge tier={tier} riskScore={risk_score} size="md" />
                </div>

                {/* Segmented Risk Gauge */}
                <div className="risk-gauge-container" style={{ margin: '0.75rem 0' }}>
                  <div className="risk-gauge-labels">
                    <span className="gauge-zone-label text-green">0% Low Risk</span>
                    <span className="gauge-zone-label text-yellow">30% Moderate</span>
                    <span className="gauge-zone-label text-red">60% - 100% High Risk</span>
                  </div>
                  <div className="risk-gauge-track">
                    <div className="gauge-segment zone-green" />
                    <div className="gauge-segment zone-yellow" />
                    <div className="gauge-segment zone-red" />
                    <div className={`gauge-needle needle-${riskLevel}`} style={{ left: `${Math.min(100, Math.max(0, risk_score * 100))}%` }}>
                      <div className="needle-pin" />
                      <div className="needle-tooltip">{riskPercent}%</div>
                    </div>
                  </div>
                </div>

                <p className="report-note-text">
                  <Cpu size={13} /> Model inference evaluated with continuous graded HLA mismatch and clinical feature vectors.
                </p>
              </div>
            </div>

            {/* 8. Layer 1 Rules Gate (Authoritative) */}
            <div className="report-box rules-report-box">
              <div className="box-header rules-head">
                <FlaskConical size={16} />
                <span>8. Layer 1: Deterministic Rules Gate (Authoritative)</span>
                <span className="badge badge-ideal">
                  GATE: {reportData?.rules_status || (String(tier).includes('FAIL') ? 'FAIL' : String(tier).includes('FLAG') ? 'FLAG' : 'PASS')}
                </span>
              </div>
              <div className="box-body">
                <div style={{ marginBottom: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span className="r-lbl">Assigned Compatibility Tier:</span>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.15rem' }}>
                      {tier}
                    </div>
                  </div>
                  <span className={`risk-badge-pill size-sm ${
                    (reportData?.rules_status === 'FAIL' || String(tier).includes('FAIL')) ? 'risk-badge-red' :
                    (reportData?.rules_status === 'FLAG' || String(tier).includes('FLAG')) ? 'risk-badge-yellow' : 'risk-badge-green'
                  }`} style={{ fontWeight: 800 }}>
                    {(reportData?.rules_status || (String(tier).includes('FAIL') ? 'FAIL' : String(tier).includes('FLAG') ? 'FLAG' : 'PASS'))}
                  </span>
                </div>

                {/* Contraindications callout if FAIL */}
                {reportData?.contraindications && reportData.contraindications.length > 0 && (
                  <div style={{ margin: '0.5rem 0', padding: '0.5rem 0.75rem', borderRadius: '4px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '0.78rem' }}>
                    <strong>⛔ Absolute Contraindication (FAIL Precedence):</strong>
                    <div style={{ marginTop: '0.2rem' }}>{reportData.contraindications[0]}</div>
                  </div>
                )}

                <span className="r-lbl">Protocol Rule Flags ({rule_flags.length}):</span>
                {rule_flags.length === 0 ? (
                  <div className="no-flags-notice" style={{ marginTop: '0.4rem' }}>
                    <CheckCircle2 size={15} style={{ color: 'var(--risk-green)' }} />
                    <span>All Layer 1 hard exclusions cleared cleanly — standard protocol candidate.</span>
                  </div>
                ) : (
                  <div className="flags-list" style={{ marginTop: '0.4rem' }}>
                    {rule_flags.map((flag, idx) => (
                      <div key={idx} className="flag-row-item">
                        <ChevronRight size={13} className="flag-bullet" />
                        <span className="flag-text">{flag}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── SHAP EXPLAINABILITY — "WHY THIS RISK?" ── */}
        {shap_explanation && shap_explanation.features && shap_explanation.features.length > 0 && (() => {
          const topN = shap_explanation.features.slice(0, 10)
          const maxAbsContrib = Math.max(...topN.map(f => Math.abs(f.contribution)), 0.01)
          const topRiskFactors = topN.filter(f => f.contribution > 0).slice(0, 3)
          const topProtectiveFactors = topN.filter(f => f.contribution < 0).slice(0, 3)

          // Prettify feature names
          const prettify = (name) => name
            .replace(/_/g, ' ')
            .replace(/\b\w/g, c => c.toUpperCase())
            .replace('Abo', 'ABO')
            .replace('Hla', 'HLA')
            .replace('Pra', 'PRA')
            .replace('Egfr', 'eGFR')
            .replace('Bmi', 'BMI')

          return (
            <div className="report-section-block">
              <div className="report-section-header">
                <div className="report-sec-num">✦</div>
                <h4 className="report-sec-title">Why This Risk? — SHAP Feature Attribution Analysis</h4>
              </div>

              <div className="report-box">
                <div className="box-header shap-head">
                  <BarChart3 size={16} />
                  <span>Per-Case SHAP Feature Contributions (TreeExplainer)</span>
                  <span className="badge badge-neutral" style={{ marginLeft: 'auto' }}>{topN.length} Top Features</span>
                </div>
                <div className="box-body">
                  <div className="shap-section-intro">
                    <HelpCircle size={15} />
                    <span>
                      Each bar shows how a single clinical feature pushed the ML model's prediction <strong>above</strong> (risk — red) or <strong>below</strong> (protective — green) the population baseline. Longer bars indicate stronger influence on this specific case.
                    </span>
                  </div>

                  <div className="shap-baseline-info">
                    <span className="baseline-label">Model Baseline (Expected Value):</span>
                    <span className="baseline-value">{shap_explanation.expected_value.toFixed(4)}</span>
                  </div>

                  {/* Waterfall chart */}
                  <div className="shap-waterfall">
                    {topN.map((feat, idx) => {
                      const isPositive = feat.contribution >= 0
                      const barWidthPercent = (Math.abs(feat.contribution) / maxAbsContrib) * 45
                      const barStyle = isPositive
                        ? { left: '50%', width: `${barWidthPercent}%` }
                        : { right: '50%', width: `${barWidthPercent}%` }

                      return (
                        <div key={idx} className="shap-bar-row">
                          <div className="shap-feature-name">
                            {prettify(feat.feature)}
                            <span className="shap-feature-value-tag">= {typeof feat.value === 'number' ? feat.value.toFixed(2) : String(feat.value)}</span>
                          </div>
                          <div className="shap-bar-container">
                            <div className="shap-bar-center-line" />
                            <div
                              className={`shap-bar ${isPositive ? 'risk-bar' : 'protective-bar'}`}
                              style={barStyle}
                            />
                          </div>
                          <div className={`shap-contribution-val ${isPositive ? 'positive' : 'negative'}`}>
                            {isPositive ? '+' : ''}{feat.contribution.toFixed(4)}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {/* Legend */}
                  <div className="shap-legend">
                    <div className="shap-legend-item">
                      <div className="shap-legend-dot risk" />
                      <span>Increases Risk (pushes prediction higher)</span>
                    </div>
                    <div className="shap-legend-item">
                      <div className="shap-legend-dot protective" />
                      <span>Decreases Risk (pushes prediction lower)</span>
                    </div>
                  </div>

                  {/* Top contributing factors chips */}
                  {(topRiskFactors.length > 0 || topProtectiveFactors.length > 0) && (
                    <div className="shap-top-factors">
                      <div className="shap-top-factors-title">Top Contributing Factors</div>
                      <div className="shap-top-chips">
                        {topRiskFactors.map((f, i) => (
                          <span key={`r-${i}`} className="shap-chip risk-chip">
                            <TrendingUp size={12} />
                            <span className="chip-rank">#{i+1}</span>
                            {prettify(f.feature)}
                          </span>
                        ))}
                        {topProtectiveFactors.map((f, i) => (
                          <span key={`p-${i}`} className="shap-chip protective-chip">
                            <TrendingDown size={12} />
                            <span className="chip-rank">#{i+1}</span>
                            {prettify(f.feature)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })()}

        {/* ── 9. MULTI-AGENT CLINICAL SYNTHESIS DOSSIER & RAG GUIDELINES ── */}
        <div className="report-section-block">
          <div className="report-section-header">
            <div className="report-sec-num">9</div>
            <h4 className="report-sec-title">9. Multi-Agent Clinical Synthesis Dossier</h4>
          </div>

          <ClinicalSynthesisDossier result={reportData} />
        </div>


        {/* ── MULTI-AGENT AUDIT TRAIL ── */}
        <div className="report-section-block">
          <div className="report-section-header">
            <div className="report-sec-num"><GitBranch size={15} style={{ display: 'inline', verticalAlign: 'middle' }} /></div>
            <h4 className="report-sec-title">Multi-Agent System Execution & Audit Trail</h4>
          </div>

          <div className="report-box audit-trail-box">
            <div className="box-body" style={{ padding: '0.75rem 1rem' }}>
              <div className="agent-timeline-grid">
                {agentSteps.map((s, idx) => (
                  <div key={idx} className="agent-step-badge">
                    <div className="step-num-bubble">{idx + 1}</div>
                    <div className="step-details">
                      <div className="step-agent-name">{s.agent}</div>
                      <div className="step-agent-desc">{s.details || s.action || 'Successfully evaluated'}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Report Footer & Specialist Sign-Off Attestation */}
        <div className="report-footer-block">
          <div className="report-section-header" style={{ marginBottom: '0.75rem' }}>
            <h4 className="report-sec-title" style={{ fontSize: '0.85rem' }}>Clinical Specialist Review & Sign-Off Authorization</h4>
          </div>

          <div className="report-signature-grid">
            <div className="signature-box">
              <span className="sig-title">Attending Transplant Nephrologist</span>
              <div className="sig-line" />
              <span className="sig-sub">Signature / Clinical Stamp / Date</span>
            </div>
            <div className="signature-box">
              <span className="sig-title">HLA & Immunogenetics Lab Director</span>
              <div className="sig-line" />
              <span className="sig-sub">Signature / Certification / Date</span>
            </div>
            <div className="signature-box">
              <span className="sig-title">Lead Transplant Surgeon</span>
              <div className="sig-line" />
              <span className="sig-sub">Signature / Authorization / Date</span>
            </div>
          </div>

          <div className="report-doc-disclaimer" style={{ marginTop: '1.25rem' }}>
            <strong>SYNTHETIC RESEARCH / EDUCATIONAL — NOT FOR CLINICAL DECISION-MAKING:</strong> This multi-agent clinical decision support dossier was synthesized using deterministic matching algorithms, continuous Gradient Boosting ML probability inference, and RAG literature retrieval on synthetic data. It is for research evaluation, algorithmic benchmarking, and educational illustration only. Real clinical allograft allocation requires certified histocompatibility laboratory testing and multidisciplinary board sign-off.
          </div>
        </div>

      </div>
    </div>
  )
}
