from typing import Dict, Any, Tuple, List, Optional
from ..rag.retrieve import retrieve_evidence

class RetrievalAgent:
    def __init__(self):
        self.name = "Retrieval Agent"
        self.description = "Queries the local medical knowledge base for guidelines supporting the match assessment."
        self.last_grounding_status: str = "VERIFIED"

    def determine_grounding_status(self, evidence: List[Any], min_score: float = 0.15) -> str:
        """
        Assigns grounding status:
        - VERIFIED: Valid supporting evidence found above minimum relevance threshold
        - INSUFFICIENT: Supporting evidence not found or below relevance threshold
        """
        if not evidence:
            return "INSUFFICIENT"
        max_score = max((getattr(item, "relevance_score", 0.0) for item in evidence), default=0.0)
        return "VERIFIED" if max_score >= min_score else "INSUFFICIENT"

    def run(
        self,
        donor: Any,
        recipient: Any,
        rule_results: Dict[str, Any],
        risk_results: Optional[Dict[str, Any]] = None
    ) -> Tuple[List[Any], str]:
        """
        Formulates search terms guided by:
        1. Triggered Layer 1 deterministic rule IDs (contraindications and advisory flags)
        2. Important Layer 2 ML/SHAP risk factors
        3. Core donor-recipient immunological parameters
        Queries the RAG index, deduplicates passages, and computes grounding status.
        """
        logs = []
        logs.append(f"[{self.name}] Formulating guided knowledge-base queries...")

        # 1. Inspect Triggered Layer 1 Rules
        contraindications = rule_results.get("contraindications", [])
        advisory_flags = rule_results.get("advisory_flags", [])
        rule_flags = rule_results.get("rule_flags", [])
        all_rule_texts = " ".join(contraindications + advisory_flags + rule_flags).lower()

        # 2. Inspect Important Layer 2 ML / SHAP Features
        top_shap_features = []
        if risk_results and isinstance(risk_results, dict):
            shap_data = risk_results.get("shap_explanation")
            if shap_data:
                if isinstance(shap_data, dict):
                    feats = shap_data.get("features", [])
                elif hasattr(shap_data, "features"):
                    feats = shap_data.features
                else:
                    feats = []
                # Top features pushing risk higher (contribution > 0)
                risk_pushers = [
                    f.get("feature") if isinstance(f, dict) else getattr(f, "feature", "")
                    for f in feats
                    if (f.get("contribution", 0) if isinstance(f, dict) else getattr(f, "contribution", 0)) > 0.05
                ]
                top_shap_features.extend(risk_pushers[:3])

            # Also inspect risk_factors
            for rf in risk_results.get("risk_factors", []):
                rf_name = rf.get("name", "") if isinstance(rf, dict) else getattr(rf, "name", "")
                rf_sev = rf.get("severity", "") if isinstance(rf, dict) else getattr(rf, "severity", "")
                if rf_sev in ["HIGH", "MEDIUM"]:
                    top_shap_features.append(rf_name.lower())

        logs.append(f"[{self.name}] Triggered rule concepts: {len(contraindications)} contraindications, {len(advisory_flags)} advisory flags")
        if top_shap_features:
            logs.append(f"[{self.name}] Key ML/SHAP risk drivers: {', '.join(top_shap_features[:4])}")

        # 3. Formulate Targeted Topic Queries
        targeted_searches = []

        # (A) ABO Blood Group Compatibility / Incompatibility
        if rule_results.get("abo_result") == "incompatible" or "abo" in all_rule_texts:
            targeted_searches.append((
                "ABO incompatible transplant desensitization protocol IVIG plasmapheresis rituximab",
                "ABO Incompatibility & Desensitization",
                "Rule: ABO Incompatibility"
            ))
        else:
            targeted_searches.append((
                "ABO blood group compatibility guidelines universal donor recipient Rh factor",
                "ABO Blood Group Compatibility",
                "Compatibility Protocol"
            ))

        # (B) Crossmatch & Hyperacute Rejection
        if str(rule_results.get("crossmatch", "")).lower() == "positive" or "crossmatch" in all_rule_texts:
            targeted_searches.append((
                "positive crossmatch absolute immunologic contraindication donor-specific antibodies hyperacute rejection",
                "Crossmatch & Hyperacute Barrier",
                "Rule: Positive Crossmatch"
            ))
        else:
            targeted_searches.append((
                "physical crossmatch negative crossmatch donor lymphocytes T-cells B-cells",
                "Crossmatch Protocol",
                "Compatibility Protocol"
            ))

        # (C) HLA Histocompatibility & Graded Mismatch
        hla_mismatch = rule_results.get("hla_mismatch", 0)
        if hla_mismatch >= 3 or any("hla" in f for f in top_shap_features) or "hla" in all_rule_texts:
            targeted_searches.append((
                "HLA mismatching 6-antigen matching HLA-A HLA-B HLA-DR donor-specific antibodies acute rejection",
                "HLA Histocompatibility",
                f"ML Risk / Advisory: HLA Mismatch ({hla_mismatch}/6)"
            ))

        # (D) PRA Sensitization
        pra_cat = rule_results.get("pra_category", "")
        if pra_cat != "Low sensitization" or any("pra" in f for f in top_shap_features) or "pra" in all_rule_texts:
            targeted_searches.append((
                "Percent Reactive Antibody PRA sensitization high PRA antibody-mediated rejection desensitization",
                "PRA Sensitization",
                f"Clinical Advisory: {pra_cat}"
            ))

        # (E) Active Infection Contraindications
        if "infection" in all_rule_texts or any("infection" in f for f in top_shap_features):
            targeted_searches.append((
                "active systemic infection donor recipient contraindication sepsis immunosuppression",
                "Infection Contraindication",
                "Rule: Active Infection"
            ))

        # (F) Active Malignancy Contraindications
        if "malignancy" in all_rule_texts or any("malignancy" in f for f in top_shap_features):
            targeted_searches.append((
                "active malignancy immunosuppression tumor recurrence donor transmission exclusion",
                "Malignancy Contraindication",
                "Rule: Active Malignancy"
            ))

        # (G) Comorbidity Exclusions (Cardiovascular, TB, HIV)
        if any(w in all_rule_texts for w in ["cardiovascular", "tuberculosis", "hiv", "comorbidit"]):
            targeted_searches.append((
                "severe untreated comorbidities advanced cardiovascular disease active tuberculosis contraindications",
                "Comorbidity Exclusions",
                "Rule: Severe Comorbidities"
            ))

        # (H) Donor Creatinine / Renal Function
        d_creat = getattr(donor, "creatinine", 1.0)
        if d_creat > 2.0 or any("creatinine" in f for f in top_shap_features) or "creatinine" in all_rule_texts:
            targeted_searches.append((
                "donor creatinine delayed graft function expanded criteria donor renal transplantation",
                "Donor Renal Quality & DGF",
                f"ML Risk / Advisory: Elevated Creatinine ({d_creat:.2f} mg/dL)"
            ))

        # (I) Age Disparity / Extremes
        if any("age" in f for f in top_shap_features) or any(w in all_rule_texts for w in ["age gap", "geriatric", "expanded criteria"]):
            targeted_searches.append((
                "expanded criteria donor age difference geriatric recipient long-term graft survival",
                "Age Disparity & Donor Quality",
                "Clinical Advisory: Age Considerations"
            ))

        # 4. Execute Multi-Topic Retrieval & Deduplicate
        seen_passages = {}
        for query_text, topic_label, supported_finding in targeted_searches:
            raw_items = retrieve_evidence(query_text, top_k=2, topic=topic_label)
            for item in raw_items:
                # Key by passage text snippet to avoid duplicate chunks
                norm_text = item.passage.strip()[:100]
                if norm_text not in seen_passages or item.relevance_score > seen_passages[norm_text].relevance_score:
                    item.topic = topic_label
                    seen_passages[norm_text] = item

        # Sort deduplicated evidence by relevance descending
        evidence = sorted(seen_passages.values(), key=lambda x: x.relevance_score, reverse=True)
        # Cap at top 4 most relevant distinct passages
        evidence = evidence[:4]

        # 5. Determine Grounding Status (VERIFIED vs INSUFFICIENT)
        grounding_status = self.determine_grounding_status(evidence, min_score=0.15)
        self.last_grounding_status = grounding_status

        logs.append(f"[{self.name}] Retrieved {len(evidence)} unique evidence passages from knowledge base.")
        logs.append(f"[{self.name}] Grounding Status: [{grounding_status}]")

        for idx, item in enumerate(evidence):
            logs.append(
                f"[{self.name}] Citation {idx + 1}: {item.source} (p. {item.page or 1}, Score: {item.relevance_score:.3f}, Topic: '{item.topic}')"
            )

        return evidence, "\n".join(logs)
