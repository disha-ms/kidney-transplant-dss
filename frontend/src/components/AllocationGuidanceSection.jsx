import React, { useState } from 'react'
import {
  Award, AlertTriangle, ShieldAlert, HeartHandshake,
  BookOpen, Sparkles, Scale, TrendingUp, Layers, CheckCircle2,
  Info, ArrowRight, ShieldCheck, Activity, Users, FileText
} from 'lucide-react'

export default function AllocationGuidanceSection({ kdpiResult, eptsResult }) {
  const [activeTab, setActiveTab] = useState('matrix')
  const [selectedQuadrantId, setSelectedQuadrantId] = useState(null)

  const currentKdpi = kdpiResult?.kdpiPercent ?? 35
  const currentEpts = eptsResult?.eptsPercent ?? 28

  // Identify which quadrant matches current values
  let activeQuadrantId = 'standard-pool'
  if (currentKdpi <= 20 && currentEpts <= 20) {
    activeQuadrantId = 'unos-20-20'
  } else if (currentKdpi <= 20 && currentEpts > 20) {
    activeQuadrantId = 'underutilized'
  } else if (currentKdpi > 85 && currentEpts <= 20) {
    activeQuadrantId = 'suboptimal-young'
  } else if (currentKdpi > 85 && currentEpts >= 70) {
    activeQuadrantId = 'senior-pragmatic'
  } else if (currentKdpi > 85) {
    activeQuadrantId = 'ecd-standard'
  } else {
    activeQuadrantId = 'standard-pool'
  }

  const quadrants = [
    {
      id: 'unos-20-20',
      title: 'UNOS 20/20 Longevity Priority Tier',
      shortTitle: 'Optimal 20/20 Pairing',
      kdpiTag: 'KDPI ≤ 20%',
      eptsTag: 'EPTS ≤ 20%',
      statusBadge: 'TOP PRIORITY ALLOCATION',
      statusClass: 'status-emerald',
      graftHalfLife: '15.2+ Years',
      recipient5Yr: '94.6%',
      summary: 'Direct sequence matching of highest-longevity kidneys to candidates with longest estimated survival trajectory.',
      clinicalDirective: 'Mandatory Tier 1 allocation. Avoids allocating high-durability grafts to short-longevity candidates and vice versa.',
      lifeYearsGain: 'Maximizes national life-years gained across the total donor pool (+11 to +14 net life-years).',
      icon: Award
    },
    {
      id: 'underutilized',
      title: 'Longevity Underutilization Profile',
      shortTitle: 'Underutilized Graft Durability',
      kdpiTag: 'KDPI ≤ 20%',
      eptsTag: 'EPTS > 20%',
      statusBadge: 'SUBOPTIMAL UTILITY',
      statusClass: 'status-amber',
      graftHalfLife: '14.8+ Years',
      recipient5Yr: '63.2%',
      summary: 'High-quality organ allocated to candidate with reduced post-transplant life expectancy.',
      clinicalDirective: 'Permitted in standard allocation but secondary to EPTS ≤ 20% candidates. Organ potential risks exceeding recipient survival.',
      lifeYearsGain: 'Organ may outlive the recipient, leading to unharvested graft years compared to a 20/20 match.',
      icon: AlertTriangle
    },
    {
      id: 'suboptimal-young',
      title: 'Unfavorable Match for Young Recipients',
      shortTitle: 'Early Re-Transplant Hazard',
      kdpiTag: 'KDPI > 85%',
      eptsTag: 'EPTS ≤ 20%',
      statusBadge: 'HIGH HAZARD / DISCOURAGED',
      statusClass: 'status-rose',
      graftHalfLife: '5.4 Years',
      recipient5Yr: '92.1%',
      summary: 'Candidate with 20+ year life expectancy receives an organ with elevated early failure risk.',
      clinicalDirective: 'Strongly discouraged. Early graft failure necessitates repeat transplantation and induces high-risk HLA sensitization.',
      lifeYearsGain: 'Premature re-listing within 5 years with high PRA creates extreme waitlist difficulty for subsequent grafts.',
      icon: ShieldAlert
    },
    {
      id: 'senior-pragmatic',
      title: 'Pragmatic ECD Senior Match (Dual Benefit)',
      shortTitle: 'Dialysis Mortality Relief',
      kdpiTag: 'KDPI > 85%',
      eptsTag: 'EPTS ≥ 70%',
      statusBadge: 'WAITLIST SURVIVAL BENEFIT',
      statusClass: 'status-blue',
      graftHalfLife: '5.8 Years',
      recipient5Yr: '58.4%',
      summary: 'High-risk donor kidney accepted for older/frail candidate to avoid high waitlist mortality.',
      clinicalDirective: 'Actively recommended under informed consent. 5-year survival with ECD is substantially superior to dying on dialysis.',
      lifeYearsGain: 'Confers +3.5 to +5.1 net life-years gained compared to continued maintenance hemodialysis.',
      icon: HeartHandshake
    }
  ]

  const activeQuadrant = quadrants.find(q => q.id === (selectedQuadrantId || activeQuadrantId)) || quadrants[0]

  return (
    <div className="allocation-guidance-console">
      {/* Console Header Bar */}
      <div className="guidance-header-bar">
        <div className="guidance-header-left">
          <div className="guidance-badge">
            <Scale size={14} className="guidance-badge-icon" />
            <span>OPTN / UNOS ALLOCATION FRAMEWORK</span>
          </div>
          <h3 className="guidance-title">How KDPI & EPTS Are Used in Kidney Allocation</h3>
          <p className="guidance-subtitle">
            Balancing allograft durability (KDPI) with candidate survival longevity (EPTS) to optimize national life-years gained
          </p>
        </div>

        {/* Live Pair Indicator Pill */}
        {kdpiResult && eptsResult && (
          <div className="live-trajectory-badge">
            <span className="live-pulse-dot" />
            <div className="live-trajectory-text">
              <span className="live-lbl">Active Live Pair Trajectory:</span>
              <strong className="live-val">
                KDPI {currentKdpi}% ⇄ EPTS {currentEpts}%
              </strong>
            </div>
          </div>
        )}
      </div>

      {/* Modern Tab Bar */}
      <div className="guidance-tabs-bar">
        <button
          type="button"
          className={`guidance-tab-btn ${activeTab === 'matrix' ? 'active' : ''}`}
          onClick={() => setActiveTab('matrix')}
        >
          <Layers size={15} />
          <span>20/20 Longevity Allocation Matrix</span>
        </button>

        <button
          type="button"
          className={`guidance-tab-btn ${activeTab === 'fundamentals' ? 'active' : ''}`}
          onClick={() => setActiveTab('fundamentals')}
        >
          <TrendingUp size={15} />
          <span>Metric Profiles (KDPI vs EPTS)</span>
        </button>

        <button
          type="button"
          className={`guidance-tab-btn ${activeTab === 'policy' ? 'active' : ''}`}
          onClick={() => setActiveTab('policy')}
        >
          <BookOpen size={15} />
          <span>UNOS 20/20 Rule & Policy Protocol</span>
        </button>

        <button
          type="button"
          className={`guidance-tab-btn ${activeTab === 'factors' ? 'active' : ''}`}
          onClick={() => setActiveTab('factors')}
        >
          <FileText size={15} />
          <span>Clinical Variables & Weights</span>
        </button>
      </div>

      {/* Tab 1: 20/20 Longevity Matrix */}
      {activeTab === 'matrix' && (
        <div className="tab-pane-fade">
          <div className="matrix-layout-grid">
            {/* Visual 2x2 Grid */}
            <div className="matrix-visual-container">
              <div className="matrix-grid-axis-y">
                <span className="axis-label-vertical">← DONOR QUALITY (KDPI) →</span>
              </div>

              <div className="matrix-grid-main">
                <div className="matrix-grid-axis-x">
                  <span className="axis-label-horizontal">RECIPIENT LONGEVITY TRAJECTORY (EPTS)</span>
                  <div className="axis-col-headers">
                    <span className="axis-col-head">Top Longevity (EPTS ≤ 20%)</span>
                    <span className="axis-col-head">Standard / Frail (EPTS &gt; 20%)</span>
                  </div>
                </div>

                <div className="quadrant-cards-grid">
                  {quadrants.map(q => {
                    const isLive = activeQuadrantId === q.id
                    const isSelected = (selectedQuadrantId || activeQuadrantId) === q.id
                    const Icon = q.icon

                    return (
                      <div
                        key={q.id}
                        className={`quadrant-card ${q.statusClass} ${isLive ? 'is-live-match' : ''} ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => setSelectedQuadrantId(q.id)}
                      >
                        <div className="quadrant-top-row">
                          <span className={`quadrant-pill ${q.statusClass}`}>
                            {q.statusBadge}
                          </span>
                          {isLive && (
                            <span className="current-match-chip">
                              <span className="chip-dot" /> ACTIVE PAIR
                            </span>
                          )}
                        </div>

                        <div className="quadrant-title-group">
                          <Icon size={18} className="quadrant-icon" />
                          <h4 className="quadrant-title">{q.shortTitle}</h4>
                        </div>

                        <div className="quadrant-tags-strip">
                          <span className="q-tag donor-tag">{q.kdpiTag}</span>
                          <span className="q-tag-arrow">⇄</span>
                          <span className="q-tag recip-tag">{q.eptsTag}</span>
                        </div>

                        <p className="quadrant-preview-text">{q.summary}</p>

                        <div className="quadrant-stats-row">
                          <div className="q-stat">
                            <span className="q-stat-lbl">Graft Half-Life</span>
                            <span className="q-stat-val">{q.graftHalfLife}</span>
                          </div>
                          <div className="q-stat">
                            <span className="q-stat-lbl">Recip 5-Yr Surv.</span>
                            <span className="q-stat-val">{q.recipient5Yr}</span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Deep-Dive Inspection Card for Selected Quadrant */}
            <div className="quadrant-detail-panel">
              <div className="detail-panel-header">
                <div className="detail-badge-group">
                  <span className={`quadrant-pill ${activeQuadrant.statusClass}`}>
                    {activeQuadrant.statusBadge}
                  </span>
                  {activeQuadrantId === activeQuadrant.id && (
                    <span className="live-aligned-badge">
                      <Sparkles size={13} /> Active Calculated Trajectory
                    </span>
                  )}
                </div>
                <h4 className="detail-panel-title">{activeQuadrant.title}</h4>
                <div className="detail-pairing-range">
                  Organ Range: <strong>{activeQuadrant.kdpiTag}</strong> • Candidate Range: <strong>{activeQuadrant.eptsTag}</strong>
                </div>
              </div>

              <div className="detail-panel-body">
                <div className="detail-section">
                  <div className="detail-section-title">
                    <CheckCircle2 size={15} style={{ color: 'var(--primary)' }} />
                    <span>Clinical Allocation Directive</span>
                  </div>
                  <p className="detail-section-text">{activeQuadrant.clinicalDirective}</p>
                </div>

                <div className="detail-section">
                  <div className="detail-section-title">
                    <TrendingUp size={15} style={{ color: '#10b981' }} />
                    <span>National Life-Years Gained Impact</span>
                  </div>
                  <p className="detail-section-text">{activeQuadrant.lifeYearsGain}</p>
                </div>

                <div className="detail-benchmarks-strip">
                  <div className="detail-benchmark-item">
                    <span className="bench-lbl">Expected Graft Half-Life</span>
                    <strong className="bench-val">{activeQuadrant.graftHalfLife}</strong>
                  </div>
                  <div className="detail-benchmark-item">
                    <span className="bench-lbl">Candidate 5-Year Survival</span>
                    <strong className="bench-val">{activeQuadrant.recipient5Yr}</strong>
                  </div>
                </div>

                <div className="detail-click-hint">
                  <Info size={13} />
                  <span>Click any of the 4 quadrants on the left to review its clinical allocation profile</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Metric Fundamentals (KDPI vs EPTS Profiles) */}
      {activeTab === 'fundamentals' && (
        <div className="tab-pane-fade">
          <div className="fundamentals-grid">
            {/* KDPI Card */}
            <div className="metric-profile-card donor-flavor">
              <div className="profile-header">
                <div className="profile-icon-wrap donor-bubble">
                  <Activity size={20} />
                </div>
                <div>
                  <span className="profile-category">DONOR PROFILE METRIC</span>
                  <h4 className="profile-title">1. Kidney Donor Profile Index (KDPI)</h4>
                </div>
              </div>

              <div className="profile-meter-section">
                <div className="meter-labels-row">
                  <span>0% (Highest Quality)</span>
                  <span>20% UNOS Cutoff</span>
                  <span>85% ECD Threshold</span>
                  <span>100% (High Risk)</span>
                </div>
                <div className="meter-track-bar">
                  <div className="meter-seg meter-seg-green" style={{ width: '20%' }} />
                  <div className="meter-seg meter-seg-blue" style={{ width: '65%' }} />
                  <div className="meter-seg meter-seg-red" style={{ width: '15%' }} />
                </div>
              </div>

              <ul className="profile-key-points">
                <li>
                  <strong>Percentile Normalization:</strong> Expresses donor risk relative to all deceased donors recovered in the U.S. in the previous calendar year.
                </li>
                <li>
                  <strong>Inverse Quality Gradient:</strong> Lower KDPI scores indicate higher expected allograft quality and longer graft half-life.
                </li>
                <li>
                  <strong>Expanded Criteria (ECD) Trigger:</strong> Donors with KDPI &gt; 85% carry a high relative risk of delayed graft function and require candidate informed consent.
                </li>
              </ul>

              <div className="profile-factor-chips">
                <span className="chip-head">10 Clinical Predictors:</span>
                <span className="factor-chip">Age</span>
                <span className="factor-chip">Height & Weight</span>
                <span className="factor-chip">African American Ethnicity</span>
                <span className="factor-chip">Hypertension</span>
                <span className="factor-chip">Diabetes</span>
                <span className="factor-chip">CVA Cause of Death</span>
                <span className="factor-chip">Serum Creatinine</span>
                <span className="factor-chip">HCV Status</span>
                <span className="factor-chip">DCD Status</span>
              </div>
            </div>

            {/* EPTS Card */}
            <div className="metric-profile-card recip-flavor">
              <div className="profile-header">
                <div className="profile-icon-wrap recip-bubble">
                  <Users size={20} />
                </div>
                <div>
                  <span className="profile-category">CANDIDATE LONGEVITY METRIC</span>
                  <h4 className="profile-title">2. Estimated Post-Transplant Survival (EPTS)</h4>
                </div>
              </div>

              <div className="profile-meter-section">
                <div className="meter-labels-row">
                  <span>0% (Top Longevity)</span>
                  <span>20% Priority Cutoff</span>
                  <span>50% Median</span>
                  <span>100% (High Morbidity)</span>
                </div>
                <div className="meter-track-bar">
                  <div className="meter-seg meter-seg-green" style={{ width: '20%' }} />
                  <div className="meter-seg meter-seg-blue" style={{ width: '60%' }} />
                  <div className="meter-seg meter-seg-amber" style={{ width: '20%' }} />
                </div>
              </div>

              <ul className="profile-key-points">
                <li>
                  <strong>Waitlist Comparison:</strong> Scores candidate estimated post-transplant longevity against all active adult candidates on the national waitlist.
                </li>
                <li>
                  <strong>Top Quintile Longevity:</strong> Candidates with EPTS ≤ 20% are expected to experience the greatest post-transplant survival duration (85%+ 5-year survival).
                </li>
                <li>
                  <strong>Longevity Matching Priority:</strong> Top-tier EPTS candidates are granted sequence priority for kidneys with KDPI ≤ 20%.
                </li>
              </ul>

              <div className="profile-factor-chips">
                <span className="chip-head">4 Clinical Predictors:</span>
                <span className="factor-chip">Candidate Age</span>
                <span className="factor-chip">Current Diabetes Mellitus</span>
                <span className="factor-chip">Prior Solid Organ Transplant</span>
                <span className="factor-chip">Years on Dialysis (Vintage)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: UNOS 20/20 Rule Policy */}
      {activeTab === 'policy' && (
        <div className="tab-pane-fade">
          <div className="policy-doctrine-card">
            <div className="policy-header">
              <Award size={22} style={{ color: '#10b981' }} />
              <div>
                <h4 className="policy-title">The UNOS 20/20 Longevity Allocation Rule</h4>
                <p className="policy-subtitle">
                  Adopted by the Organ Procurement and Transplantation Network (OPTN) under the Kidney Allocation System (KAS)
                </p>
              </div>
            </div>

            {/* Visual Matching Pipeline */}
            <div className="allocation-flow-banner">
              <div className="flow-step-block">
                <span className="flow-step-num">ORGAN POOL</span>
                <strong className="flow-step-val">KDPI ≤ 20%</strong>
                <span className="flow-step-sub">Top 20% Highest Quality Deceased Donors</span>
              </div>

              <div className="flow-arrow-wrap">
                <span className="flow-rule-badge">UNOS 20/20 MATCHING ENGINE</span>
                <ArrowRight size={22} className="flow-arrow-icon" />
              </div>

              <div className="flow-step-block">
                <span className="flow-step-num">WAITLIST POOL</span>
                <strong className="flow-step-val">EPTS ≤ 20%</strong>
                <span className="flow-step-sub">Top 20% Longest Survival Expectancy Candidates</span>
              </div>
            </div>

            {/* Rationale Pillars */}
            <div className="rationale-pillars-grid">
              <div className="rationale-item">
                <div className="rationale-icon-wrap">
                  <TrendingUp size={16} />
                </div>
                <div>
                  <h5 className="rationale-heading">1. Maximizing Patient Life-Years Gained</h5>
                  <p className="rationale-desc">
                    Kidneys with KDPI ≤ 20% have a median graft half-life exceeding 15 years. Directing these scarce organs to candidates with EPTS ≤ 20% prevents organ outliving recipient mortality.
                  </p>
                </div>
              </div>

              <div className="rationale-item">
                <div className="rationale-icon-wrap">
                  <ShieldCheck size={16} />
                </div>
                <div>
                  <h5 className="rationale-heading">2. Reducing Early Re-Transplant & Sensitization</h5>
                  <p className="rationale-desc">
                    Allocating low-quality or ECD organs (KDPI &gt; 85%) to young candidates causes early graft failure within 5 years, forcing patients back onto the waitlist with severe antibody sensitization.
                  </p>
                </div>
              </div>

              <div className="rationale-item">
                <div className="rationale-icon-wrap">
                  <Scale size={16} />
                </div>
                <div>
                  <h5 className="rationale-heading">3. Equitable Access for Older Candidates</h5>
                  <p className="rationale-desc">
                    Older or high-EPTS candidates benefit more from accepting high-KDPI / ECD kidneys sooner, gaining 3 to 5 net survival years over dying on the dialysis waitlist while waiting for a 20/20 kidney.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Clinical Formulas & Weights */}
      {activeTab === 'factors' && (
        <div className="tab-pane-fade">
          <div className="formulas-grid">
            {/* KDRI Formula */}
            <div className="formula-card">
              <div className="formula-header">
                <Activity size={18} style={{ color: '#e11d48' }} />
                <h4 className="formula-title">KDRI Mathematical Formulation</h4>
              </div>
              <p className="formula-math-block">
                KDRI = exp( Σ β<sub>i</sub> · X<sub>i</sub> )
              </p>
              <p className="formula-explanation">
                The Kidney Donor Risk Index (KDRI) is calculated via a Cox Proportional Hazards model relative to a healthy reference donor (KDRI = 1.0). KDRI is then mapped to the cumulative percentile curve of all U.S. donors to generate the KDPI score (0% – 100%).
              </p>
              <div className="formula-table-wrap">
                <table className="formula-weights-table">
                  <thead>
                    <tr>
                      <th>Factor</th>
                      <th>Condition / Unit</th>
                      <th>Regression Weight (β)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Donor Age</td>
                      <td>&lt; 18 yrs / &gt; 50 yrs</td>
                      <td>-0.0194 / +0.0128 per yr</td>
                    </tr>
                    <tr>
                      <td>Height</td>
                      <td>per 10 cm above 170cm</td>
                      <td>-0.0464</td>
                    </tr>
                    <tr>
                      <td>Hypertension</td>
                      <td>History present</td>
                      <td>+0.1260</td>
                    </tr>
                    <tr>
                      <td>Diabetes</td>
                      <td>History present</td>
                      <td>+0.1300</td>
                    </tr>
                    <tr>
                      <td>Serum Creatinine</td>
                      <td>per mg/dL above 1.0</td>
                      <td>+0.2200</td>
                    </tr>
                    <tr>
                      <td>DCD Status</td>
                      <td>Donation Circulatory Death</td>
                      <td>+0.1330</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* EPTS Formula */}
            <div className="formula-card">
              <div className="formula-header">
                <Users size={18} style={{ color: '#2563eb' }} />
                <h4 className="formula-title">EPTS Mathematical Formulation</h4>
              </div>
              <p className="formula-math-block">
                EPTS = f( Age, Diabetes, Prior Transplant, Dialysis Time )
              </p>
              <p className="formula-explanation">
                Estimated Post-Transplant Survival (EPTS) uses a proportional hazards model derived from all adult waitlist registrations. Higher scores reflect higher post-transplant mortality hazard.
              </p>
              <div className="formula-table-wrap">
                <table className="formula-weights-table">
                  <thead>
                    <tr>
                      <th>Recipient Variable</th>
                      <th>Hazard Impact</th>
                      <th>Clinical Significance</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Age at Transplant</td>
                      <td>Linear & Exponential</td>
                      <td>Primary determinant of cardiovascular reserve</td>
                    </tr>
                    <tr>
                      <td>Diabetes Mellitus</td>
                      <td>+0.627 Hazard Log</td>
                      <td>Strongest single chronic comorbidity hazard</td>
                    </tr>
                    <tr>
                      <td>Prior Solid Organ</td>
                      <td>+0.285 Hazard Log</td>
                      <td>Surgical complexity & immunosuppressive history</td>
                    </tr>
                    <tr>
                      <td>Years on Dialysis</td>
                      <td>Cumulative Uremic Burden</td>
                      <td>Each dialysis year increases vascular calcification</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
