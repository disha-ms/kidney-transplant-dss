import React, { useState, useMemo } from 'react'
import { Heart, Activity, Calculator, ShieldCheck, AlertTriangle, ShieldAlert, Sparkles, RefreshCw, Info } from 'lucide-react'
import { calculateKDPI } from '../utils/calculators'

export default function KDPICalculatorCard({ initialDonor = null, onKdpiCalculated = null }) {
  const [params, setParams] = useState({
    age: initialDonor?.age || 35,
    height: 172,
    weight: 74,
    isAfricanAmerican: false,
    hypertension: initialDonor?.hypertension || false,
    diabetes: initialDonor?.diabetes || false,
    causeOfDeath: 'Other',
    creatinine: initialDonor?.creatinine || 0.9,
    hcv: false,
    dcd: false,
  })

  const setP = (k, v) => setParams(prev => ({ ...prev, [k]: v }))

  // Calculate live KDPI
  const result = useMemo(() => {
    const res = calculateKDPI(params)
    if (onKdpiCalculated) {
      onKdpiCalculated(res)
    }
    return res
  }, [params, onKdpiCalculated])

  const setPreset = (preset) => {
    if (preset === 'ideal') {
      setParams({
        age: 24, height: 178, weight: 72, isAfricanAmerican: false,
        hypertension: false, diabetes: false, causeOfDeath: 'Trauma',
        creatinine: 0.8, hcv: false, dcd: false,
      })
    } else if (preset === 'standard') {
      setParams({
        age: 46, height: 168, weight: 78, isAfricanAmerican: false,
        hypertension: false, diabetes: false, causeOfDeath: 'Anoxia',
        creatinine: 1.0, hcv: false, dcd: false,
      })
    } else if (preset === 'high') {
      setParams({
        age: 64, height: 165, weight: 85, isAfricanAmerican: true,
        hypertension: true, diabetes: true, causeOfDeath: 'CVA',
        creatinine: 1.8, hcv: false, dcd: true,
      })
    }
  }

  return (
    <div className="medical-card kdpi-card">
      {/* Header */}
      <div className="card-header-bar donor-accent">
        <div className="card-title-group">
          <div className="card-icon-bubble donor-bubble">
            <Calculator size={18} />
          </div>
          <div>
            <div className="card-subtitle-tag">OPTN / UNOS ALLOCATION METRIC • RESEARCH & EDUCATIONAL USE</div>
            <h4 className="card-main-title">KDPI Calculator (Kidney Donor Profile Index)</h4>
          </div>
        </div>
        <div className="card-header-actions">
          <span className="blood-group-badge">Raw KDRI: {result.kdriRaw}</span>
        </div>
      </div>

      <div className="medical-card-body">
        {/* Preset Quick-Buttons */}
        <div className="calculator-presets-bar">
          <span className="presets-label">Preset Scenarios:</span>
          <button type="button" className="preset-pill-btn" onClick={() => setPreset('ideal')}>
            ⭐ Ideal Donor (24yo)
          </button>
          <button type="button" className="preset-pill-btn" onClick={() => setPreset('standard')}>
            Standard (46yo)
          </button>
          <button type="button" className="preset-pill-btn" onClick={() => setPreset('high')}>
            High Risk ECD (64yo)
          </button>
        </div>

        {/* Input Parameters Grid */}
        <div className="calc-form-grid">
          <div className="form-group">
            <label>Donor Age (Years): <strong>{params.age}</strong></label>
            <input
              type="number"
              min={1}
              max={100}
              value={params.age}
              onChange={e => setP('age', Number(e.target.value))}
            />
          </div>

          <div className="form-group">
            <label>Serum Creatinine (mg/dL): <strong>{params.creatinine}</strong></label>
            <input
              type="number"
              step="0.1"
              min={0.1}
              max={15}
              value={params.creatinine}
              onChange={e => setP('creatinine', Number(e.target.value))}
            />
          </div>

          <div className="form-group">
            <label>Height (cm): <strong>{params.height}</strong></label>
            <input
              type="number"
              min={50}
              max={230}
              value={params.height}
              onChange={e => setP('height', Number(e.target.value))}
            />
          </div>

          <div className="form-group">
            <label>Weight (kg): <strong>{params.weight}</strong></label>
            <input
              type="number"
              min={20}
              max={250}
              value={params.weight}
              onChange={e => setP('weight', Number(e.target.value))}
            />
          </div>

          <div className="form-group">
            <label>Cause of Death</label>
            <select
              value={params.causeOfDeath}
              onChange={e => setP('causeOfDeath', e.target.value)}
            >
              <option value="Other">Head Trauma / Other</option>
              <option value="CVA">CVA / Stroke (Cerebrovascular)</option>
              <option value="Anoxia">Anoxia / Cardiac Arrest</option>
            </select>
          </div>

          <div className="form-group checkbox-group" style={{ marginTop: '1.25rem' }}>
            <input
              type="checkbox"
              id="kdpi_aa"
              checked={params.isAfricanAmerican}
              onChange={e => setP('isAfricanAmerican', e.target.checked)}
            />
            <label htmlFor="kdpi_aa">African American Race</label>
          </div>

          <div className="form-group checkbox-group">
            <input
              type="checkbox"
              id="kdpi_htn"
              checked={params.hypertension}
              onChange={e => setP('hypertension', e.target.checked)}
            />
            <label htmlFor="kdpi_htn">History of Hypertension</label>
          </div>

          <div className="form-group checkbox-group">
            <input
              type="checkbox"
              id="kdpi_dm"
              checked={params.diabetes}
              onChange={e => setP('diabetes', e.target.checked)}
            />
            <label htmlFor="kdpi_dm">History of Diabetes</label>
          </div>

          <div className="form-group checkbox-group">
            <input
              type="checkbox"
              id="kdpi_dcd"
              checked={params.dcd}
              onChange={e => setP('dcd', e.target.checked)}
            />
            <label htmlFor="kdpi_dcd">DCD Donor (Circulatory Death)</label>
          </div>

          <div className="form-group checkbox-group">
            <input
              type="checkbox"
              id="kdpi_hcv"
              checked={params.hcv}
              onChange={e => setP('hcv', e.target.checked)}
            />
            <label htmlFor="kdpi_hcv">HCV Positive</label>
          </div>
        </div>

        {/* Calculated Result Display Block */}
        <div className={`calc-result-box level-${result.riskLevel}`}>
          <div className="calc-result-top">
            <div>
              <span className="calc-result-tag">CALCULATED DONOR PROFILE PERCENTILE</span>
              <div className="calc-result-main-number">
                {result.kdpiPercent}% <span className="calc-percentile-sub">KDPI</span>
              </div>
              <div className="calc-tier-badge">{result.tier}</div>
            </div>
            <div className="calc-raw-stat">
              <span className="raw-lbl">Raw KDRI</span>
              <span className="raw-val">{result.kdriRaw}</span>
            </div>
          </div>

          {/* 4-Zone KDPI Gauge */}
          <div className="kdpi-gauge-track-wrap">
            <div className="kdpi-gauge-labels">
              <span className="text-green">0-20% Top Quality</span>
              <span className="text-green">20-50% Favorable</span>
              <span className="text-yellow">50-85% Moderate</span>
              <span className="text-red">85-100% ECD High</span>
            </div>
            <div className="kdpi-gauge-bar">
              <div className="kdpi-seg seg-top20" />
              <div className="kdpi-seg seg-mid" />
              <div className="kdpi-seg seg-mod" />
              <div className="kdpi-seg seg-high" />

              <div
                className={`gauge-needle needle-${result.riskLevel}`}
                style={{ left: `${Math.min(100, Math.max(0, result.kdpiPercent))}%` }}
              >
                <div className="needle-pin" />
                <div className="needle-tooltip">{result.kdpiPercent}%</div>
              </div>
            </div>
          </div>

          <p className="calc-recommendation-text">
            <strong>Clinical Interpretation:</strong> {result.recommendation}
          </p>
        </div>
      </div>
    </div>
  )
}
