import React, { useState } from 'react'
import {
  Calculator, Heart, Users, Sparkles, ShieldAlert,
  ArrowRightLeft, CheckCircle2, AlertTriangle, BookOpen,
  Info, Award
} from 'lucide-react'
import KDPICalculatorCard from './KDPICalculatorCard'
import EPTSCalculatorCard from './EPTSCalculatorCard'
import AllocationGuidanceSection from './AllocationGuidanceSection'

export default function CalculatorsPage({ lastResult }) {
  const [kdpiResult, setKdpiResult] = useState(null)
  const [eptsResult, setEptsResult] = useState(null)

  const isLongevityMatched = kdpiResult && eptsResult && kdpiResult.kdpiPercent <= 20 && eptsResult.eptsPercent <= 20

  return (
    <div className="calculators-page-container">
      {/* Header */}
      <div className="header-container">
        <div>
          <div className="section-eyebrow-tag">
            <Sparkles size={13} />
            <span>OPTN / UNOS ALLOCATION METRICS — RESEARCH & EDUCATIONAL CALCULATORS</span>
          </div>
          <h2 className="page-title">KDPI & EPTS Research Calculators</h2>
          <p className="page-subtitle">
            Kidney Donor Profile Index (KDPI) and Estimated Post-Transplant Survival (EPTS) allocation algorithms
          </p>
        </div>
      </div>

      {/* Longevity Matching Alignment Banner */}
      {kdpiResult && eptsResult && (
        <div className={`longevity-match-banner ${isLongevityMatched ? 'matched' : 'standard'}`}>
          <div className="longevity-match-icon-wrap">
            {isLongevityMatched ? <Award size={24} style={{ color: 'var(--risk-green)' }} /> : <ArrowRightLeft size={22} style={{ color: 'var(--primary)' }} />}
          </div>
          <div className="longevity-match-content">
            <h4 className="longevity-title">
              {isLongevityMatched ? '🌟 Optimal Longevity Match (UNOS 20/20 Rule Met)' : 'Standard Organ Longevity Pairing'}
            </h4>
            <p className="longevity-desc">
              Donor KDPI: <strong>{kdpiResult.kdpiPercent}%</strong> | Recipient EPTS: <strong>{eptsResult.eptsPercent}%</strong>.
              {isLongevityMatched ? (
                ' Both donor organ quality (KDPI ≤ 20%) and candidate longevity (EPTS ≤ 20%) are in the top tier. Maximizes total post-transplant life-years gained.'
              ) : (
                ' Standard allocation pairing. Expected allograft half-life aligns with candidate post-transplant survival trajectory.'
              )}
            </p>
          </div>
        </div>
      )}

      {/* Two Calculator Cards Grid */}
      <div className="calculators-grid">
        <div className="calc-col">
          <KDPICalculatorCard
            initialDonor={lastResult?.donor}
            onKdpiCalculated={setKdpiResult}
          />
        </div>

        <div className="calc-col">
          <EPTSCalculatorCard
            initialRecipient={lastResult?.recipient}
            onEptsCalculated={setEptsResult}
          />
        </div>
      </div>

      {/* Modern Interactive Clinical Allocation & Longevity Guidance Console */}
      <AllocationGuidanceSection
        kdpiResult={kdpiResult}
        eptsResult={eptsResult}
      />
    </div>
  )
}
