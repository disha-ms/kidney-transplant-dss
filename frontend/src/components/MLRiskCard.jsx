import React from 'react'
import { Brain, TrendingUp, Cpu, ShieldCheck, AlertTriangle, ShieldAlert, Sparkles, Activity } from 'lucide-react'
import RiskBadge, { getRiskLevel } from './RiskBadge'

export default function MLRiskCard({ result, metrics }) {
  if (!result) {
    return (
      <div className="medical-card ml-card empty">
        <div className="card-header-bar ml-accent">
          <Brain size={18} />
          <h4>Machine Learning Risk Model</h4>
        </div>
        <div className="card-empty-body">
          <p>Run or select an assessment to view continuous ML risk score prediction</p>
        </div>
      </div>
    )
  }

  const riskScore = Number(result.risk_score || 0)
  const percentage = (riskScore * 100).toFixed(1)
  const riskLevel = getRiskLevel(result.tier, riskScore)

  const modelName = metrics?.best_model_name || 'Machine Learning Risk Classifier'
  const aurocVal = metrics?.auroc != null ? (metrics.auroc * 100).toFixed(1) : '—'
  const f1Val = metrics?.f1_score != null ? (metrics.f1_score * 100).toFixed(1) : '—'

  return (
    <div className="medical-card ml-card">
      <div className="card-header-bar ml-accent">
        <div className="card-title-group">
          <div className="card-icon-bubble ml-bubble">
            <Brain size={18} />
          </div>
          <div>
            <div className="card-subtitle-tag">PREDICTIVE ML RISK INFERENCE</div>
            <h4 className="card-main-title">{modelName}</h4>
          </div>
        </div>
        <div className="card-header-actions">
          <RiskBadge tier={result.tier} riskScore={riskScore} size="sm" showScore={false} />
        </div>
      </div>

      <div className="medical-card-body">
        {/* Big Risk Probability Score & Gauge */}
        <div className="ml-risk-display-row">
          <div className="ml-score-block">
            <span className="ml-score-label">Predicted Transplant Risk Probability</span>
            <div className="ml-score-number-wrap">
              <span className={`ml-score-large risk-color-${riskLevel}`}>
                {percentage}%
              </span>
              <span className="ml-score-scale">/ 100% Risk</span>
            </div>
            <div className="ml-risk-tier-description">
              {riskLevel === 'green' && (
                <span className="tier-tag-green"><ShieldCheck size={14} /> Low Statistical Risk Zone (0% – 30%)</span>
              )}
              {riskLevel === 'yellow' && (
                <span className="tier-tag-yellow"><AlertTriangle size={14} /> Elevated Risk / Monitor Zone (30% – 60%)</span>
              )}
              {riskLevel === 'red' && (
                <span className="tier-tag-red"><ShieldAlert size={14} /> High Graft Rejection / Incompatibility Risk (&gt;60%)</span>
              )}
            </div>
          </div>

          <div className="ml-model-meta-badge">
            <div className="meta-stat">
              <span className="meta-lbl">AUROC</span>
              <span className="meta-val">{aurocVal}%</span>
            </div>
            <div className="meta-stat">
              <span className="meta-lbl">F1 Score</span>
              <span className="meta-val">{f1Val}%</span>
            </div>
          </div>
        </div>

        {/* Visual 3-Zone Segmented Gauge */}
        <div className="risk-gauge-container">
          <div className="risk-gauge-labels">
            <span className="gauge-zone-label text-green">0% Low Risk</span>
            <span className="gauge-zone-label text-yellow">30% Moderate</span>
            <span className="gauge-zone-label text-red">60% - 100% High</span>
          </div>

          <div className="risk-gauge-track">
            <div className="gauge-segment zone-green" />
            <div className="gauge-segment zone-yellow" />
            <div className="gauge-segment zone-red" />

            {/* Needle indicator positioned at risk % */}
            <div
              className={`gauge-needle needle-${riskLevel}`}
              style={{ left: `${Math.min(100, Math.max(0, riskScore * 100))}%` }}
            >
              <div className="needle-pin" />
              <div className="needle-tooltip">{percentage}%</div>
            </div>
          </div>
        </div>

        {/* Feature Risk Factors if provided */}
        {result.risk_factors && result.risk_factors.length > 0 && (
          <div className="risk-factors-section">
            <span className="section-mini-title">Key Algorithmic Feature Drivers</span>
            <div className="factors-list">
              {result.risk_factors.map((rf, idx) => (
                <div key={idx} className="factor-chip">
                  <span className="factor-name">{rf.name || rf}</span>
                  {rf.severity && (
                    <span className={`factor-sev sev-${String(rf.severity).toLowerCase()}`}>
                      {rf.severity}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Research disclaimer pill */}
        <div className="ml-research-pill">
          <Cpu size={13} />
          <span>Research model trained on synthetic cohorts for decision support illustration.</span>
        </div>
      </div>
    </div>
  )
}
