import React, { useState, useMemo } from 'react'
import {
  ShieldAlert, Activity, CheckCircle2, AlertTriangle, AlertCircle,
  FlaskConical, RefreshCw, Info, ArrowRightLeft, Sparkles, BookOpen, Plus, Trash2
} from 'lucide-react'

// Standard HLA Loci options for selection
const HLA_A_OPTIONS  = ['A1', 'A2', 'A3', 'A11', 'A23', 'A24', 'A28', 'A29', 'A30', 'A31', 'A32', 'A33', 'A68']
const HLA_B_OPTIONS  = ['B7', 'B8', 'B13', 'B14', 'B18', 'B27', 'B35', 'B38', 'B39', 'B44', 'B51', 'B52', 'B57', 'B60', 'B62']
const HLA_DR_OPTIONS = ['DR1', 'DR3', 'DR4', 'DR7', 'DR8', 'DR9', 'DR11', 'DR12', 'DR13', 'DR14', 'DR15', 'DR17', 'DR18']
const HLA_DQ_OPTIONS = ['DQ2', 'DQ3', 'DQ4', 'DQ5', 'DQ6', 'DQ7', 'DQ8', 'DQ9']

export default function VirtualCrossmatchPage({ lastResult = null }) {
  // Donor HLA antigens typing state
  const [donorHla, setDonorHla] = useState({
    a1: lastResult?.donor?.hla_a1 || 'A2',
    a2: lastResult?.donor?.hla_a2 || 'A3',
    b1: lastResult?.donor?.hla_b1 || 'B7',
    b2: lastResult?.donor?.hla_b2 || 'B8',
    dr1: lastResult?.donor?.hla_dr1 || 'DR1',
    dr2: lastResult?.donor?.hla_dr2 || 'DR3',
    dq1: 'DQ2',
    dq2: 'DQ6'
  })

  // Recipient Specific Anti-HLA Antibodies with MFI (Mean Fluorescence Intensity)
  const [recipientAntibodies, setRecipientAntibodies] = useState([
    { id: 1, antigen: 'B44', mfi: 2400 },
    { id: 2, antigen: 'DR7', mfi: 8500 }
  ])

  // Custom antibody entry state
  const [newAntigen, setNewAntigen] = useState('A2')
  const [newMfi, setNewMfi]         = useState(1500)

  // Presets
  const setPreset = (preset) => {
    if (preset === 'negative') {
      setDonorHla({ a1: 'A1', a2: 'A2', b1: 'B7', b2: 'B8', dr1: 'DR1', dr2: 'DR3', dq1: 'DQ2', dq2: 'DQ6' })
      setRecipientAntibodies([
        { id: 1, antigen: 'A24', mfi: 450 },
        { id: 2, antigen: 'B27', mfi: 600 }
      ])
    } else if (preset === 'borderline') {
      setDonorHla({ a1: 'A2', a2: 'A11', b1: 'B7', b2: 'B44', dr1: 'DR1', dr2: 'DR7', dq1: 'DQ2', dq2: 'DQ6' })
      setRecipientAntibodies([
        { id: 1, antigen: 'B44', mfi: 2400 },
        { id: 2, antigen: 'DR4', mfi: 1200 }
      ])
    } else if (preset === 'positive') {
      setDonorHla({ a1: 'A2', a2: 'A24', b1: 'B35', b2: 'B51', dr1: 'DR7', dr2: 'DR11', dq1: 'DQ2', dq2: 'DQ7' })
      setRecipientAntibodies([
        { id: 1, antigen: 'A2', mfi: 9800 },
        { id: 2, antigen: 'DR7', mfi: 12500 },
        { id: 3, antigen: 'B35', mfi: 4200 }
      ])
    }
  }

  // Load from active case if available
  const loadFromActiveCase = () => {
    if (lastResult?.donor) {
      setDonorHla({
        a1: lastResult.donor.hla_a1 || 'A2',
        a2: lastResult.donor.hla_a2 || 'A3',
        b1: lastResult.donor.hla_b1 || 'B7',
        b2: lastResult.donor.hla_b2 || 'B8',
        dr1: lastResult.donor.hla_dr1 || 'DR1',
        dr2: lastResult.donor.hla_dr2 || 'DR3',
        dq1: 'DQ2',
        dq2: 'DQ6'
      })
    }
  }

  // Add antibody entry
  const addAntibody = () => {
    if (!newAntigen) return
    setRecipientAntibodies(prev => [
      ...prev,
      { id: Date.now(), antigen: newAntigen, mfi: Number(newMfi) || 0 }
    ])
  }

  // Remove antibody entry
  const removeAntibody = (id) => {
    setRecipientAntibodies(prev => prev.filter(ab => ab.id !== id))
  }

  // Update antibody MFI
  const updateMfi = (id, mfiVal) => {
    setRecipientAntibodies(prev => prev.map(ab => ab.id === id ? { ...ab, mfi: Number(mfiVal) || 0 } : ab))
  }

  // ── VIRTUAL CROSSMATCH CALCULATION LOGIC ───────────────────────
  const simulationResult = useMemo(() => {
    const donorAntigensList = Object.values(donorHla).filter(Boolean)
    
    // Identify Donor-Specific Antibodies (DSAs)
    const detectedDsas = []
    recipientAntibodies.forEach(ab => {
      if (donorAntigensList.includes(ab.antigen)) {
        let riskCategory = 'Low'
        if (ab.mfi >= 6000) riskCategory = 'High'
        else if (ab.mfi >= 3000) riskCategory = 'Moderate'
        else if (ab.mfi >= 1000) riskCategory = 'Borderline'

        detectedDsas.push({
          antigen: ab.antigen,
          mfi: ab.mfi,
          riskCategory
        })
      }
    })

    const maxMfi = detectedDsas.length > 0 ? Math.max(...detectedDsas.map(d => d.mfi)) : 0
    const totalDsaCount = detectedDsas.length

    // Determine Virtual Crossmatch Outcome
    let outcome = 'NEGATIVE'
    let riskLevel = 'green' // 'green' | 'yellow' | 'red'
    let summaryText = ''
    let recommendations = []

    if (totalDsaCount === 0 || maxMfi < 1000) {
      outcome = 'NEGATIVE VIRTUAL CROSSMATCH (vXM Negative)'
      riskLevel = 'green'
      summaryText = 'No significant Donor-Specific Antibodies (DSA) detected against donor HLA loci.'
      recommendations = [
        'Proceed with standard pre-transplant physical crossmatch (FCXM/CDC) confirmation.',
        'Standard baseline triple-drug immunosuppressive therapy expected.',
        'Low risk of hyperacute or acute antibody-mediated rejection (ABMR).'
      ]
    } else if (maxMfi < 3000) {
      outcome = 'WEAK / BORDERLINE VIRTUAL CROSSMATCH'
      riskLevel = 'yellow'
      summaryText = `Detected ${totalDsaCount} weak Donor-Specific Antibody (max MFI: ${maxMfi}). Borderline flow crossmatch risk.`
      recommendations = [
        'Mandatory physical Flow Cytometry Crossmatch (FCXM) testing prior to final acceptance.',
        'Consider induction therapy with T-cell depleting agents or IL-2 receptor antagonists.',
        'Monitor post-transplant donor-specific antibody titers and serum creatinine closely.'
      ]
    } else if (maxMfi < 6000) {
      outcome = 'MODERATE POSITIVE VIRTUAL CROSSMATCH'
      riskLevel = 'yellow'
      summaryText = `Detected ${totalDsaCount} moderate-strength DSA(s) (max MFI: ${maxMfi}). High probability of positive Flow Cytometry Crossmatch (FCXM).`
      recommendations = [
        'Requires multidisciplinary review by transplant nephrology and histocompatibility director.',
        'Desensitization evaluation (Plasmapheresis / IVIG / Rituximab protocol) recommended.',
        'Increased surveillance for early acute antibody-mediated rejection (ABMR).'
      ]
    } else {
      outcome = 'STRONG POSITIVE VIRTUAL CROSSMATCH (vXM Positive)'
      riskLevel = 'red'
      summaryText = `Detected ${totalDsaCount} strong DSA(s) with high MFI (max MFI: ${maxMfi}). High risk of positive CDC hyperacute rejection.`
      recommendations = [
        'High immunologic risk / Contraindication for standard allocation without desensitization.',
        'Requires intensive pre-transplant desensitization protocol or allocation re-matching.',
        'High risk of hyperacute or severe early graft dysfunction.'
      ]
    }

    return {
      donorAntigensList,
      detectedDsas,
      maxMfi,
      totalDsaCount,
      outcome,
      riskLevel,
      summaryText,
      recommendations
    }
  }, [donorHla, recipientAntibodies])

  return (
    <div className="virtual-xm-container">
      {/* Header */}
      <div className="header-container">
        <div>
          <div className="section-eyebrow-tag">
            <Sparkles size={13} />
            <span>HISTOCOMPATIBILITY & HLA IMMUNOLOGY SIMULATOR</span>
          </div>
          <h2 className="page-title">Virtual Crossmatch (vXM) Simulator</h2>
          <p className="page-subtitle">
            Simulate donor HLA antigen matching against recipient anti-HLA antibody profiles and MFI thresholds
          </p>
        </div>
      </div>

      {/* Research & Educational Disclaimer Banner */}
      <div className="info-notice" style={{ background: 'var(--risk-yellow-bg)', borderColor: 'var(--risk-yellow-border)', color: 'var(--accent-amber)', marginBottom: '1.5rem' }}>
        <FlaskConical size={18} style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
        <div>
          <strong>RESEARCH & EDUCATIONAL SIMULATOR ONLY:</strong> Virtual crossmatching (vXM) estimates immunologic compatibility based on Luminex Single Antigen Bead (SAB) MFI values. In clinical practice, all virtual crossmatch predictions must be confirmed with physical Flow Cytometry (FCXM) or Complement-Dependent Cytotoxicity (CDC) crossmatches performed by an accredited histocompatibility laboratory.
        </div>
      </div>

      {/* Presets and Controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Preset Scenarios:</span>
          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }} onClick={() => setPreset('negative')}>
            🟢 Negative Crossmatch (Low MFI)
          </button>
          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }} onClick={() => setPreset('borderline')}>
            🟡 Borderline DSA (MFI ~2,400)
          </button>
          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }} onClick={() => setPreset('positive')}>
            🔴 Strong Positive vXM (MFI &gt;9,000)
          </button>
        </div>
        {lastResult?.donor && (
          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.8rem' }} onClick={loadFromActiveCase}>
            <RefreshCw size={13} /> Load Donor from Active Case
          </button>
        )}
      </div>

      {/* Main Grid: Donor HLA + Recipient Antibodies */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        
        {/* Donor HLA Antigens Card */}
        <div className="card" style={{ borderTop: '4px solid var(--accent-cyan)' }}>
          <h3 className="form-section-title">
            <ArrowRightLeft size={18} style={{ color: 'var(--accent-cyan)' }} /> Donor HLA Antigens Profile
          </h3>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
            Specify donor HLA Class I (A, B, C) and Class II (DR, DQ) antigen loci.
          </p>

          <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="form-group">
              <label>HLA-A (Allele 1)</label>
              <select value={donorHla.a1} onChange={e => setDonorHla(p => ({ ...p, a1: e.target.value }))}>
                {HLA_A_OPTIONS.map(a => <option key={a}>{a}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>HLA-A (Allele 2)</label>
              <select value={donorHla.a2} onChange={e => setDonorHla(p => ({ ...p, a2: e.target.value }))}>
                {HLA_A_OPTIONS.map(a => <option key={a}>{a}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>HLA-B (Allele 1)</label>
              <select value={donorHla.b1} onChange={e => setDonorHla(p => ({ ...p, b1: e.target.value }))}>
                {HLA_B_OPTIONS.map(b => <option key={b}>{b}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>HLA-B (Allele 2)</label>
              <select value={donorHla.b2} onChange={e => setDonorHla(p => ({ ...p, b2: e.target.value }))}>
                {HLA_B_OPTIONS.map(b => <option key={b}>{b}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>HLA-DR (Allele 1)</label>
              <select value={donorHla.dr1} onChange={e => setDonorHla(p => ({ ...p, dr1: e.target.value }))}>
                {HLA_DR_OPTIONS.map(dr => <option key={dr}>{dr}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>HLA-DR (Allele 2)</label>
              <select value={donorHla.dr2} onChange={e => setDonorHla(p => ({ ...p, dr2: e.target.value }))}>
                {HLA_DR_OPTIONS.map(dr => <option key={dr}>{dr}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>HLA-DQ (Allele 1)</label>
              <select value={donorHla.dq1} onChange={e => setDonorHla(p => ({ ...p, dq1: e.target.value }))}>
                {HLA_DQ_OPTIONS.map(dq => <option key={dq}>{dq}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>HLA-DQ (Allele 2)</label>
              <select value={donorHla.dq2} onChange={e => setDonorHla(p => ({ ...p, dq2: e.target.value }))}>
                {HLA_DQ_OPTIONS.map(dq => <option key={dq}>{dq}</option>)}
              </select>
            </div>
          </div>

          <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'var(--primary-dim)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.25rem' }}>Active Donor Antigen Set:</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {simulationResult.donorAntigensList.map((ag, i) => (
                <span key={i} className="risk-badge badge-ideal" style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}>
                  {ag}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Recipient Antibodies & MFI Card */}
        <div className="card" style={{ borderTop: '4px solid var(--secondary)' }}>
          <h3 className="form-section-title">
            <Activity size={18} style={{ color: 'var(--secondary)' }} /> Recipient Anti-HLA Antibody Panel (Luminex MFI)
          </h3>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
            Enter recipient anti-HLA antibodies and their Mean Fluorescence Intensity (MFI) values.
          </p>

          {/* Add New Antibody Form */}
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 120 }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, display: 'block', marginBottom: 2 }}>Target Antigen</label>
              <select value={newAntigen} onChange={e => setNewAntigen(e.target.value)} style={{ padding: '0.4rem 0.6rem', fontSize: '0.82rem' }}>
                {[...HLA_A_OPTIONS, ...HLA_B_OPTIONS, ...HLA_DR_OPTIONS, ...HLA_DQ_OPTIONS].map(opt => (
                  <option key={opt}>{opt}</option>
                ))}
              </select>
            </div>
            <div style={{ flex: 1, minWidth: 120 }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, display: 'block', marginBottom: 2 }}>Luminex MFI</label>
              <input
                type="number"
                step="100"
                min={0}
                max={25000}
                value={newMfi}
                onChange={e => setNewMfi(e.target.value)}
                style={{ padding: '0.4rem 0.6rem', fontSize: '0.82rem' }}
              />
            </div>
            <button type="button" className="btn btn-primary" onClick={addAntibody} style={{ padding: '0.45rem 0.85rem', fontSize: '0.82rem' }}>
              <Plus size={14} /> Add Antibody
            </button>
          </div>

          {/* Table of Antibodies */}
          {recipientAntibodies.length === 0 ? (
            <div style={{ textTransform: 'none', padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
              No anti-HLA antibodies present in candidate serum.
            </div>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Target Anti-HLA</th>
                    <th>MFI Value</th>
                    <th>MFI Threshold Category</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recipientAntibodies.map((ab) => {
                    const isDsa = simulationResult.donorAntigensList.includes(ab.antigen)
                    return (
                      <tr key={ab.id} style={{ background: isDsa ? 'var(--risk-red-bg)' : 'transparent' }}>
                        <td>
                          <strong>Anti-{ab.antigen}</strong>
                          {isDsa && <span style={{ marginLeft: '0.4rem', fontSize: '0.7rem', color: 'var(--risk-red)', fontWeight: 700 }}>[DSA]</span>}
                        </td>
                        <td>
                          <input
                            type="number"
                            step="100"
                            min={0}
                            max={25000}
                            value={ab.mfi}
                            onChange={e => updateMfi(ab.id, e.target.value)}
                            style={{ width: '100px', padding: '0.25rem 0.5rem', fontSize: '0.82rem' }}
                          />
                        </td>
                        <td>
                          <span className={`risk-badge ${ab.mfi >= 6000 ? 'badge-high-risk' : ab.mfi >= 3000 ? 'badge-acceptable' : ab.mfi >= 1000 ? 'badge-acceptable' : 'badge-ideal'}`} style={{ fontSize: '0.72rem' }}>
                            {ab.mfi >= 6000 ? 'High (>6,000)' : ab.mfi >= 3000 ? 'Moderate (3-6k)' : ab.mfi >= 1000 ? 'Low (1-3k)' : 'Negative (<1k)'}
                          </span>
                        </td>
                        <td>
                          <button type="button" className="btn-link" style={{ color: 'var(--risk-red)' }} onClick={() => removeAntibody(ab.id)}>
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Virtual Crossmatch Calculated Outcome Card */}
      <div className={`calc-result-box level-${simulationResult.riskLevel}`} style={{ marginBottom: '2rem' }}>
        <div className="calc-result-top">
          <div>
            <span className="calc-result-tag">SIMULATED VIRTUAL CROSSMATCH OUTCOME</span>
            <div className="calc-result-main-number" style={{ fontSize: '1.6rem', marginTop: '0.25rem' }}>
              {simulationResult.outcome}
            </div>
            <div className="calc-tier-badge" style={{ marginTop: '0.5rem' }}>
              DSAs Identified: {simulationResult.totalDsaCount} | Max MFI: {simulationResult.maxMfi}
            </div>
          </div>
          <div className="calc-raw-stat">
            <span className="raw-lbl">DSA Count</span>
            <span className="raw-val">{simulationResult.totalDsaCount}</span>
          </div>
        </div>

        {/* Breakdown of Identified DSAs */}
        {simulationResult.detectedDsas.length > 0 && (
          <div style={{ marginTop: '1rem', padding: '0.85rem', background: 'var(--bg-card)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
            <h4 style={{ fontSize: '0.9rem', marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Identified Donor-Specific Antibodies (DSAs):</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {simulationResult.detectedDsas.map((dsa, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0.35rem 0.6rem', background: 'var(--bg-tertiary)', borderRadius: 6 }}>
                  <span>Target Antigen: <strong>HLA-{dsa.antigen}</strong></span>
                  <span>MFI: <strong>{dsa.mfi}</strong></span>
                  <span className={`risk-badge ${dsa.riskCategory === 'High' ? 'badge-high-risk' : dsa.riskCategory === 'Moderate' ? 'badge-acceptable' : 'badge-ideal'}`} style={{ fontSize: '0.7rem' }}>
                    {dsa.riskCategory} Risk DSA
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="calc-recommendation-text" style={{ marginTop: '1rem' }}>
          <strong>Clinical Risk Summary:</strong> {simulationResult.summaryText}
        </p>

        {/* Recommendations */}
        <div style={{ marginTop: '1rem' }}>
          <h5 style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.4rem' }}>Recommended Immunologic Management:</h5>
          <ul style={{ paddingLeft: '1.25rem', fontSize: '0.82rem', lineHeight: 1.5 }}>
            {simulationResult.recommendations.map((rec, idx) => (
              <li key={idx} style={{ marginBottom: '0.2rem' }}>{rec}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Clinical Guidance Reference Card */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <BookOpen size={18} style={{ color: 'var(--primary)' }} />
          <h3 style={{ fontSize: '1.15rem' }}>Virtual Crossmatch (vXM) MFI Threshold Guidance</h3>
        </div>

        <div className="arch-blocks">
          <div className="arch-block" style={{ borderTopColor: 'var(--risk-green)' }}>
            <h4 style={{ color: 'var(--risk-green)' }}>1. Baseline (&lt; 1,000 MFI)</h4>
            <ul className="arch-points">
              <li>Negligible antibody level against donor HLA antigens.</li>
              <li>Virtual crossmatch is negative; standard physical crossmatch expected negative.</li>
            </ul>
          </div>

          <div className="arch-block" style={{ borderTopColor: 'var(--risk-amber)' }}>
            <h4 style={{ color: 'var(--risk-amber)' }}>2. Low / Moderate (1,000 – 5,000 MFI)</h4>
            <ul className="arch-points">
              <li>Weak-to-moderate donor-specific antibody detected.</li>
              <li>May yield a positive Flow Cytometry Crossmatch (FCXM), but CDC crossmatch is often negative.</li>
            </ul>
          </div>

          <div className="arch-block" style={{ borderTopColor: 'var(--risk-red)' }}>
            <h4 style={{ color: 'var(--risk-red)' }}>3. High Risk (&gt; 6,000 MFI)</h4>
            <ul className="arch-points">
              <li>Strong donor-specific antibody present in candidate serum.</li>
              <li>High risk of positive CDC crossmatch and hyperacute/acute antibody-mediated rejection.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
