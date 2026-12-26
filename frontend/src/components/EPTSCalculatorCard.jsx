import React, { useState, useMemo } from 'react'
import { Users, Activity, Calculator, ShieldCheck, AlertTriangle, ShieldAlert, Sparkles, RefreshCw, Clock } from 'lucide-react'
import { calculateEPTS } from '../utils/calculators'

export default function EPTSCalculatorCard({ initialRecipient = null, onEptsCalculated = null }) {
  const [params, setParams] = useState({
    age: initialRecipient?.age || 42,
    diabetes: initialRecipient?.diabetes || false,
    priorOrganTransplant: false,
    yearsOnDialysis: 1.5,
  })

  const setP = (k, v) => setParams(prev => ({ ...prev, [k]: v }))

  // Calculate live EPTS
  const result = useMemo(() => {
    const res = calculateEPTS(params)
    if (onEptsCalculated) {
      onEptsCalculated(res)
    }
    return res
  }, [params, onEptsCalculated])

  const setPreset = (preset) => {
    if (preset === 'young') {
      setParams({
        age: 28, diabetes: false, priorOrganTransplant: false, yearsOnDialysis: 0.5,
      })
    } else if (preset === 'standard') {
      setParams({
        age: 50, diabetes: false, priorOrganTransplant: false, yearsOnDialysis: 3.0,
      })
    } else if (preset === 'high') {
      setParams({
        age: 68, diabetes: true, priorOrganTransplant: true, yearsOnDialysis: 7.0,
      })
    }
  }

  return (
    <div className="medical-card epts-card">
      {/* Header */}
      <div className="card-header-bar recipient-accent">
        <div className="card-title-group">
          <div className="card-icon-bubble recipient-bubble">
            <Calculator size={18} />
          </div>
          <div>
            <div className="card-subtitle-tag">OPTN / UNOS LONGEVITY METRIC • RESEARCH & EDUCATIONAL USE</div>
            <h4 className="card-main-title">EPTS Calculator (Estimated Post-Transplant Survival)</h4>
          </div>
        </div>
        <div className="card-header-actions">
          <span className="blood-group-badge">Raw EPTS: {result.rawEpts}</span>
        </div>
      </div>

      <div className="medical-card-body">
        {/* Preset Quick-Buttons */}
        <div className="calculator-presets-bar">
          <span className="presets-label">Preset Candidates:</span>
          <button type="button" className="preset-pill-btn" onClick={() => setPreset('young')}>
            ⭐ Top 20% Candidate (28yo)
          </button>
          <button type="button" className="preset-pill-btn" onClick={() => setPreset('standard')}>
            Standard (50yo)
          </button>
          <button type="button" className="preset-pill-btn" onClick={() => setPreset('high')}>
            Senior / Diabetes (68yo)
          </button>
        </div>

        {/* Input Parameters Grid */}
        <div className="calc-form-grid">
          <div className="form-group">
            <label>Candidate Age (Years): <strong>{params.age}</strong></label>
            <input
              type="number"
              min={1}
              max={100}
              value={params.age}
              onChange={e => setP('age', Number(e.target.value))}
            />
          </div>

          <div className="form-group">
            <label>Duration on Dialysis (Years): <strong>{params.yearsOnDialysis}</strong></label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={30}
              value={params.yearsOnDialysis}
              onChange={e => setP('yearsOnDialysis', Number(e.target.value))}
            />
          </div>

          <div className="form-group checkbox-group" style={{ marginTop: '1.25rem' }}>
            <input
              type="checkbox"
              id="epts_dm"
              checked={params.diabetes}
              onChange={e => setP('diabetes', e.target.checked)}
            />
            <label htmlFor="epts_dm">Current Diagnosis of Diabetes</label>
          </div>

          <div className="form-group checkbox-group" style={{ marginTop: '1.25rem' }}>
            <input
              type="checkbox"
              id="epts_prior"
              checked={params.priorOrganTransplant}
              onChange={e => setP('priorOrganTransplant', e.target.checked)}
            />
            <label htmlFor="epts_prior">Previous Solid Organ Transplant</label>
          </div>
        </div>

        {/* Calculated Result Display Block */}
        <div className={`calc-result-box level-${result.riskLevel}`}>
          <div className="calc-result-top">
            <div>
              <span className="calc-result-tag">ESTIMATED RECIPIENT SURVIVAL PERCENTILE</span>
              <div className="calc-result-main-number">
                {result.eptsPercent}% <span className="calc-percentile-sub">EPTS</span>
              </div>
              <div className="calc-tier-badge">{result.tier}</div>
            </div>
            <div className="calc-raw-stat">
              <span className="raw-lbl">Raw EPTS Score</span>
              <span className="raw-val">{result.rawEpts}</span>
            </div>
          </div>

          {/* 3-Zone EPTS Gauge */}
          <div className="kdpi-gauge-track-wrap">
            <div className="kdpi-gauge-labels">
              <span className="text-green">0-20% Top Longevity</span>
              <span className="text-green">20-50% Favorable</span>
              <span className="text-yellow">50-80% Moderate</span>
              <span className="text-red">80-100% High Morbidity</span>
            </div>
            <div className="kdpi-gauge-bar">
              <div className="kdpi-seg seg-top20" />
              <div className="kdpi-seg seg-mid" />
              <div className="kdpi-seg seg-mod" />
              <div className="kdpi-seg seg-high" />

              <div
                className={`gauge-needle needle-${result.riskLevel}`}
                style={{ left: `${Math.min(100, Math.max(0, result.eptsPercent))}%` }}
              >
                <div className="needle-pin" />
                <div className="needle-tooltip">{result.eptsPercent}%</div>
              </div>
            </div>
          </div>

          <p className="calc-recommendation-text">
            <strong>Allocation Longevity Insight:</strong> {result.recommendation}
          </p>
        </div>
      </div>
    </div>
  )
}
