import React, { useState, useEffect, useMemo } from 'react'
import {
  Sparkles, Users, Heart, ArrowRight, Filter, Search, Award,
  CheckCircle2, AlertTriangle, AlertCircle, RefreshCw, ShieldAlert,
  Sliders, ChevronRight, Activity, Zap, FileText, FlaskConical,
  Calculator, Dna, TrendingUp, HelpCircle, ShieldCheck, XCircle, Info
} from 'lucide-react'
import { api } from '../api'
import { DEMO_CASES } from '../demoCase'
import { calculateKDPI, calculateEPTS } from '../utils/calculators'
import MatchExplanationModal from '../components/MatchExplanationModal'

// Helper for ABO compatibility check
export function isAboCompatible(donorBg, recipientBg) {
  if (!donorBg || !recipientBg) return false
  const d = donorBg.replace(/[+-]/g, '').trim().toUpperCase()
  const r = recipientBg.replace(/[+-]/g, '').trim().toUpperCase()
  if (d === 'O') return true
  if (d === 'A' && (r === 'A' || r === 'AB')) return true
  if (d === 'B' && (r === 'B' || r === 'AB')) return true
  if (d === 'AB' && r === 'AB') return true
  return false
}

// Helper for 6-Antigen HLA mismatch calculation (0-6)
export function calculateHlaMismatch(d, r) {
  let mismatch = 0
  const matchedLoci = []
  
  // HLA-A (2 antigens)
  const dA = [d.hla_a1, d.hla_a2].filter(Boolean)
  const rA = new Set([r.hla_a1, r.hla_a2].filter(Boolean))
  dA.forEach(allele => {
    if (rA.has(allele)) {
      matchedLoci.push(`A:${allele}`)
    } else {
      mismatch++
    }
  })

  // HLA-B (2 antigens)
  const dB = [d.hla_b1, d.hla_b2].filter(Boolean)
  const rB = new Set([r.hla_b1, r.hla_b2].filter(Boolean))
  dB.forEach(allele => {
    if (rB.has(allele)) {
      matchedLoci.push(`B:${allele}`)
    } else {
      mismatch++
    }
  })

  // HLA-DR (2 antigens)
  const dDr = [d.hla_dr1, d.hla_dr2].filter(Boolean)
  const rDr = new Set([r.hla_dr1, r.hla_dr2].filter(Boolean))
  dDr.forEach(allele => {
    if (rDr.has(allele)) {
      matchedLoci.push(`DR:${allele}`)
    } else {
      mismatch++
    }
  })

  return {
    mismatchCount: Math.min(mismatch, 6),
    matchedLoci,
    matchCount: Math.max(0, 6 - Math.min(mismatch, 6))
  }
}

export default function MatchmakerPage({ navigate, setLastResult }) {
  const [donors, setDonors] = useState([])
  const [recipients, setRecipients] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedDonorId, setSelectedDonorId] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [filterAboOnly, setFilterAboOnly] = useState(false)
  const [filterLowPraOnly, setFilterLowPraOnly] = useState(false)
  const [filterZeroHlaOnly, setFilterZeroHlaOnly] = useState(false)
  const [sortBy, setSortBy] = useState('match_score') // 'match_score' | 'hla' | 'pra' | 'epts' | 'age'
  const [expandedRecipientId, setExpandedRecipientId] = useState(null)
  const [explainingCandidate, setExplainingCandidate] = useState(null)

  // Load initial donor and recipient pools from API or fallback
  useEffect(() => {
    async function loadData() {
      setLoading(true)
      try {
        const [dRes, rRes] = await Promise.all([
          api.getDonors(0, 100).catch(() => []),
          api.getRecipients(0, 100).catch(() => [])
        ])

        const donorList = Array.isArray(dRes) && dRes.length > 0 ? dRes : DEMO_CASES.map(c => c.donor)
        const recipList = Array.isArray(rRes) && rRes.length > 0 ? rRes : DEMO_CASES.map(c => c.recipient)

        setDonors(donorList)
        setRecipients(recipList)
        if (donorList.length > 0) {
          setSelectedDonorId(donorList[0].id)
        }
      } catch (err) {
        console.error("Failed to load matchmaker data:", err)
        setDonors(DEMO_CASES.map(c => c.donor))
        setRecipients(DEMO_CASES.map(c => c.recipient))
        setSelectedDonorId(DEMO_CASES[0]?.donor?.id || '')
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const selectedDonor = useMemo(() => {
    return donors.find(d => d.id === selectedDonorId) || donors[0] || null
  }, [donors, selectedDonorId])

  // Calculate live KDPI for selected donor
  const donorKdpiData = useMemo(() => {
    if (!selectedDonor) return { kdpiPercent: 50, kdriRaw: 1.0, tier: 'Standard' }
    return calculateKDPI({
      age: selectedDonor.age || 40,
      height: 172,
      weight: 75,
      isAfricanAmerican: false,
      hypertension: Boolean(selectedDonor.hypertension),
      diabetes: Boolean(selectedDonor.diabetes),
      causeOfDeath: 'Other',
      creatinine: Number(selectedDonor.creatinine) || 1.0,
      hcv: false,
      dcd: false
    })
  }, [selectedDonor])

  // Compute deterministic match ranking matrix across all candidate recipients
  const rankedRecipients = useMemo(() => {
    if (!selectedDonor || recipients.length === 0) return []

    const scored = recipients.map(r => {
      const aboComp = isAboCompatible(selectedDonor.blood_group, r.blood_group)
      const hlaResult = calculateHlaMismatch(selectedDonor, r)
      const hlaMis = hlaResult.mismatchCount
      const pra = Number(r.pra) || 0
      const isCrossmatchNeg = String(r.crossmatch || 'negative').toLowerCase() === 'negative'
      
      // Calculate Recipient EPTS
      const recipEptsData = calculateEPTS({
        age: r.age || 50,
        diabetes: Boolean(r.diabetes),
        priorOrganTransplant: false,
        yearsOnDialysis: 2.5
      })

      // Multi-factor Deterministic Scoring Breakdown
      let scoreBreakdown = {
        base: 50,
        abo: 0,
        hla: 0,
        pra: 0,
        crossmatch: 0,
        longevity: 0,
        ageHarmony: 0
      }

      // 1. ABO Compatibility: +30 points if compatible, -45 if incompatible
      scoreBreakdown.abo = aboComp ? 30 : -45

      // 2. HLA Matching: 0 mis = +25, 1-2 mis = +15, 3-4 mis = 0, 5-6 mis = -15
      if (hlaMis === 0) scoreBreakdown.hla = 25
      else if (hlaMis <= 2) scoreBreakdown.hla = 15
      else if (hlaMis >= 5) scoreBreakdown.hla = -15
      else scoreBreakdown.hla = 0

      // 3. PRA Sensitization: Low PRA (<20) = +15, Moderate (20-79) = -5, High (>=80) = -30
      if (pra < 20) scoreBreakdown.pra = 15
      else if (pra >= 80) scoreBreakdown.pra = -30
      else scoreBreakdown.pra = -5

      // 4. Crossmatch: +10 if negative, -50 if positive contraindication
      scoreBreakdown.crossmatch = isCrossmatchNeg ? 10 : -50

      // 5. KDPI vs EPTS Longevity Matching
      // UNOS Top 20% rule: If donor KDPI <= 20% and recipient EPTS <= 20%, high longevity harmony
      const kdpi = donorKdpiData.kdpiPercent
      const epts = recipEptsData.eptsPercent
      const longevityDelta = Math.abs(kdpi - epts)

      if (kdpi <= 20 && epts <= 20) {
        scoreBreakdown.longevity = 20 // UNOS Top 20% priority match
      } else if (longevityDelta <= 20) {
        scoreBreakdown.longevity = 10
      } else if (longevityDelta > 50) {
        scoreBreakdown.longevity = -10
      } else {
        scoreBreakdown.longevity = 0
      }

      // 6. Age harmony: difference <= 15y = +5
      const ageDiff = Math.abs((selectedDonor.age || 45) - (r.age || 50))
      if (ageDiff <= 15) scoreBreakdown.ageHarmony = 5

      // Total Composite Score
      const rawTotal = (
        scoreBreakdown.base +
        scoreBreakdown.abo +
        scoreBreakdown.hla +
        scoreBreakdown.pra +
        scoreBreakdown.crossmatch +
        scoreBreakdown.longevity +
        scoreBreakdown.ageHarmony
      )
      const finalScore = Math.max(0, Math.min(100, Math.round(rawTotal)))

      // Estimated ML Risk Score based on clinical inputs
      // Higher match score corresponds to lower statistical failure probability
      const estimatedRiskPercent = Math.max(5, Math.min(95, Math.round(100 - finalScore * 0.85 + (pra >= 80 ? 25 : 0) + (selectedDonor.creatinine > 1.5 ? 15 : 0))))

      // Tier Classification
      let tier = 'ACCEPTABLE MATCH'
      let tierLevel = 'yellow' // 'green' | 'yellow' | 'red'
      let tierLabel = 'Standard Compatibility'

      if (!isCrossmatchNeg || (!aboComp && pra >= 50) || finalScore < 40) {
        tier = 'CONTRAINDICATED / HIGH RISK'
        tierLevel = 'red'
        tierLabel = 'Contraindicated / High Risk'
      } else if (finalScore >= 80 && aboComp && isCrossmatchNeg) {
        tier = 'OPTIMAL ALLOCATION'
        tierLevel = 'green'
        tierLabel = 'Optimal Allocation'
      } else if (finalScore >= 60) {
        tier = 'STANDARD COMPATIBILITY'
        tierLevel = 'yellow'
        tierLabel = 'Standard Compatibility'
      } else {
        tier = 'BORDERLINE / DESENSITIZE'
        tierLevel = 'red'
        tierLabel = 'Borderline / Desensitize'
      }

      return {
        recipient: r,
        aboCompatible: aboComp,
        hlaMismatch: hlaMis,
        hlaMatchedLoci: hlaResult.matchedLoci,
        praValue: pra,
        praCategory: pra < 20 ? 'Low PRA' : pra >= 80 ? 'High PRA (Sensitized)' : 'Moderate PRA',
        eptsData: recipEptsData,
        matchScore: finalScore,
        estimatedRiskPercent,
        tier,
        tierLevel,
        tierLabel,
        ageDifference: ageDiff,
        scoreBreakdown,
        isCrossmatchNeg
      }
    })

    // Apply filtering
    let filtered = scored
    if (filterAboOnly) {
      filtered = filtered.filter(item => item.aboCompatible)
    }
    if (filterLowPraOnly) {
      filtered = filtered.filter(item => item.praValue < 20)
    }
    if (filterZeroHlaOnly) {
      filtered = filtered.filter(item => item.hlaMismatch === 0)
    }
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase()
      filtered = filtered.filter(item => 
        item.recipient.id.toLowerCase().includes(q) ||
        item.recipient.blood_group.toLowerCase().includes(q) ||
        (item.recipient.gender && item.recipient.gender.toLowerCase().includes(q))
      )
    }

    // Apply Sorting
    filtered.sort((a, b) => {
      if (sortBy === 'match_score') return b.matchScore - a.matchScore
      if (sortBy === 'hla') return a.hlaMismatch - b.hlaMismatch
      if (sortBy === 'pra') return a.praValue - b.praValue
      if (sortBy === 'epts') return a.eptsData.eptsPercent - b.eptsData.eptsPercent
      if (sortBy === 'age') return a.ageDifference - b.ageDifference
      return 0
    })

    return filtered
  }, [selectedDonor, recipients, donorKdpiData, filterAboOnly, filterLowPraOnly, filterZeroHlaOnly, searchTerm, sortBy])

  // Action: Launch Assessment in AssessmentPage
  const handleLaunchAssessment = (recip) => {
    if (!selectedDonor || !recip) return
    if (setLastResult) {
      setLastResult({
        donor: {
          ...selectedDonor,
          age: Number(selectedDonor.age),
          creatinine: Number(selectedDonor.creatinine)
        },
        recipient: {
          ...recip,
          age: Number(recip.age),
          pra: Number(recip.pra),
          egfr: Number(recip.egfr)
        }
      })
    }
    navigate('assessment')
  }

  const toggleExpand = (id) => {
    setExpandedRecipientId(prev => prev === id ? null : id)
  }

  return (
    <div className="matchmaker-container">
      {/* Header */}
      <div className="header-container">
        <div>
          <div className="section-eyebrow-tag">
            <Sparkles size={13} />
            <span>ORGAN ALLOCATION & CANDIDATE RANKING MATRIX</span>
          </div>
          <h2 className="page-title">Smart Candidate Matchmaker</h2>
          <p className="page-subtitle">
            Deterministically rank and evaluate waiting list recipients for any selected donor organ based on immunogenetics, PRA, KDPI/EPTS, and multi-agent risk modeling.
          </p>
        </div>
      </div>

      {/* ── MANDATORY RESEARCH / EDUCATIONAL DISCLAIMER BANNER ── */}
      <div className="safety-disclaimer-banner" style={{ marginBottom: '1.25rem' }}>
        <ShieldAlert size={18} className="safety-banner-icon" />
        <div className="safety-banner-text">
          <strong>SYNTHETIC RESEARCH / EDUCATIONAL — NOT FOR CLINICAL DECISION-MAKING:</strong> Candidate match quality percentages, HLA matching loci, PRA stratification, and KDPI vs EPTS rankings are simulated using synthetic clinical profiles for research and educational purposes only. Real organ allocation requires official UNOS/OPTN organ center protocols and certified laboratory crossmatching.
        </div>
      </div>

      {/* Top Controls: Donor Selector & Filters */}
      <div className="matchmaker-top-grid">
        
        {/* Donor Selector Card */}
        <div className="card donor-select-card" style={{ borderTop: '4px solid var(--primary)' }}>
          <div className="card-header-flex">
            <h3 className="form-section-title">
              <Heart size={18} style={{ color: 'var(--primary)' }} /> Select Available Donor Organ
            </h3>
            <span className="blood-group-badge">{selectedDonor?.blood_group || 'O+'}</span>
          </div>
          <p className="section-help-text">
            Choose a donor profile to simulate candidate matching across the recipient pool.
          </p>

          <div className="form-group" style={{ marginBottom: '0.75rem' }}>
            <label>Available Donor Pool</label>
            <select
              value={selectedDonorId}
              onChange={e => setSelectedDonorId(e.target.value)}
              disabled={loading || donors.length === 0}
              className="donor-dropdown"
            >
              {donors.map(d => (
                <option key={d.id} value={d.id}>
                  {d.id} — Age {d.age}y ({d.gender}), Blood Group {d.blood_group} • Creatinine: {d.creatinine} mg/dL
                </option>
              ))}
            </select>
          </div>

          {selectedDonor && (
            <div className="donor-quick-stats-box">
              <div className="donor-stats-grid">
                <div>
                  <span className="d-lbl">Blood Group:</span>
                  <span className="risk-badge badge-ideal" style={{ fontSize: '0.75rem', marginLeft: '0.35rem' }}>
                    {selectedDonor.blood_group}
                  </span>
                </div>
                <div>
                  <span className="d-lbl">Age / Sex:</span>
                  <strong>{selectedDonor.age}y / {selectedDonor.gender}</strong>
                </div>
                <div>
                  <span className="d-lbl">Creatinine:</span>
                  <strong>{selectedDonor.creatinine} mg/dL</strong>
                </div>
                <div>
                  <span className="d-lbl">KDPI Percentile:</span>
                  <strong style={{ color: donorKdpiData.kdpiPercent <= 20 ? 'var(--risk-green)' : donorKdpiData.kdpiPercent > 85 ? 'var(--risk-red)' : 'var(--text-primary)' }}>
                    {donorKdpiData.kdpiPercent}% ({donorKdpiData.tier})
                  </strong>
                </div>
              </div>
              <div className="donor-hla-strip">
                <span className="d-lbl"><Dna size={12} style={{ display: 'inline', marginRight: 4 }} />HLA Typing:</span>
                <span className="donor-hla-alleles">
                  A({selectedDonor.hla_a1 || '—'}, {selectedDonor.hla_a2 || '—'}) • B({selectedDonor.hla_b1 || '—'}, {selectedDonor.hla_b2 || '—'}) • DR({selectedDonor.hla_dr1 || '—'}, {selectedDonor.hla_dr2 || '—'})
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Search & Filter Controls */}
        <div className="card matchmaker-filters-card" style={{ borderTop: '4px solid var(--accent-spruce)' }}>
          <h3 className="form-section-title">
            <Sliders size={18} style={{ color: 'var(--accent-spruce)' }} /> Matchmaking Criteria & Thresholds
          </h3>
          <p className="section-help-text">
            Filter waiting list candidates by immunological thresholds and sort priority.
          </p>

          <div className="form-group" style={{ marginBottom: '0.75rem' }}>
            <label>Search Recipient ID or Blood Group</label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                placeholder="Search candidate ID (e.g. R-20001) or Blood Type..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{ paddingLeft: '2.2rem' }}
              />
              <Search size={15} style={{ position: 'absolute', left: 10, top: 12, color: 'var(--text-muted)' }} />
            </div>
          </div>

          <div className="matchmaker-checkbox-row">
            <label className="filter-checkbox-label">
              <input
                type="checkbox"
                checked={filterAboOnly}
                onChange={e => setFilterAboOnly(e.target.checked)}
              />
              <span>ABO Compatible Only</span>
            </label>
            <label className="filter-checkbox-label">
              <input
                type="checkbox"
                checked={filterLowPraOnly}
                onChange={e => setFilterLowPraOnly(e.target.checked)}
              />
              <span>Low PRA (&lt; 20%) Only</span>
            </label>
            <label className="filter-checkbox-label">
              <input
                type="checkbox"
                checked={filterZeroHlaOnly}
                onChange={e => setFilterZeroHlaOnly(e.target.checked)}
              />
              <span>0-Mismatch HLA Only</span>
            </label>
          </div>

          <div className="form-group" style={{ marginTop: '0.65rem' }}>
            <label>Sort Allocation Priority By</label>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)}>
              <option value="match_score">⭐ Highest Match Quality Score (%)</option>
              <option value="hla">🧬 Lowest HLA Mismatch Count (0-Mismatch First)</option>
              <option value="pra">🛡️ Lowest PRA Sensitization (%)</option>
              <option value="epts">📈 Highest Post-Transplant Longevity (Lowest EPTS %)</option>
              <option value="age">👥 Closest Donor-Recipient Age Match</option>
            </select>
          </div>
        </div>
      </div>

      {/* Match Results Summary Bar */}
      <div className="matchmaker-summary-bar">
        <div className="summary-count-info">
          <span>Candidate Pool: <strong>{rankedRecipients.length}</strong> matching candidates for Donor <code>{selectedDonor?.id}</code></span>
        </div>
        <div className="summary-badge-group">
          <span className="risk-badge badge-ideal">
            Optimal Allocation: {rankedRecipients.filter(r => r.tierLevel === 'green').length}
          </span>
          <span className="risk-badge badge-acceptable">
            Standard: {rankedRecipients.filter(r => r.tierLevel === 'yellow').length}
          </span>
          <span className="risk-badge badge-high-risk">
            Review / High Risk: {rankedRecipients.filter(r => r.tierLevel === 'red').length}
          </span>
        </div>
      </div>

      {/* Candidate Ranking Table */}
      <div className="card matchmaker-table-card" style={{ padding: 0, overflow: 'hidden' }}>
        {rankedRecipients.length === 0 ? (
          <div className="empty-state" style={{ padding: '3.5rem 1.5rem' }}>
            <Users size={40} opacity={0.3} />
            <p className="empty-title">No Candidates Match Selected Criteria</p>
            <p className="empty-subtitle">
              Try unchecking "ABO Compatible Only" or clearing search filters to view the full waiting list.
            </p>
          </div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table matchmaker-table">
              <thead>
                <tr>
                  <th style={{ width: '60px' }}>Rank</th>
                  <th>Candidate</th>
                  <th>Blood Group</th>
                  <th>ABO Status</th>
                  <th>6-Antigen HLA</th>
                  <th>PRA Sensitization</th>
                  <th>KDPI vs EPTS</th>
                  <th>Match Quality %</th>
                  <th>Risk Tier</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rankedRecipients.map((item, index) => {
                  const r = item.recipient
                  const isTopRank = index === 0
                  const isExpanded = expandedRecipientId === r.id

                  return (
                    <React.Fragment key={r.id}>
                      <tr
                        className={`matchmaker-row ${isTopRank ? 'top-ranked-row' : ''} ${isExpanded ? 'expanded-row' : ''}`}
                        onClick={() => toggleExpand(r.id)}
                        style={{ cursor: 'pointer' }}
                      >
                        <td>
                          <div className="rank-badge-wrap">
                            <span className={`rank-number ${isTopRank ? 'rank-gold' : ''}`}>
                              #{index + 1}
                            </span>
                            {isTopRank && <Award size={14} className="rank-icon-gold" />}
                          </div>
                        </td>

                        <td>
                          <div className="candidate-id-group">
                            <strong>{r.id}</strong>
                            <span className="candidate-demog">
                              {r.age}y / {r.gender} • eGFR: {r.egfr || '—'}
                            </span>
                          </div>
                        </td>

                        <td>
                          <span className="blood-group-badge">
                            {r.blood_group}
                          </span>
                        </td>

                        <td>
                          {item.aboCompatible ? (
                            <span className="status-indicator-tag status-green">
                              <CheckCircle2 size={12} />
                              <span>Compatible</span>
                            </span>
                          ) : (
                            <span className="status-indicator-tag status-red">
                              <XCircle size={12} />
                              <span>Incompatible</span>
                            </span>
                          )}
                        </td>

                        <td>
                          <div className="hla-mismatch-cell">
                            <strong>{item.hlaMismatch} / 6</strong> <span className="cell-sub-unit">mis</span>
                            <span className="hla-status-pill">
                              {item.hlaMismatch === 0 ? '0-Mismatch (Best)' : item.hlaMismatch <= 2 ? 'Low Mismatch' : 'High Mismatch'}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className="pra-cell">
                            <strong>{r.pra}%</strong>
                            <span className={`pra-tier-pill ${item.praValue < 20 ? 'pra-low' : item.praValue >= 80 ? 'pra-high' : 'pra-mod'}`}>
                              {item.praValue < 20 ? 'Low' : item.praValue >= 80 ? 'Sensitized' : 'Moderate'}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className="longevity-cell">
                            <div className="longevity-compare-line">
                              <span>KDPI: {donorKdpiData.kdpiPercent}%</span>
                              <span>EPTS: {item.eptsData.eptsPercent}%</span>
                            </div>
                            <span className={`longevity-status-tag ${donorKdpiData.kdpiPercent <= 20 && item.eptsData.eptsPercent <= 20 ? 'tag-top20' : 'tag-std'}`}>
                              {donorKdpiData.kdpiPercent <= 20 && item.eptsData.eptsPercent <= 20 ? '⭐ UNOS Top 20% Match' : `Δ ${Math.abs(donorKdpiData.kdpiPercent - item.eptsData.eptsPercent).toFixed(0)}%`}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className="match-quality-meter">
                            <div className="quality-progress-track">
                              <div
                                className="quality-progress-fill"
                                style={{
                                  width: `${item.matchScore}%`,
                                  backgroundColor: item.matchScore >= 80 ? 'var(--risk-green)' : item.matchScore >= 60 ? 'var(--risk-amber)' : 'var(--risk-red)'
                                }}
                              />
                            </div>
                            <span className="match-score-text">{item.matchScore}%</span>
                          </div>
                        </td>

                        <td>
                          <span className={`risk-badge ${item.tierLevel === 'green' ? 'badge-ideal' : item.tierLevel === 'yellow' ? 'badge-acceptable' : 'badge-high-risk'}`} style={{ fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                            {item.tierLabel}
                          </span>
                        </td>

                        <td style={{ textAlign: 'right' }} onClick={e => e.stopPropagation()}>
                          <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setExplainingCandidate(item)}
                              title="Why this candidate? View score breakdown, positive & review factors, rules status, ML risk, and RAG evidence"
                              style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                            >
                              <HelpCircle size={13} style={{ color: 'var(--primary)' }} /> Why this match?
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleLaunchAssessment(r)}
                              title="Launch Comprehensive Multi-Agent Assessment for this Pair"
                              style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem', whiteSpace: 'nowrap' }}
                            >
                              Assess Match <ChevronRight size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Breakdown Drawer */}
                      {isExpanded && (
                        <tr className="breakdown-expanded-row">
                          <td colSpan={10}>
                            <div className="match-breakdown-box">
                              <div className="breakdown-header">
                                <div>
                                  <h4 style={{ fontSize: '0.9rem', fontWeight: 700 }}>
                                    Match Quality Analysis Breakdown for Pair: <code>{selectedDonor.id}</code> ➔ <code>{r.id}</code>
                                  </h4>
                                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                    Multi-parametric calculation factoring Isohemagglutinins, 6-antigen HLA typing, PRA panel antibodies, and UNOS longevity mapping.
                                  </span>
                                </div>
                                <div className="breakdown-final-score">
                                  <span className="score-lbl">Composite Score:</span>
                                  <span className="score-val">{item.matchScore}%</span>
                                </div>
                              </div>

                              <div className="breakdown-metrics-grid">
                                <div className="breakdown-item">
                                  <span className="b-lbl">1. ABO Isohemagglutinin Status:</span>
                                  <strong className={item.aboCompatible ? 'text-green' : 'text-red'}>
                                    {item.aboCompatible ? `Compatible (${selectedDonor.blood_group} ➔ ${r.blood_group}) (+30 pts)` : `Incompatible (-45 pts)`}
                                  </strong>
                                </div>

                                <div className="breakdown-item">
                                  <span className="b-lbl">2. HLA 6-Antigen Loci Matching:</span>
                                  <strong>
                                    {item.hlaMismatch}/6 Loci Mismatch ({item.scoreBreakdown.hla >= 0 ? `+${item.scoreBreakdown.hla}` : item.scoreBreakdown.hla} pts)
                                  </strong>
                                  <div className="matched-loci-chips">
                                    {item.hlaMatchedLoci.length > 0 ? (
                                      item.hlaMatchedLoci.map((loc, i) => (
                                        <span key={i} className="mini-chip locus-chip">Matched {loc}</span>
                                      ))
                                    ) : (
                                      <span className="mini-chip" style={{ color: 'var(--text-muted)' }}>No exact locus match</span>
                                    )}
                                  </div>
                                </div>

                                <div className="breakdown-item">
                                  <span className="b-lbl">3. PRA Sensitization:</span>
                                  <strong>
                                    {r.pra}% Panel Reactive Antibodies ({item.scoreBreakdown.pra >= 0 ? `+${item.scoreBreakdown.pra}` : item.scoreBreakdown.pra} pts)
                                  </strong>
                                </div>

                                <div className="breakdown-item">
                                  <span className="b-lbl">4. KDPI ({donorKdpiData.kdpiPercent}%) vs EPTS ({item.eptsData.eptsPercent}%):</span>
                                  <strong>
                                    {item.scoreBreakdown.longevity >= 0 ? `+${item.scoreBreakdown.longevity}` : item.scoreBreakdown.longevity} pts Longevity Harmony
                                  </strong>
                                </div>
                              </div>

                              <div className="breakdown-footer-bar">
                                <div className="breakdown-disclaimer-note">
                                  <Info size={13} />
                                  <span>Synthetic research simulation. Click "Why this match?" for full score breakdown &amp; guideline evidence.</span>
                                </div>
                                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => setExplainingCandidate(item)}
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                                  >
                                    <HelpCircle size={13} style={{ color: 'var(--primary)' }} /> Why this match?
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => handleLaunchAssessment(r)}
                                  >
                                    Open Assessment for {r.id} <ArrowRight size={13} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Match Explanation Modal / Why this candidate? */}
      {explainingCandidate && (
        <MatchExplanationModal
          isOpen={Boolean(explainingCandidate)}
          onClose={() => setExplainingCandidate(null)}
          donor={selectedDonor}
          recipient={explainingCandidate.recipient}
          matchData={explainingCandidate}
          navigate={navigate}
          setLastResult={setLastResult}
        />
      )}
    </div>
  )
}
