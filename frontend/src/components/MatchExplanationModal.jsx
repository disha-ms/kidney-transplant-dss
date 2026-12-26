import React, { useState, useEffect } from 'react'
import {
  X, Sparkles, Heart, CheckCircle2, AlertTriangle, AlertCircle,
  HelpCircle, ShieldAlert, ShieldCheck, Activity, Brain, BookOpen,
  ArrowRight, Calculator, Dna, TrendingUp, ChevronRight, FlaskConical,
  Info, ExternalLink, Loader2
} from 'lucide-react'
import { api } from '../api'

export default function MatchExplanationModal({
  isOpen,
  onClose,
  donor,
  recipient,
  matchData,
  navigate,
  setLastResult
}) {
  const [assessmentData, setAssessmentData] = useState(null)
  const [loadingAssessment, setLoadingAssessment] = useState(false)
  const [assessmentError, setAssessmentError] = useState(null)

  // Listen for Escape key to close modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  // Fetch or enrich with backend assessment when opened
  useEffect(() => {
    if (!isOpen || !donor || !recipient) {
      setAssessmentData(null)
      return
    }

    let isMounted = true
    setLoadingAssessment(true)
    setAssessmentError(null)

    const fetchAssessment = async () => {
      try {
        const payload = {
          donor: {
            ...donor,
            age: Number(donor.age || 40),
            creatinine: Number(donor.creatinine || 1.0)
          },
          recipient: {
            ...recipient,
            age: Number(recipient.age || 50),
            pra: Number(recipient.pra || 0),
            egfr: Number(recipient.egfr || 15)
          }
        }
        const res = await api.assess(payload)
        if (isMounted) {
          setAssessmentData(res)
        }
      } catch (err) {
        if (isMounted) {
          console.warn("Could not load backend assessment details for match explanation:", err)
          setAssessmentError(err.message || 'Unable to fetch real-time backend agent assessment')
        }
      } finally {
        if (isMounted) {
          setLoadingAssessment(false)
        }
      }
    }

    fetchAssessment()

    return () => {
      isMounted = false
    }
  }, [isOpen, donor?.id, recipient?.id])

  if (!isOpen || !donor || !recipient || !matchData) return null

  const {
    matchScore = 0,
    tier = 'ACCEPTABLE MATCH',
    tierLabel = 'Standard Compatibility',
    tierLevel = 'yellow',
    aboCompatible = false,
    hlaMismatch = 0,
    hlaMatchedLoci = [],
    praValue = 0,
    eptsData = { eptsPercent: 50 },
    donorKdpiData = { kdpiPercent: 50, tier: 'Standard' },
    scoreBreakdown = {},
    isCrossmatchNeg = true,
    ageDifference = 0
  } = matchData

  // Deterministic Rules Gate Status
  const isHardIncompatible = !aboCompatible || !isCrossmatchNeg || (assessmentData && assessmentData.rules_status === 'FAIL')
  const hasAdvisoryFlags = hlaMismatch >= 3 || praValue >= 20 || (assessmentData && assessmentData.rules_status === 'FLAG')
  const rulesStatus = isHardIncompatible ? 'FAIL' : hasAdvisoryFlags ? 'FLAG' : 'PASS'

  // Structured Factor Breakdown List
  const breakdownFactors = [
    {
      name: 'Baseline Allocation Priority',
      value: 'Active Waiting List Candidate',
      points: scoreBreakdown.base || 50,
      sign: '+',
      status: 'neutral',
      description: 'Standard baseline allocation score for medically verified waitlist candidates.'
    },
    {
      name: 'ABO Isohemagglutinin Compatibility',
      value: aboCompatible ? `Compatible (${donor.blood_group} ➔ ${recipient.blood_group})` : `Incompatible (${donor.blood_group} ➔ ${recipient.blood_group})`,
      points: scoreBreakdown.abo ?? (aboCompatible ? 30 : -45),
      sign: (scoreBreakdown.abo ?? (aboCompatible ? 30 : -45)) >= 0 ? '+' : '',
      status: aboCompatible ? 'positive' : 'negative',
      description: aboCompatible
        ? 'Identical or compatible carbohydrate antigens; eliminates hyperacute endothelial rejection.'
        : 'Absolute immunological barrier under standard allocation protocol (requires desensitization or paired exchange).'
    },
    {
      name: 'HLA 6-Antigen Histocompatibility',
      value: `${hlaMismatch}/6 Mismatch (${6 - hlaMismatch}/6 Matched)`,
      points: scoreBreakdown.hla ?? (hlaMismatch === 0 ? 25 : hlaMismatch <= 2 ? 15 : hlaMismatch >= 5 ? -15 : 0),
      sign: (scoreBreakdown.hla ?? 0) >= 0 ? '+' : '',
      status: hlaMismatch <= 2 ? 'positive' : hlaMismatch >= 5 ? 'negative' : 'neutral',
      description: hlaMismatch === 0
        ? '0-Mismatch (optimal histocompatibility balance across A, B, and DR loci).'
        : hlaMismatch <= 2
        ? 'Low antigenic disparity associated with reduced acute cellular/humoral rejection.'
        : hlaMismatch >= 5
        ? 'High antigenic disparity handled as graded risk; requires elevated immunosuppressive surveillance.'
        : 'Moderate antigenic mismatch managed via standard maintenance protocol.'
    },
    {
      name: 'PRA Sensitization Barrier',
      value: `${praValue}% Panel Reactive Antibodies`,
      points: scoreBreakdown.pra ?? (praValue < 20 ? 15 : praValue >= 80 ? -30 : -5),
      sign: (scoreBreakdown.pra ?? 0) >= 0 ? '+' : '',
      status: praValue < 20 ? 'positive' : praValue >= 80 ? 'negative' : 'neutral',
      description: praValue < 20
        ? 'Low pre-sensitization; minimal circulating anti-HLA antibodies.'
        : praValue >= 80
        ? 'Broadly sensitized recipient with high hazard of donor-specific antibody (DSA) rebound.'
        : 'Moderate sensitization level with potential antibody reactivity.'
    },
    {
      name: 'KDPI vs EPTS Longevity Harmony',
      value: `Donor KDPI ${donorKdpiData.kdpiPercent}% vs Recipient EPTS ${eptsData.eptsPercent}% (Δ ${Math.abs(donorKdpiData.kdpiPercent - eptsData.eptsPercent).toFixed(0)}%)`,
      points: scoreBreakdown.longevity ?? 0,
      sign: (scoreBreakdown.longevity ?? 0) >= 0 ? '+' : '',
      status: (scoreBreakdown.longevity || 0) > 0 ? 'positive' : (scoreBreakdown.longevity || 0) < 0 ? 'negative' : 'neutral',
      description: donorKdpiData.kdpiPercent <= 20 && eptsData.eptsPercent <= 20
        ? 'UNOS Top 20% Longevity Priority: High-functioning graft allocated to candidate with highest expected longevity.'
        : Math.abs(donorKdpiData.kdpiPercent - eptsData.eptsPercent) <= 20
        ? 'Favorable longevity balance between expected graft durability and candidate survival.'
        : Math.abs(donorKdpiData.kdpiPercent - eptsData.eptsPercent) > 50
        ? 'Significant longevity mismatch between graft survival potential and recipient life expectancy.'
        : 'Acceptable longevity alignment according to standard allocation standards.'
    },
    {
      name: 'Crossmatch Screening Status',
      value: isCrossmatchNeg ? 'Negative Crossmatch' : 'Positive Crossmatch (Contraindicated)',
      points: scoreBreakdown.crossmatch ?? (isCrossmatchNeg ? 10 : -50),
      sign: (scoreBreakdown.crossmatch ?? (isCrossmatchNeg ? 10 : -50)) >= 0 ? '+' : '',
      status: isCrossmatchNeg ? 'positive' : 'negative',
      description: isCrossmatchNeg
        ? 'No pre-existing cytotoxic anti-donor lymphocyte antibodies detected.'
        : 'Absolute contraindication due to high risk of hyperacute humoral rejection.'
    },
    {
      name: 'Donor-Recipient Age Harmony',
      value: `Age Gap: ${ageDifference} years (D:${donor.age}y / R:${recipient.age}y)`,
      points: scoreBreakdown.ageHarmony ?? (ageDifference <= 15 ? 5 : 0),
      sign: (scoreBreakdown.ageHarmony ?? (ageDifference <= 15 ? 5 : 0)) > 0 ? '+' : '',
      status: ageDifference <= 15 ? 'positive' : 'neutral',
      description: ageDifference <= 15
        ? 'Close physiological age proximity facilitates metabolic and nephron mass harmony.'
        : 'Standard age difference without physiological bonus.'
    }
  ]

  // Positive Factors List
  const positiveFactors = []
  if (aboCompatible) {
    positiveFactors.push({
      title: 'ABO Isohemagglutinin Compatible',
      detail: `Donor blood type ${donor.blood_group} is compatible with recipient blood type ${recipient.blood_group}.`
    })
  }
  if (hlaMismatch <= 2) {
    positiveFactors.push({
      title: hlaMismatch === 0 ? '0-Mismatch HLA Match (Best)' : `Favorable HLA Match (${hlaMismatch}/6 Mismatch)`,
      detail: hlaMatchedLoci.length > 0 ? `Exact matches at loci: ${hlaMatchedLoci.join(', ')}.` : 'Low antigenic mismatch preserves long-term graft survival.'
    })
  }
  if (praValue < 20) {
    positiveFactors.push({
      title: `Low Sensitization Profile (${praValue}% PRA)`,
      detail: 'Minimal preformed panel reactive anti-HLA antibodies reduce acute rejection likelihood.'
    })
  }
  if (donorKdpiData.kdpiPercent <= 20 && eptsData.eptsPercent <= 20) {
    positiveFactors.push({
      title: 'UNOS Top 20% Longevity Allocation',
      detail: 'Optimal pairing of top-tier low KDPI graft with top-tier low EPTS candidate.'
    })
  } else if (Math.abs(donorKdpiData.kdpiPercent - eptsData.eptsPercent) <= 20) {
    positiveFactors.push({
      title: 'Balanced Longevity Expectancy',
      detail: `Graft KDPI (${donorKdpiData.kdpiPercent}%) and candidate EPTS (${eptsData.eptsPercent}%) are well matched.`
    })
  }
  if (isCrossmatchNeg) {
    positiveFactors.push({
      title: 'Negative Crossmatch Verified',
      detail: 'Absence of cytotoxic donor-specific antibodies confirmed.'
    })
  }
  if (assessmentData && assessmentData.risk_score < 0.25) {
    positiveFactors.push({
      title: `Favorable ML Risk Tier (${(assessmentData.risk_score * 100).toFixed(1)}%)`,
      detail: 'Gradient Boosting ML risk classifier places this pair in the low complication probability tier.'
    })
  }

  // Review / Risk Factors List
  const reviewFactors = []
  if (!aboCompatible) {
    reviewFactors.push({
      title: 'ABO Incompatibility Barrier',
      detail: `Donor (${donor.blood_group}) to Recipient (${recipient.blood_group}) requires specialized desensitization protocol or kidney exchange.`,
      severity: 'high'
    })
  }
  if (!isCrossmatchNeg) {
    reviewFactors.push({
      title: 'Positive Physical Crossmatch',
      detail: 'Absolute contraindication under standard protocol due to immediate hyperacute rejection risk.',
      severity: 'high'
    })
  }
  if (praValue >= 80) {
    reviewFactors.push({
      title: `High Sensitization Hazard (PRA ${praValue}%)`,
      detail: 'Sensitized candidate with elevated risk of preformed and de novo donor-specific antibodies.',
      severity: 'high'
    })
  } else if (praValue >= 20) {
    reviewFactors.push({
      title: `Moderate Sensitization (PRA ${praValue}%)`,
      detail: 'Requires proactive post-transplant antibody monitoring and DSA surveillance.',
      severity: 'medium'
    })
  }
  if (hlaMismatch >= 5) {
    reviewFactors.push({
      title: `High HLA Mismatch (${hlaMismatch}/6 loci)`,
      detail: 'Substantial histocompatibility disparity; requires standard/enhanced maintenance immunosuppression.',
      severity: 'medium'
    })
  }
  if (Math.abs(donorKdpiData.kdpiPercent - eptsData.eptsPercent) > 50) {
    reviewFactors.push({
      title: 'KDPI vs EPTS Longevity Disparity',
      detail: `Disparity between organ durability (${donorKdpiData.kdpiPercent}%) and recipient longevity (${eptsData.eptsPercent}%).`,
      severity: 'medium'
    })
  }
  if (Number(donor.creatinine) > 1.5) {
    reviewFactors.push({
      title: `Elevated Donor Creatinine (${donor.creatinine} mg/dL)`,
      detail: 'Increased risk of Delayed Graft Function (DGF) and post-operative acute tubular necrosis.',
      severity: 'medium'
    })
  }

  // Add rule flags from assessment if present
  if (assessmentData?.rule_flags) {
    assessmentData.rule_flags.forEach(flag => {
      if (!reviewFactors.some(rf => rf.detail.includes(flag) || flag.includes(rf.title))) {
        reviewFactors.push({
          title: 'Clinical Rule Advisory',
          detail: flag,
          severity: flag.toLowerCase().includes('contraindication') ? 'high' : 'medium'
        })
      }
    })
  }

  // Navigation handlers
  const handleOpenAssessment = () => {
    if (setLastResult) {
      setLastResult({
        donor: {
          ...donor,
          age: Number(donor.age || 40),
          creatinine: Number(donor.creatinine || 1.0)
        },
        recipient: {
          ...recipient,
          age: Number(recipient.age || 50),
          pra: Number(recipient.pra || 0),
          egfr: Number(recipient.egfr || 15)
        }
      })
    }
    onClose()
    navigate('assessment')
  }

  const handleOpenVirtualCrossmatch = () => {
    if (setLastResult) {
      setLastResult({
        donor: {
          ...donor,
          age: Number(donor.age || 40),
          creatinine: Number(donor.creatinine || 1.0)
        },
        recipient: {
          ...recipient,
          age: Number(recipient.age || 50),
          pra: Number(recipient.pra || 0),
          egfr: Number(recipient.egfr || 15)
        }
      })
    }
    onClose()
    navigate('virtual-xm')
  }

  return (
    <div className="match-explanation-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="match-explanation-modal" onClick={e => e.stopPropagation()}>
        
        {/* Header Bar */}
        <div className="explanation-modal-header">
          <div className="explanation-header-title-group">
            <div className="modal-header-icon-bubble">
              <Sparkles size={20} className="text-primary" />
            </div>
            <div>
              <div className="modal-eyebrow">MATCH RATIONALE &amp; ALLOCATION EXPLANATION</div>
              <h3 id="modal-title" className="modal-title-text">
                Why Candidate {recipient.id}?
              </h3>
              <p className="modal-pair-subtitle">
                Pair: Donor <strong>{donor.id}</strong> ({donor.age}y, {donor.gender}, {donor.blood_group}) ➔ Recipient <strong>{recipient.id}</strong> ({recipient.age}y, {recipient.gender}, {recipient.blood_group})
              </p>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close match explanation dialog"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="explanation-modal-body">

          {/* Top Score Banner */}
          <div className={`explanation-hero-banner hero-tier-${tierLevel}`}>
            <div className="hero-score-block">
              <div className="score-circle-indicator">
                <span className="score-main-num">{matchScore}</span>
                <span className="score-total-scale">/100</span>
              </div>
              <div className="hero-score-info">
                <span className="hero-score-label">Composite Match Quality Score</span>
                <div className="hero-tier-tag-group">
                  <span className={`risk-badge ${tierLevel === 'green' ? 'badge-ideal' : tierLevel === 'yellow' ? 'badge-acceptable' : 'badge-high-risk'}`}>
                    {tierLabel}
                  </span>
                  <span className={`rules-status-badge status-${rulesStatus.toLowerCase()}`}>
                    Rules Gate: {rulesStatus}
                  </span>
                </div>
              </div>
            </div>

            <div className="hero-pair-quick-summary">
              <div className="pair-summary-col">
                <span className="col-lbl">Donor Profile:</span>
                <strong>{donor.id}</strong>
                <span className="col-sub">KDPI: {donorKdpiData.kdpiPercent}% ({donorKdpiData.tier}) • Cr: {donor.creatinine} mg/dL</span>
              </div>
              <div className="pair-summary-col">
                <span className="col-lbl">Candidate Profile:</span>
                <strong>{recipient.id}</strong>
                <span className="col-sub">EPTS: {eptsData.eptsPercent}% • PRA: {recipient.pra}% • eGFR: {recipient.egfr || '—'}</span>
              </div>
            </div>
          </div>

          {/* Hard Incompatibility Alert if contraindicated */}
          {isHardIncompatible && (
            <div className="exclusion-warning-banner">
              <ShieldAlert size={20} className="exclusion-icon" />
              <div>
                <strong>CLINICAL ALLOCATION CONTRAINDICATION TRIGGERED:</strong>
                <p>
                  This candidate is flagged with an absolute immunologic barrier (ABO incompatibility or positive crossmatch). The mathematical Match Quality score does not override clinical exclusion.
                </p>
              </div>
            </div>
          )}

          {/* Score Breakdown Section */}
          <div className="explanation-section">
            <div className="section-title-row">
              <Calculator size={18} className="text-primary" />
              <h4 className="section-heading">Deterministic Score Breakdown</h4>
            </div>
            <p className="section-description-text">
              Multi-factorial contribution model based on UNOS longevity matching algorithms, Isohemagglutinins, 6-antigen HLA typing, and antibody sensitization:
            </p>

            <div className="breakdown-table-container">
              <table className="breakdown-table">
                <thead>
                  <tr>
                    <th>Allocation Factor</th>
                    <th>Candidate Parameter</th>
                    <th>Weight / Impact</th>
                    <th>Factor Assessment</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdownFactors.map((bf, idx) => (
                    <tr key={idx} className={`factor-row factor-${bf.status}`}>
                      <td>
                        <div className="factor-name-cell">
                          <span className={`factor-dot dot-${bf.status}`} />
                          <strong>{bf.name}</strong>
                        </div>
                      </td>
                      <td>
                        <code className="candidate-val-code">{bf.value}</code>
                      </td>
                      <td>
                        <span className={`points-badge points-${bf.status}`}>
                          {bf.points > 0 ? `+${bf.points}` : bf.points} pts
                        </span>
                      </td>
                      <td>
                        <span className="factor-desc-text">{bf.description}</span>
                      </td>
                    </tr>
                  ))}
                  {/* Total Row */}
                  <tr className="breakdown-total-row">
                    <td>
                      <strong>Total Match Quality Composite</strong>
                    </td>
                    <td>
                      <span className="total-label-sub">Clamped [0 – 100]</span>
                    </td>
                    <td>
                      <strong className="total-points-badge">
                        {matchScore} / 100
                      </strong>
                    </td>
                    <td>
                      <span className="total-desc-text">
                        Final evaluated compatibility percentage for candidate ranking.
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* 2-Column Grid: Positive Factors vs Review Factors */}
          <div className="explanation-factors-grid">
            
            {/* Positive Factors */}
            <div className="factor-column positive-col">
              <div className="col-header">
                <CheckCircle2 size={18} className="text-green" />
                <h5>Favorable Matching Factors ({positiveFactors.length})</h5>
              </div>
              <div className="factor-cards-list">
                {positiveFactors.length === 0 ? (
                  <div className="empty-factor-note">No strong positive factors identified.</div>
                ) : (
                  positiveFactors.map((pf, i) => (
                    <div key={i} className="factor-mini-card card-positive">
                      <div className="card-top">
                        <CheckCircle2 size={15} className="card-check-icon" />
                        <strong>{pf.title}</strong>
                      </div>
                      <p className="card-detail">{pf.detail}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Review / Risk Factors */}
            <div className="factor-column review-col">
              <div className="col-header">
                <AlertTriangle size={18} className="text-amber" />
                <h5>Clinical Review &amp; Risk Factors ({reviewFactors.length})</h5>
              </div>
              <div className="factor-cards-list">
                {reviewFactors.length === 0 ? (
                  <div className="empty-factor-note">No adverse clinical or immunologic flags identified.</div>
                ) : (
                  reviewFactors.map((rf, i) => (
                    <div key={i} className={`factor-mini-card card-review severity-${rf.severity || 'medium'}`}>
                      <div className="card-top">
                        <AlertCircle size={15} className="card-alert-icon" />
                        <strong>{rf.title}</strong>
                      </div>
                      <p className="card-detail">{rf.detail}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>

          {/* ML Risk & SHAP Feature Attribution */}
          <div className="explanation-section">
            <div className="section-title-row">
              <Brain size={18} className="text-primary" />
              <h4 className="section-heading">Predictive ML Risk &amp; SHAP Feature Attribution</h4>
              {loadingAssessment && (
                <span className="loading-tag">
                  <Loader2 size={13} className="spin" /> Computing SHAP inference...
                </span>
              )}
            </div>
            <p className="section-description-text">
              Continuous graft complication probability predicted by the trained ML Risk Classifier:
            </p>

            {loadingAssessment ? (
              <div className="assessment-loading-box">
                <Loader2 size={24} className="spin text-primary" />
                <span>Evaluating Gradient Boosting ML model &amp; SHAP local feature attributions...</span>
              </div>
            ) : assessmentData ? (
              <div className="ml-insights-container">
                <div className="ml-stats-bar">
                  <div className="ml-stat-item">
                    <span className="stat-lbl">Predicted Risk Probability:</span>
                    <strong className="stat-val risk-val-highlight">
                      {(assessmentData.risk_score * 100).toFixed(1)}%
                    </strong>
                  </div>
                  <div className="ml-stat-item">
                    <span className="stat-lbl">ML Risk Tier:</span>
                    <strong className="stat-val">{assessmentData.tier}</strong>
                  </div>
                  <div className="ml-stat-item">
                    <span className="stat-lbl">Model Architecture:</span>
                    <strong className="stat-val">Gradient Boosting Classifier</strong>
                  </div>
                </div>

                {/* SHAP Feature List if available */}
                {assessmentData.shap_explanation?.features && (
                  <div className="shap-features-list">
                    <span className="shap-list-title">Top Key Drivers Influencing This Prediction (SHAP Values):</span>
                    <div className="shap-chips-grid">
                      {assessmentData.shap_explanation.features.slice(0, 6).map((feat, idx) => {
                        const isRiskIncreasing = feat.contribution > 0
                        return (
                          <div key={idx} className={`shap-chip ${isRiskIncreasing ? 'shap-risk-up' : 'shap-risk-down'}`}>
                            <span className="shap-feat-name">{feat.feature.replace(/_/g, ' ')}:</span>
                            <span className="shap-feat-val">{feat.value}</span>
                            <span className="shap-feat-impact">
                              {isRiskIncreasing ? `+${(feat.contribution * 100).toFixed(1)}% risk` : `${(feat.contribution * 100).toFixed(1)}% protective`}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="ml-fallback-box">
                <Activity size={18} />
                <span>Standard continuous risk estimate: <strong>{matchData.estimatedRiskPercent}%</strong> statistical graft attrition risk. Launch Full Assessment for complete SHAP breakdown.</span>
              </div>
            )}
          </div>

          {/* Guideline Evidence Section */}
          <div className="explanation-section">
            <div className="section-title-row">
              <BookOpen size={18} className="text-primary" />
              <h4 className="section-heading">Clinical Guideline Evidence (RAG)</h4>
            </div>
            <p className="section-description-text">
              Retrieved literature grounded in KDIGO, UNOS/OPTN allocation protocols, and Banff histopathology consensus:
            </p>

            {assessmentData?.evidence && assessmentData.evidence.length > 0 ? (
              <div className="evidence-cards-grid">
                {assessmentData.evidence.slice(0, 3).map((ev, i) => (
                  <div key={i} className="evidence-mini-card">
                    <div className="ev-header">
                      <span className="ev-source-title">{ev.source}</span>
                      {ev.relevance_score != null && (
                        <span className="ev-score-pill">
                          Relevance: {(ev.relevance_score * 100).toFixed(0)}%
                        </span>
                      )}
                    </div>
                    <p className="ev-passage-text">
                      "{ev.passage.length > 220 ? ev.passage.slice(0, 220) + '…' : ev.passage}"
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="evidence-placeholder-box">
                <Info size={16} />
                <span>
                  KDIGO Clinical Guidelines advise evaluating 6-antigen HLA mismatch, baseline PRA, and KDPI longevity matching. Complete guideline passages available in Full Assessment.
                </span>
              </div>
            )}
          </div>

        </div>

        {/* Modal Actions Footer */}
        <div className="explanation-modal-footer">
          <div className="footer-left-info">
            <ShieldCheck size={16} className="text-primary" />
            <span>Academic Research Simulation • Multi-Agent Decision Support System</span>
          </div>
          <div className="footer-action-buttons">
            <button
              type="button"
              className="btn btn-secondary btn-md"
              onClick={onClose}
            >
              Close
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-md"
              onClick={handleOpenVirtualCrossmatch}
              title="Test antibody mean fluorescence intensity (MFI) in Virtual Crossmatch"
            >
              <ShieldAlert size={15} /> Virtual Crossmatch
            </button>
            <button
              type="button"
              className="btn btn-primary btn-md"
              onClick={handleOpenAssessment}
              title="Launch full 5-agent assessment for this pair"
            >
              Open Full Assessment <ArrowRight size={15} />
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}
