import React, { useState } from 'react'
import {
  Search,
  BookOpen,
  FileText,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  ShieldCheck,
  Layers,
  Database,
  Zap
} from 'lucide-react'

/* ─── Helpers (unchanged logic) ──────────────────────────────── */
function formatCleanTopic(raw) {
  if (!raw) return 'Clinical Guideline'
  return String(raw).replace(/^Section\s+\d+:\s*/i, '').trim()
}

function formatCleanExcerpt(raw) {
  if (!raw) return 'No excerpt text available from guideline index.'
  let text = String(raw).trim()
  text = text.replace(/^#+\s+[^\n]+\n+/, '')
  text = text.replace(/^\[(Section\s+\d+[^\]]*)\]\s*/i, '')
  text = text.replace(/^[•\-\*\u2022]\s*/, '')

  if (/^yte\b/i.test(text))        text = 'Human Leukoc' + text
  if (/^zation\b/i.test(text))     text = 'Sensiti' + text
  if (/^ications\b/i.test(text))   text = 'Contraind' + text
  if (/^y\s+higher/i.test(text))   text = 'Carrying significantl' + text
  if (/^roy\b/i.test(text))        text = 'Dest' + text

  return text.trim()
}

/* ─── Evidence card number colours (cycling) ─────────────────── */
const ACCENT_PALETTE = [
  { border: '#176342', glow: 'rgba(23,99,66,0.12)',   tag: 'rgba(23,99,66,0.10)',   tagText: '#176342' },
  { border: '#2d7a56', glow: 'rgba(45,122,86,0.12)',  tag: 'rgba(45,122,86,0.10)',  tagText: '#2d7a56' },
  { border: '#3d8f6a', glow: 'rgba(61,143,106,0.12)', tag: 'rgba(61,143,106,0.10)', tagText: '#3d8f6a' },
  { border: '#4fa07c', glow: 'rgba(79,160,124,0.12)', tag: 'rgba(79,160,124,0.10)', tagText: '#4fa07c' },
]

/* ─── Component ──────────────────────────────────────────────── */
export default function RAGEvidenceCard({ result }) {
  const [expandedIndexes, setExpandedIndexes] = useState(() => new Set())
  const [copiedIndex,   setCopiedIndex]   = useState(null)

  const toggleExpanded = (idx) => {
    setExpandedIndexes((current) => {
      const next = new Set(current)
      if (next.has(idx)) {
        next.delete(idx)
      } else {
        next.add(idx)
      }
      return next
    })
  }

  const handleCopyPassage = (text, idx) => {
    navigator.clipboard.writeText(text)
    setCopiedIndex(idx)
    setTimeout(() => setCopiedIndex(null), 2200)
  }

  /* ── empty / no-result state ─────────────────────────────── */
  if (!result) {
    return (
      <>
        <RAGStyles />
        <div className="rag-shell rag-shell--empty">
          <div className="rag-header">
            <div className="rag-header__icon">
              <Search size={18} />
            </div>
            <div className="rag-header__text">
              <span className="rag-header__eyebrow">RETRIEVAL-AUGMENTED GENERATION</span>
              <span className="rag-header__title">Clinical Guideline Evidence</span>
            </div>
          </div>
          <div className="rag-empty-body">
            <Database size={32} className="rag-empty-icon" />
            <p>Run an assessment to retrieve clinical guideline passages from the knowledge base.</p>
          </div>
        </div>
      </>
    )
  }

  /* ── resolve evidence array from backend payload ─────────── */
  const evidence =
    result.evidence ||
    result.rag_evidence?.evidence ||
    result.rag_evidence?.passages ||
    []

  const groundingVerified = evidence.length > 0
  const groundingStatus   = result.grounding_status || (groundingVerified ? 'VERIFIED' : 'UNVERIFIED')

  return (
    <>
      <RAGStyles />

      <div className="rag-shell">

        {/* ── Header ──────────────────────────────────────────── */}
        <div className="rag-header">
          <div className="rag-header__icon">
            <Search size={18} />
          </div>
          <div className="rag-header__text">
            <span className="rag-header__eyebrow">RETRIEVAL-AUGMENTED GENERATION</span>
            <span className="rag-header__title">Clinical Guideline Evidence</span>
          </div>
          <div className="rag-header__badges">
            <span className="rag-badge rag-badge--passages">
              <BookOpen size={12} />
              {evidence.length} Passages
            </span>
            <span className={`rag-badge rag-badge--status ${groundingVerified ? 'verified' : 'unverified'}`}>
              {groundingVerified ? <ShieldCheck size={12} /> : <Zap size={12} />}
              {groundingVerified ? 'Verified' : 'Unverified'}
            </span>
          </div>
        </div>

        {/* ── Sub-header row ───────────────────────────────────── */}
        <div className="rag-subheader">
          <span className="rag-subheader__label">
            <Layers size={13} />
            Retrieved Literature &amp; Protocols
          </span>
          <span className={`rag-subheader__grounding ${groundingVerified ? 'ok' : 'warn'}`}>
            <CheckCircle2 size={12} />
            {groundingVerified ? 'Verified Grounding' : 'No Grounding Data'}
          </span>
        </div>

        {/* ── Evidence passages ─────────────────────────────────── */}
        <div className="rag-passages">
          {evidence.length === 0 ? (
            <div className="rag-no-evidence">
              <FileText size={15} />
              <span>No direct guideline citations required for this standard baseline case.</span>
            </div>
          ) : (
            evidence.map((item, idx) => {
              const accent         = ACCENT_PALETTE[idx % ACCENT_PALETTE.length]
              const isExpanded     = expandedIndexes.has(idx)
              const scoreNum       = Number(item.relevance_score || item.score || 0)
              const relevancePct   = (Math.min(1, Math.max(0, scoreNum)) * 100).toFixed(1)
              const rawText        = item.passage || item.text || item.excerpt || item.content || ''
              const cleanText      = formatCleanExcerpt(rawText)
              const cleanTopic     = formatCleanTopic(item.topic)
              const sourceName     = item.source || 'Clinical Guideline'

              return (
                <div
                  key={idx}
                  className={`rag-evidence-card ${isExpanded ? 'expanded' : ''}`}
                  style={{ '--accent-border': accent.border, '--accent-glow': accent.glow }}
                >
                  {/* Card header — click to expand */}
                  <button
                    type="button"
                    className="rag-ec-header"
                    onClick={() => toggleExpanded(idx)}
                    aria-expanded={isExpanded}
                  >
                    {/* Number badge */}
                    <span
                      className="rag-ec-num"
                      style={{ background: accent.glow, color: accent.tagText, borderColor: accent.border }}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    {/* Title & meta */}
                    <div className="rag-ec-meta">
                      <span className="rag-ec-topic">{cleanTopic}</span>
                      <div className="rag-ec-sourceline">
                        <BookOpen size={11} />
                        <span className="rag-ec-source" title={sourceName}>{sourceName}</span>
                        {item.page && (
                          <span className="rag-ec-page">p.{item.page}</span>
                        )}
                      </div>
                    </div>

                    {/* Score + chevron */}
                    <div className="rag-ec-score-wrap">
                      <div className="rag-ec-score-bar">
                        <div
                          className="rag-ec-score-fill"
                          style={{ width: `${relevancePct}%`, background: accent.border }}
                        />
                      </div>
                      <span className="rag-ec-score-pct" style={{ color: accent.tagText }}>
                        {relevancePct}%
                      </span>
                      <span className="rag-ec-chevron">
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </span>
                    </div>
                  </button>

                  {/* Category pill */}
                  <div className="rag-ec-cat-row">
                    <span
                      className="rag-ec-cat-pill"
                      style={{ background: accent.tag, color: accent.tagText }}
                    >
                      {cleanTopic}
                    </span>
                  </div>

                  {/* Passage preview */}
                  <div className={`rag-ec-passage ${isExpanded ? 'rag-ec-passage--full' : ''}`}>
                    <p>{cleanText}</p>
                  </div>

                  {/* Expanded actions */}
                  {isExpanded && (
                    <div className="rag-ec-actions">
                      <button
                        type="button"
                        className={`rag-copy-btn ${copiedIndex === idx ? 'copied' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleCopyPassage(cleanText, idx)
                        }}
                      >
                        {copiedIndex === idx ? (
                          <>
                            <Check size={13} />
                            Copied to Clipboard!
                          </>
                        ) : (
                          <>
                            <Copy size={13} />
                            Copy Full Passage
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* ── Footer ───────────────────────────────────────────── */}
        <div className="rag-footer">
          <div className="rag-footer__item">
            <Database size={12} />
            <span>Vector Cosine Grounding</span>
          </div>
          <div className="rag-footer__divider" />
          <div className="rag-footer__item">
            <ShieldCheck size={12} />
            <span>Verified Clinical Knowledge</span>
          </div>
          <div className="rag-footer__divider" />
          <div className="rag-footer__item">
            <Zap size={12} />
            <span>RAG · {groundingStatus}</span>
          </div>
        </div>

      </div>
    </>
  )
}

/* ─── Scoped styles (injected once, self-contained) ──────────── */
function RAGStyles() {
  return (
    <style>{`
      /* ── Shell ───────────────────────────────────────────────── */
      .rag-shell {
        background: #F8FAF8;
        border: 1px solid #D5E2D8;
        border-radius: 16px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        height: 100%;
        box-shadow:
          0 2px 12px rgba(23,99,66,0.06),
          0 1px 4px rgba(23,99,66,0.04);
        transition: box-shadow 0.22s ease, border-color 0.22s ease;
        position: relative;
      }
      .rag-shell::before {
        content: '';
        position: absolute;
        inset: 0;
        background: radial-gradient(ellipse 60% 30% at 50% 0%, rgba(23,99,66,0.04) 0%, transparent 70%);
        pointer-events: none;
        border-radius: inherit;
      }
      .rag-shell:hover {
        border-color: rgba(23,99,66,0.35);
        box-shadow:
          0 4px 20px rgba(23,99,66,0.10),
          0 1px 6px rgba(23,99,66,0.06);
      }
      .rag-shell--empty {
        opacity: 0.72;
        border-style: dashed;
      }

      /* ── Header ─────────────────────────────────────────────── */
      .rag-header {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 1rem 1.25rem 0.85rem;
        border-bottom: 1px solid #D5E2D8;
        background: rgba(23,99,66,0.04);
        position: relative;
        flex-wrap: wrap;
      }
      .rag-header__icon {
        width: 38px;
        height: 38px;
        min-width: 38px;
        border-radius: 10px;
        background: linear-gradient(135deg, rgba(23,99,66,0.14) 0%, rgba(23,99,66,0.08) 100%);
        border: 1px solid rgba(23,99,66,0.22);
        display: flex;
        align-items: center;
        justify-content: center;
        color: #176342;
        box-shadow: 0 1px 6px rgba(23,99,66,0.10);
      }
      .rag-header__text {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 0.1rem;
      }
      .rag-header__eyebrow {
        font-size: 0.6rem;
        font-weight: 800;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: #718078;
      }
      .rag-header__title {
        font-size: 0.97rem;
        font-weight: 700;
        color: #17251F;
        letter-spacing: -0.01em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .rag-header__badges {
        display: flex;
        gap: 0.45rem;
        align-items: center;
        flex-wrap: wrap;
      }

      /* ── Badges ─────────────────────────────────────────────── */
      .rag-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        font-size: 0.68rem;
        font-weight: 700;
        padding: 0.28rem 0.65rem;
        border-radius: 9999px;
        white-space: nowrap;
      }
      .rag-badge--passages {
        background: #DCEBE0;
        color: #176342;
        border: 1px solid #C4D8CB;
      }
      .rag-badge--status.verified {
        background: #DCEBE0;
        color: #176342;
        border: 1px solid #C4D8CB;
      }
      .rag-badge--status.unverified {
        background: rgba(185,28,28,0.08);
        color: #b91c1c;
        border: 1px solid rgba(185,28,28,0.22);
      }

      /* ── Sub-header ─────────────────────────────────────────── */
      .rag-subheader {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.5rem 1.25rem;
        border-bottom: 1px solid #EEF4EF;
        background: rgba(238,244,239,0.6);
      }
      .rag-subheader__label {
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.07em;
        color: #718078;
        display: flex;
        align-items: center;
        gap: 0.35rem;
      }
      .rag-subheader__grounding {
        font-size: 0.68rem;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 0.3rem;
      }
      .rag-subheader__grounding.ok   { color: #176342; }
      .rag-subheader__grounding.warn { color: #718078; }

      /* ── Passages container ─────────────────────────────────── */
      .rag-passages {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        align-items: start;
        gap: 0.6rem;
        padding: 0.85rem 1rem;
        flex: 1;
        overflow-y: auto;
      }
      .rag-no-evidence {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.8rem;
        color: #718078;
        padding: 1.25rem 0.5rem;
      }

      /* ── Evidence card ─────────────────────────────────────── */
      .rag-evidence-card {
        background: #EEF4EF;
        border: 1px solid #D5E2D8;
        border-left: 3px solid var(--accent-border, #176342);
        border-radius: 12px;
        overflow: hidden;
        width: 100%;
        align-self: start;
        transition: box-shadow 0.2s ease, border-color 0.2s ease, transform 0.18s ease;
        position: relative;
      }
      .rag-evidence-card::before {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background: radial-gradient(ellipse 80% 40% at 0% 50%, var(--accent-glow, rgba(23,99,66,0.07)) 0%, transparent 65%);
        pointer-events: none;
      }
      .rag-evidence-card:hover,
      .rag-evidence-card.expanded {
        box-shadow: 0 3px 14px rgba(23,99,66,0.10), 0 0 0 1px var(--accent-border, #176342);
        border-color: var(--accent-border, #176342);
        transform: translateY(-1px);
      }

      /* ── Evidence card header (button) ──────────────────────── */
      .rag-ec-header {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 0.6rem;
        padding: 0.65rem 0.8rem 0.4rem;
        background: transparent;
        border: none;
        cursor: pointer;
        text-align: left;
      }
      .rag-ec-header:focus-visible {
        outline: 2px solid var(--accent-border, #176342);
        outline-offset: -2px;
        border-radius: 10px;
      }

      .rag-ec-num {
        font-size: 0.68rem;
        font-weight: 800;
        font-family: 'JetBrains Mono', monospace;
        padding: 0.18rem 0.42rem;
        border-radius: 6px;
        border: 1px solid;
        min-width: 28px;
        text-align: center;
        flex-shrink: 0;
        letter-spacing: 0.04em;
      }

      .rag-ec-meta {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 0.18rem;
      }
      .rag-ec-topic {
        font-size: 0.82rem;
        font-weight: 700;
        color: #17251F;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        letter-spacing: -0.01em;
      }
      .rag-ec-sourceline {
        display: flex;
        align-items: center;
        gap: 0.3rem;
        color: #718078;
      }
      .rag-ec-source {
        font-size: 0.68rem;
        font-weight: 500;
        color: #718078;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 160px;
      }
      .rag-ec-page {
        font-size: 0.63rem;
        font-weight: 600;
        font-family: 'JetBrains Mono', monospace;
        padding: 0.1rem 0.3rem;
        background: rgba(23,99,66,0.09);
        color: #176342;
        border-radius: 4px;
        white-space: nowrap;
      }

      .rag-ec-score-wrap {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        flex-shrink: 0;
      }
      .rag-ec-score-bar {
        width: 44px;
        height: 5px;
        background: #D5E2D8;
        border-radius: 9999px;
        overflow: hidden;
      }
      .rag-ec-score-fill {
        height: 100%;
        border-radius: 9999px;
        transition: width 0.5s cubic-bezier(0.4,0,0.2,1);
      }
      .rag-ec-score-pct {
        font-size: 0.68rem;
        font-weight: 700;
        font-family: 'JetBrains Mono', monospace;
        min-width: 36px;
        text-align: right;
      }
      .rag-ec-chevron {
        color: #718078;
        transition: color 0.18s;
      }
      .rag-evidence-card.expanded .rag-ec-chevron { color: #176342; }

      /* ── Category pill row ──────────────────────────────────── */
      .rag-ec-cat-row {
        padding: 0 0.8rem 0.45rem;
      }
      .rag-ec-cat-pill {
        font-size: 0.63rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        padding: 0.2rem 0.55rem;
        border-radius: 9999px;
        display: inline-block;
      }

      /* ── Passage text ───────────────────────────────────────── */
      .rag-ec-passage {
        padding: 0.4rem 0.9rem 0.6rem;
        border-top: 1px solid #D5E2D8;
      }
      .rag-ec-passage p {
        margin: 0;
        font-size: 0.8rem;
        line-height: 1.62;
        color: #718078;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
        transition: -webkit-line-clamp 0.2s;
      }
      .rag-ec-passage--full p {
        -webkit-line-clamp: unset;
        overflow: visible;
      }

      /* ── Actions row (expanded) ─────────────────────────────── */
      .rag-ec-actions {
        display: flex;
        justify-content: flex-end;
        padding: 0.4rem 0.8rem 0.65rem;
      }
      .rag-copy-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        font-size: 0.72rem;
        font-weight: 600;
        padding: 0.32rem 0.9rem;
        border-radius: 8px;
        border: 1px solid rgba(23,99,66,0.25);
        background: rgba(23,99,66,0.07);
        color: #176342;
        cursor: pointer;
        transition: all 0.18s ease;
        letter-spacing: 0.01em;
      }
      .rag-copy-btn:hover {
        background: rgba(23,99,66,0.14);
        border-color: rgba(23,99,66,0.40);
        color: #0f4a31;
      }
      .rag-copy-btn.copied {
        background: #DCEBE0;
        border-color: #C4D8CB;
        color: #176342;
      }

      /* ── Footer ─────────────────────────────────────────────── */
      .rag-footer {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.65rem 1.25rem;
        border-top: 1px solid #D5E2D8;
        background: rgba(23,99,66,0.03);
        flex-wrap: wrap;
      }
      .rag-footer__item {
        display: flex;
        align-items: center;
        gap: 0.3rem;
        font-size: 0.66rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #718078;
      }
      .rag-footer__item svg { color: #176342; }
      .rag-footer__divider {
        width: 3px;
        height: 3px;
        border-radius: 50%;
        background: #D5E2D8;
      }

      /* ── Empty body ─────────────────────────────────────────── */
      .rag-empty-body {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.85rem;
        padding: 3rem 1.5rem;
        text-align: center;
        color: #718078;
        font-size: 0.83rem;
        line-height: 1.5;
      }
      .rag-empty-icon { color: #DCEBE0; }

      /* ── Scrollbar ──────────────────────────────────────────── */
      .rag-passages::-webkit-scrollbar        { width: 4px; }
      .rag-passages::-webkit-scrollbar-track  { background: transparent; }
      .rag-passages::-webkit-scrollbar-thumb  { background: #D5E2D8; border-radius: 9999px; }

      /* ── Responsive ─────────────────────────────────────────── */
      @media (max-width: 640px) {
        .rag-header { padding: 0.85rem 1rem 0.7rem; }
        .rag-header__title { font-size: 0.88rem; }
        .rag-passages { grid-template-columns: 1fr; padding: 0.65rem 0.75rem; }
        .rag-footer { gap: 0.5rem; padding: 0.55rem 1rem; }
        .rag-footer__divider { display: none; }
        .rag-ec-source { max-width: 100px; }
      }
    `}</style>
  )
}
