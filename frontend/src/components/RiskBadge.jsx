import React from 'react'
import { CheckCircle2, AlertTriangle, XOctagon, ShieldAlert, ShieldCheck } from 'lucide-react'

/**
 * Categorize any tier text or numeric risk score into 'green', 'yellow', or 'red'
 */
export function getRiskLevel(tier = '', riskScore = null) {
  const t = String(tier || '').toLowerCase()

  if (t.includes('fail') || t.includes('not') || t.includes('contra') || t.includes('incompatible') || t.includes('high') || (riskScore !== null && riskScore >= 0.6)) {
    return 'red'
  }
  if (t.includes('flag') || t.includes('accept') || t.includes('monitor') || t.includes('moderate') || (riskScore !== null && riskScore >= 0.3)) {
    return 'yellow'
  }
  if (t.includes('pass') || t.includes('ideal') || t.includes('low') || t.includes('compatible') || (riskScore !== null && riskScore < 0.3)) {
    return 'green'
  }
  return 'yellow'
}

export function getRiskMeta(level) {
  switch (level) {
    case 'green':
      return {
        level: 'green',
        label: 'Low Risk • Compatible',
        subLabel: 'Standard Protocol Candidate',
        color: '#1e5638',
        bgColor: '#edf5ef',
        borderColor: '#9ec5ac',
        icon: ShieldCheck,
        badgeClass: 'risk-badge-green',
      }
    case 'yellow':
      return {
        level: 'yellow',
        label: 'Moderate Risk • Monitor',
        subLabel: 'Enhanced Surveillance Recommended',
        color: '#7d5006',
        bgColor: '#fbf5e7',
        borderColor: '#dcbc74',
        icon: AlertTriangle,
        badgeClass: 'risk-badge-yellow',
      }
    case 'red':
    default:
      return {
        level: 'red',
        label: 'High Risk • Clinical Review',
        subLabel: 'Contraindication / Specialist Board Required',
        color: '#852222',
        bgColor: '#faebeb',
        borderColor: '#df9494',
        icon: ShieldAlert,
        badgeClass: 'risk-badge-red',
      }
  }
}

export default function RiskBadge({
  tier = '',
  riskScore = null,
  size = 'md', // 'sm', 'md', 'lg'
  showScore = false,
  customLabel = null
}) {
  const level = getRiskLevel(tier, riskScore)
  const meta = getRiskMeta(level)
  const Icon = meta.icon

  // Clean label to display
  let displayLabel = customLabel || tier || meta.label
  if (!customLabel && tier) {
    if (level === 'green' && !tier.toLowerCase().includes('risk')) {
      displayLabel = `${tier}`
    } else if (level === 'yellow' && !tier.toLowerCase().includes('risk')) {
      displayLabel = `${tier}`
    } else if (level === 'red' && !tier.toLowerCase().includes('risk')) {
      displayLabel = `${tier}`
    }
  }

  return (
    <span className={`risk-badge-pill ${meta.badgeClass} size-${size}`}>
      <span className="risk-badge-pulse-dot" />
      <Icon className="risk-badge-icon" size={size === 'lg' ? 18 : size === 'sm' ? 12 : 15} />
      <span className="risk-badge-text">{displayLabel}</span>
      {showScore && riskScore !== null && (
        <span className="risk-badge-score">
          {(riskScore * 100).toFixed(1)}%
        </span>
      )}
    </span>
  )
}
