import React, { useState } from 'react'
import {
  Heart, Users, FlaskConical, Brain, Search, LayoutGrid,
  Columns, CheckCircle2, AlertTriangle, ShieldAlert, Sparkles,
  ExternalLink, Printer
} from 'lucide-react'
import DonorCard from './DonorCard'
import RecipientCard from './RecipientCard'
import RuleEngineCard from './RuleEngineCard'
import MLRiskCard from './MLRiskCard'
import RAGEvidenceCard from './RAGEvidenceCard'
import RiskBadge from './RiskBadge'

export default function FiveCardsSection({
  donor,
  recipient,
  result,
  metrics,
  title = "Modular Clinical Decision Cards",
  subtitle = "Granular multi-agent assessment components in separate dedicated cards"
}) {
  const [layoutMode, setLayoutMode] = useState('grid') // 'grid' | 'tabs'
  const [activeTab, setActiveTab] = useState('all') // 'all', 'donor', 'recipient', 'rules', 'ml', 'rag'

  const tier = result?.tier || 'Acceptable'
  const riskScore = result?.risk_score !== undefined ? result.risk_score : null

  const tabs = [
    { key: 'all',       label: 'All 5 Cards',      icon: LayoutGrid, count: 5 },
    { key: 'donor',     label: 'Donor',            icon: Heart,      color: 'var(--risk-red)' },
    { key: 'recipient', label: 'Recipient',        icon: Users,      color: 'var(--accent-spruce)' },
    { key: 'rules',     label: 'Rule Engine',      icon: FlaskConical,color: 'var(--risk-green)' },
    { key: 'ml',        label: 'ML Risk Model',    icon: Brain,      color: 'var(--primary)' },
    { key: 'rag',       label: 'RAG Evidence',     icon: Search,     color: 'var(--accent-amber)' },
  ]

  return (
    <section className="five-cards-section">
      {/* Section Header with Live Risk Badge */}
      <div className="five-cards-header">
        <div>
          <div className="section-eyebrow-tag">
            <Sparkles size={13} />
            <span>5 CORE CLINICAL MODULES</span>
          </div>
          <h3 className="five-cards-title">{title}</h3>
          <p className="five-cards-subtitle">{subtitle}</p>
        </div>

        <div className="five-cards-actions">
          {result && (
            <div className="summary-risk-pill-box">
              <span className="summary-risk-label">Outcome Assessment:</span>
              <RiskBadge tier={tier} riskScore={riskScore} size="lg" showScore={true} />
            </div>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="cards-tab-bar">
        <div className="cards-tab-group">
          {tabs.map(({ key, label, icon: Icon, color }) => (
            <button
              key={key}
              type="button"
              className={`cards-tab-btn ${activeTab === key ? 'active' : ''}`}
              onClick={() => setActiveTab(key)}
            >
              <Icon size={15} style={color ? { color } : {}} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 5 Cards Container */}
      <div className="five-cards-grid">
        {(activeTab === 'all' || activeTab === 'donor') && (
          <div className="card-column col-donor">
            <DonorCard donor={donor || result?.donor} />
          </div>
        )}

        {(activeTab === 'all' || activeTab === 'recipient') && (
          <div className="card-column col-recipient">
            <RecipientCard recipient={recipient || result?.recipient} />
          </div>
        )}

        {(activeTab === 'all' || activeTab === 'rules') && (
          <div className="card-column col-rules">
            <RuleEngineCard
              result={result}
              donor={donor || result?.donor}
              recipient={recipient || result?.recipient}
            />
          </div>
        )}

        {(activeTab === 'all' || activeTab === 'ml') && (
          <div className="card-column col-ml">
            <MLRiskCard result={result} metrics={metrics} />
          </div>
        )}

        {(activeTab === 'all' || activeTab === 'rag') && (
          <div className="card-column col-rag">
            <RAGEvidenceCard result={result} />
          </div>
        )}
      </div>
    </section>
  )
}
