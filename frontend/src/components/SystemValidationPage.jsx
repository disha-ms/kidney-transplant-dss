import React, { useState, useCallback } from 'react'
import {
  ShieldCheck, RefreshCw, CheckCircle2, AlertTriangle, XCircle,
  Database, Brain, Search, Cpu, Settings, Activity, Clock,
  BookOpen, Server, FileText, Loader2, Zap, FlaskConical
} from 'lucide-react'
import { api } from '../api'

/* Map check names to icons and accent colours */
const CHECK_META = {
  'Backend API':              { icon: Server,       color: '#1e5638' },
  'Database':                 { icon: Database,     color: '#4a6e74' },
  'ML Model':                 { icon: Brain,        color: '#50725c' },
  'Scaler':                   { icon: Cpu,          color: '#1e382b' },
  'RAG / Vector Store':       { icon: Search,       color: '#9e6b18' },
  'Knowledge Base':           { icon: BookOpen,     color: '#3d5847' },
  'Agents':                   { icon: FlaskConical, color: '#4a6e74' },
  'Environment Configuration':{ icon: Settings,     color: '#5e7164' },
  'Assessment API':           { icon: Zap,          color: '#50725c' },
  'Assessment History':       { icon: FileText,     color: '#1e382b' },
  'Model Metrics':            { icon: Activity,     color: '#9e6b18' },
}

function statusIcon(status) {
  if (status === 'PASS') return <CheckCircle2 size={18} style={{ color: 'var(--risk-green, #1e5638)' }} />
  if (status === 'WARNING') return <AlertTriangle size={18} style={{ color: 'var(--risk-amber, #9e6b18)' }} />
  return <XCircle size={18} style={{ color: 'var(--risk-red, #852222)' }} />
}

function overallBadge(status) {
  const map = {
    PASS:    { bg: 'var(--risk-green, #1e5638)', label: 'ALL SYSTEMS OPERATIONAL' },
    WARNING: { bg: 'var(--risk-amber, #9e6b18)', label: 'DEGRADED — SOME WARNINGS' },
    ERROR:   { bg: 'var(--risk-red, #852222)',   label: 'SYSTEM ERRORS DETECTED' },
  }
  const info = map[status] || map.ERROR
  return (
    <div className="sysval-overall-badge" style={{ '--badge-color': info.bg }}>
      {status === 'PASS' ? <ShieldCheck size={28} /> : status === 'WARNING' ? <AlertTriangle size={28} /> : <XCircle size={28} />}
      <div>
        <div className="sysval-overall-status">{status}</div>
        <div className="sysval-overall-label">{info.label}</div>
      </div>
    </div>
  )
}

export default function SystemValidationPage() {
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const runCheck = useCallback(() => {
    setLoading(true)
    setError(null)
    api.systemValidate()
      .then(data => {
        setResult(data)
        setError(null)
      })
      .catch(err => {
        setError(err.message || 'Failed to reach backend. Is the FastAPI server running?')
        setResult(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const passCount = result ? result.checks.filter(c => c.status === 'PASS').length : 0
  const warnCount = result ? result.checks.filter(c => c.status === 'WARNING').length : 0
  const errCount  = result ? result.checks.filter(c => c.status === 'ERROR').length : 0

  return (
    <div>
      {/* Page Header */}
      <div className="header-container">
        <div>
          <h2 className="page-title">System Validation &amp; Safety Center</h2>
          <p className="page-subtitle">
            Real-time infrastructure health checks across all backend subsystems
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={runCheck}
          disabled={loading}
          style={{ minWidth: 200, gap: 8 }}
        >
          {loading
            ? <><Loader2 size={16} className="spin" /> Running Checks…</>
            : <><RefreshCw size={16} /> Run System Check</>
          }
        </button>
      </div>

      {/* Error state */}
      {error && (
        <div className="error-box" style={{ marginBottom: '1.5rem' }}>
          <XCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Prompt to run first check */}
      {!result && !error && !loading && (
        <div className="info-notice" style={{ marginBottom: '1.5rem' }}>
          <ShieldCheck size={16} />
          <span>
            Click <strong>Run System Check</strong> to validate all backend subsystems including database, ML model, RAG index, agent pipeline, and API endpoints.
          </span>
        </div>
      )}

      {/* Results */}
      {result && (
        <>
          {/* Overall Status Badge */}
          <div className="card" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            {overallBadge(result.overall_status)}
            <div className="sysval-summary-pills">
              <span className="sysval-pill sysval-pill-pass">
                <CheckCircle2 size={14} /> {passCount} Passed
              </span>
              {warnCount > 0 && (
                <span className="sysval-pill sysval-pill-warn">
                  <AlertTriangle size={14} /> {warnCount} Warning{warnCount !== 1 ? 's' : ''}
                </span>
              )}
              {errCount > 0 && (
                <span className="sysval-pill sysval-pill-err">
                  <XCircle size={14} /> {errCount} Error{errCount !== 1 ? 's' : ''}
                </span>
              )}
              <span className="sysval-pill sysval-pill-ts">
                <Clock size={14} /> {result.timestamp ? new Date(result.timestamp).toLocaleString() : '—'}
              </span>
            </div>
          </div>

          {/* Check Cards Grid */}
          <div className="sysval-grid">
            {result.checks.map((check, i) => {
              const meta = CHECK_META[check.name] || { icon: Activity, color: '#94a3b8' }
              const Icon = meta.icon
              return (
                <div
                  key={i}
                  className={`sysval-check-card sysval-check-${check.status.toLowerCase()}`}
                  style={{ '--check-accent': meta.color }}
                >
                  <div className="sysval-check-header">
                    <div className="sysval-check-icon" style={{ color: meta.color, background: `${meta.color}18` }}>
                      <Icon size={20} />
                    </div>
                    <div className="sysval-check-title">{check.name}</div>
                    <div className="sysval-check-status">{statusIcon(check.status)}</div>
                  </div>
                  <p className="sysval-check-msg">{check.message}</p>
                  {check.details && (
                    <div className="sysval-check-details">
                      {Object.entries(check.details).map(([k, v]) => (
                        <span key={k} className="sysval-detail-chip">
                          <strong>{k.replace(/_/g, ' ')}:</strong> {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Agent Telemetry Section (from validation dry-run) */}
          {(() => {
            const assessCheck = result.checks.find(c => c.name === 'Assessment API')
            if (!assessCheck || !assessCheck.details) return null
            return (
              <div className="card" style={{ marginTop: '1.5rem' }}>
                <h3 style={{ marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Zap size={18} style={{ color: 'var(--primary)' }} />
                  Pipeline Validation Dry-Run
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                  An end-to-end assessment was executed during validation to verify the complete 5-agent pipeline.
                </p>
                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                  <div className="sysval-telemetry-chip">
                    <strong>Test Tier:</strong> {assessCheck.details.test_tier}
                  </div>
                  <div className="sysval-telemetry-chip">
                    <strong>Risk Score:</strong> {(assessCheck.details.test_risk_score * 100).toFixed(2)}%
                  </div>
                  <div className="sysval-telemetry-chip">
                    <strong>Steps Executed:</strong> {assessCheck.details.steps_executed}/5
                  </div>
                </div>
              </div>
            )
          })()}
        </>
      )}
    </div>
  )
}
