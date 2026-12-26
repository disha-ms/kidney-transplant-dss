import os
from typing import Dict, Any, Tuple, List, Optional
from ..app.config import settings

class ExplanationAgent:
    def __init__(self):
        self.name = "Explanation Agent"
        self.description = "Synthesizes rules, risk scores, and evidence into an explainable transplant matching report."

    def run(
        self,
        donor: Any,
        recipient: Any,
        rule_results: Dict[str, Any],
        risk_results: Dict[str, Any],
        evidence: List[Any],
        grounding_status: str = "VERIFIED"
    ) -> Tuple[str, str]:
        """
        Generates a clinical explanation report synthesized with deterministic rules,
        ML predicted risk factors, and knowledge-base citations.
        """
        logs = []
        logs.append(f"[{self.name}] Synthesizing matching metrics, explainable risk factors, and clinical evidence...")
        logs.append(f"[{self.name}] Grounding Status: [{grounding_status}] ({len(evidence)} evidence passages)")

        # Build local clinical summary
        explanation = self.generate_local_explanation(donor, recipient, rule_results, risk_results, evidence, grounding_status=grounding_status)
        
        if settings.GEMINI_API_KEY:
            logs.append(f"[{self.name}] Gemini API Key detected (optional external refinement enabled).")
            
        logs.append(f"[{self.name}] Matching explanation synthesized successfully.")
        return explanation, "\n".join(logs)

    def generate_local_explanation(
        self,
        donor: Any,
        recipient: Any,
        rule_results: Dict[str, Any],
        risk_results: Dict[str, Any],
        evidence: List[Any],
        grounding_status: str = "VERIFIED"
    ) -> str:
        """
        Generates a highly structured clinical reasoning summary aligned with the 3-layer architecture:
        - Layer 1: Deterministic Rules Gate (Authoritative) [PASS / FLAG / FAIL]
        - Layer 2: Machine Learning Risk Scoring (Graded HLA mismatch & failure probability)
        - Layer 3: RAG Grounded Clinical Evidence & Guideline Citations [VERIFIED / INSUFFICIENT]
        """
        tier = rule_results["tier"]
        rules_status = rule_results.get("rules_status", "PASS")
        abo_res = rule_results["abo_result"]
        hla_mismatch = rule_results["hla_mismatch"]
        pra_category = rule_results["pra_category"]
        crossmatch = rule_results["crossmatch"]
        risk_score = risk_results["risk_score"]
        prob = risk_results.get("prediction_probability", risk_score)
        
        # ── Layer 1: Deterministic Rules Gate ──
        gate_bullets = []
        gate_bullets.append(f"- **Layer 1 Gate Status**: **{rules_status}** (Assigned Tier: `{tier}`)")
        gate_bullets.append(f"- **ABO Blood Grouping**: Donor {donor.blood_group} ➔ Recipient {recipient.blood_group} (`{abo_res.upper()}`) [Hard Clinical Rule]")
        gate_bullets.append(f"- **Physical Crossmatch (CDC/FCXM)**: `{crossmatch.upper()}` [Hard Clinical Rule]")
        
        if rule_results.get("contraindications"):
            for c in rule_results["contraindications"]:
                gate_bullets.append(f"- ⛔ **CRITICAL EXCLUSION (FAIL)**: {c}")
        else:
            gate_bullets.append(f"- ✅ **Hard Contraindications**: None identified. All absolute exclusion barriers cleared.")
            
        if rule_results.get("advisory_flags"):
            for a in rule_results["advisory_flags"]:
                gate_bullets.append(f"- ⚠️ **Clinical Advisory (FLAG)**: {a}")
        elif rules_status == "PASS":
            gate_bullets.append(f"- ✅ **Advisory Alerts**: Zero adverse clinical flags raised.")

        # ── Layer 2: ML Risk Scoring ──
        ml_bullets = []
        ml_bullets.append(f"- **Statistical Graft Complication Probability**: **{prob * 100:.1f}%** (Score: {risk_score:.4f}) via `{risk_results['model_used']}`")
        ml_bullets.append(f"- **HLA Histocompatibility Distance (Graded ML Risk)**: Total **{hla_mismatch}/6** loci mismatched (HLA-A: {rule_results['hla_mismatch_a']}, HLA-B: {rule_results['hla_mismatch_b']}, HLA-DR: {rule_results['hla_mismatch_dr']}/2). Evaluated as a continuous prognostic risk factor rather than a binary rejection gate.")
        ml_bullets.append(f"- **Panel Reactive Antibodies (PRA)**: **{recipient.pra}%** ({pra_category})")

        risk_factors = risk_results.get("risk_factors", [])
        factors_text = ""
        if risk_factors:
            factors_text = "\n##### Explainable Risk Factor Contributors:\n"
            for rf in risk_factors:
                severity_icon = "🔴" if rf["severity"] == "HIGH" else "🟡" if rf["severity"] == "MEDIUM" else "🟢"
                factors_text += f"- {severity_icon} **{rf['name']}** `[{rf['category']} | {rf['severity']}]`: {rf['description']}\n"

        # ── Layer 3: RAG Grounded Guidelines & Supporting Evidence ──
        evidence_text = ""
        grounding_badge = "🟢 **VERIFIED**" if grounding_status == "VERIFIED" else "🟡 **INSUFFICIENT**"
        
        if not evidence or grounding_status == "INSUFFICIENT":
            evidence_text = f"\n*Grounding Status: {grounding_badge} — Supporting guideline evidence was not found in the local repository for this case profile.*"
        else:
            evidence_text = f"\n- **Evidence Grounding Status**: {grounding_badge} ({len(evidence)} verified guideline excerpts retrieved from indexed repository)\n"
            evidence_text += "\n##### Supporting Guideline Evidence for Clinical Assessment:\n"
            for idx, item in enumerate(evidence):
                topic_str = f" `[{item.topic}]`" if getattr(item, "topic", None) else ""
                clean_lines = [f"   > {line}" if line.strip() else "   >" for line in item.passage.strip().splitlines()]
                passage_quoted = "\n".join(clean_lines)
                evidence_text += f"\n{idx + 1}. **Source**: `{item.source}` (Page {item.page or 1}, Relevance: {item.relevance_score:.3f}){topic_str}\n"
                evidence_text += f"{passage_quoted}\n"

        full_explanation = f"""### 3-LAYER MULTIDISCIPLINARY TRANSPLANT ASSESSMENT DOSSIER
**Evaluation Pair**: Donor `{donor.id}` ➔ Recipient `{recipient.id}`
**Overall Architecture Outcome**: Layer 1 `{rules_status}` | Layer 2 Risk `{prob * 100:.1f}%` | Layer 3 Grounding `{grounding_status}`

---

#### 1. LAYER 1: DETERMINISTIC RULES GATE (AUTHORITATIVE)
*Evaluates absolute exclusions and clinical alerts. FAIL strictly takes precedence over FLAG.*
{chr(10).join(gate_bullets)}

---

#### 2. LAYER 2: MACHINE LEARNING RISK SCORING
*Evaluates statistical graft failure hazard with HLA mismatch handled as a graded continuous risk feature.*
{chr(10).join(ml_bullets)}
{factors_text}

---

#### 3. LAYER 3: RAG GROUNDED CLINICAL EVIDENCE
*Grounds the clinical assessment and risk factors in peer-reviewed transplant compatibility guidelines.*
{evidence_text}

---
> ⚠️ **ACADEMIC RESEARCH PROTOTYPE DISCLAIMER**:
> This simulated dossier is for research and educational purposes only. It does not constitute formal medical advice or an authoritative allocation order. Clinical organ transplantation requires formal institutional transplant board authorization.
"""
        return full_explanation

