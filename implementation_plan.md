# Implementation Plan - Smart Matchmaker & Clinical PDF Report Export

Add two new high-value clinical features to the Kidney Transplant DSS:
1. **Smart Donor-Recipient Matchmaker**: Real-time multi-candidate ranking matrix that matches any selected donor against the waiting list based on ABO compatibility, 6-antigen HLA matching, PRA sensitization, KDRI/KDPI vs EPTS longevity balance, and ML risk scores.
2. **Clinical PDF / Print Report Export**: Hospital-grade printable and downloadable clinical assessment dossier formatted for Multidisciplinary Team (MDT) review, complete with institutional headers, risk scorecards, guideline evidence passages, and specialist sign-off sections.

---

## User Review Required

> [!NOTE]
> - All new matchmaking logic operates deterministically and uses existing ML risk prediction endpoints without altering existing ML model weights or rule engine heuristics.
> - The PDF / Print view utilizes native browser print stylesheets (`@media print`) and print triggers to generate high-resolution, vector-crisp PDF documents without heavy external dependencies.

---

## Proposed Changes

### 1. Frontend - Smart Candidate Matchmaker

#### [NEW] [MatchmakerPage.jsx](file:///c:/Users/mrran/.gemini/antigravity-ide/scratch/kidney-transplant-dss/frontend/src/components/MatchmakerPage.jsx)
- **Donor Selection**: Choose from loaded donor records or customize donor clinical parameters.
- **Candidate Ranking Algorithm**:
  - Filters out hard contraindications (ABO incompatible unless desensitization filter toggled, positive physical crossmatch).
  - Scores candidates by Composite Allocation Index combining:
    - HLA Matching (0/6, 1-2/6, 3-4/6, 5-6/6)
    - Calculated PRA sensitization tier
    - KDPI vs EPTS longevity matching (UNOS 20/20 criteria)
    - ML Risk score
  - Multi-candidate ranking table with badge indicators, match scores (0-100%), and risk tiers.
- **Action Triggers**: Quick links to open full Assessment Report or simulate Virtual Crossmatch for any matched pair.

#### [MODIFY] [App.jsx](file:///c:/Users/mrran/.gemini/antigravity-ide/scratch/kidney-transplant-dss/frontend/src/App.jsx)
- Register `MatchmakerPage` in sidebar navigation with `{ key: 'matchmaker', label: 'Candidate Matchmaker', icon: Sparkles }`.
- Connect page routing and state sharing between active donor/recipient pairs.

---

### 2. Frontend - Clinical PDF / Print Report Export

#### [MODIFY] [AssessmentReportPage.jsx](file:///c:/Users/mrran/.gemini/antigravity-ide/scratch/kidney-transplant-dss/frontend/src/components/AssessmentReportPage.jsx)
- Add top-level action button: **"Export Clinical PDF / Print Dossier"** (`Printer` / `FileDown` icon).
- Add structured print dossier layout:
  - Hospital clinical heading: **"RENAL TRANSPLANT MULTIDISCIPLINARY ASSESSMENT DOSSIER"**
  - Case metadata bar (Date/Time, Case IDs, Synthetic Research Classification).
  - Side-by-side Donor vs. Recipient immunogenetic profile table.
  - Decision support summary scorecard (Compatibility Tier, ML Risk %, HLA Mismatch, PRA %).
  - Retrieved guideline citations with relevance scores.
  - Multi-agent audit trail log.
  - Official Clinical Nephrologist / Histocompatibility Specialist Signature Block.

#### [MODIFY] [index.css](file:///c:/Users/mrran/.gemini/antigravity-ide/scratch/kidney-transplant-dss/frontend/src/index.css)
- Add comprehensive `@media print` rules:
  - Hide navigation sidebar, toggle buttons, and interactive widgets when printing.
  - Optimize typography, margins, borders, and page breaks for clean 8.5x11 / A4 PDF output.

---

## Verification Plan

### Automated Tests
- Run backend test suite:
  ```powershell
  $env:PYTHONPATH="."
  .\backend\venv\Scripts\python.exe backend/test_assess_suite.py
  ```
- Run frontend production build:
  ```powershell
  cd frontend
  .\node_modules\.bin\vite build
  ```

### Manual Verification
- Test Candidate Matchmaker:
  - Select donor, verify candidate list is ranked by Match Quality % and filtered by ABO compatibility.
  - Click "Assess Match" on top candidate to navigate to Assessment with pre-populated pair.
- Test PDF / Print Export:
  - Generate assessment report, click "Export Clinical PDF / Print Dossier", and verify print preview formatting and signature blocks.
