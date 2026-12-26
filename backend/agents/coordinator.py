import time
from typing import Dict, Any, Tuple, List

from .input_agent import InputAgent
from .rules_agent import RulesAgent
from .risk_agent import RiskAgent
from .retrieval_agent import RetrievalAgent
from .explanation_agent import ExplanationAgent

class AgentCoordinator:
    def __init__(self):
        self.input_agent = InputAgent()
        self.rules_agent = RulesAgent()
        self.risk_agent = RiskAgent()
        self.retrieval_agent = RetrievalAgent()
        self.explanation_agent = ExplanationAgent()

    def run_orchestration(self, donor_raw: Dict[str, Any], recipient_raw: Dict[str, Any]) -> Tuple[Dict[str, Any], List[Dict[str, str]]]:
        """
        Coordinates the step-by-step multi-agent transplant matching assessment pipeline.
        Returns the compiled assessment results and a list of step execution logs.
        """
        steps = []
        logs = []

        def add_step(name: str, status: str, message: str, elapsed_ms: float = 0.0):
            steps.append({
                "agent": name,
                "status": status,
                "message": message,
                "elapsed_ms": round(elapsed_ms, 2)
            })

        # ----------------------------------------------------
        # Step 1: Input Validation
        # ----------------------------------------------------
        start_time = time.time()
        success, cleaned_data, input_logs = self.input_agent.run(donor_raw, recipient_raw)
        elapsed = (time.time() - start_time) * 1000
        logs.append(input_logs)
        
        if not success:
            add_step("Input Agent", "failed", "Validation error in recipient or donor inputs.", elapsed)
            raise ValueError(f"Input agent validation failed. Details: {input_logs}")
            
        add_step("Input Agent", "completed", "Input features validated and normalized.", elapsed)
        donor = cleaned_data["donor"]
        recipient = cleaned_data["recipient"]

        # ----------------------------------------------------
        # LAYER 1: Rules Agent (Deterministic Rules Gate - Authoritative)
        # Evaluates PASS / FLAG / FAIL (FAIL strictly supersedes FLAG)
        # ----------------------------------------------------
        start_time = time.time()
        rule_results, rules_logs = self.rules_agent.run(donor, recipient)
        elapsed = (time.time() - start_time) * 1000
        logs.append(rules_logs)
        gate_status = rule_results.get("rules_status", "PASS")
        add_step("Rules Agent (Layer 1 Gate)", "completed", f"Layer 1 Gate: [{gate_status}] - {rule_results['tier']}.", elapsed)

        # ----------------------------------------------------
        # LAYER 2: Risk Agent (Machine Learning Risk Scoring)
        # Evaluates statistical graft failure risk; HLA mismatch graded
        # ----------------------------------------------------
        start_time = time.time()
        risk_results, risk_logs = self.risk_agent.run(donor, recipient)
        elapsed = (time.time() - start_time) * 1000
        logs.append(risk_logs)
        add_step("Risk Agent (Layer 2 ML)", "completed", f"Layer 2 ML graft failure risk predicted: {risk_results['risk_score']*100:.1f}%.", elapsed)

        # ----------------------------------------------------
        # LAYER 3A: Retrieval Agent (RAG Clinical Guidelines Index)
        # Guided by Layer 1 triggered rules & Layer 2 ML/SHAP risk features
        # ----------------------------------------------------
        start_time = time.time()
        evidence_results, retrieval_logs = self.retrieval_agent.run(donor, recipient, rule_results, risk_results=risk_results)
        elapsed = (time.time() - start_time) * 1000
        logs.append(retrieval_logs)
        grounding_status = getattr(self.retrieval_agent, 'last_grounding_status', 'VERIFIED')
        add_step("Retrieval Agent (Layer 3 RAG)", "completed", f"Layer 3 RAG queried: Retrieved {len(evidence_results)} evidence citations (Grounding: [{grounding_status}]).", elapsed)

        # ----------------------------------------------------
        # LAYER 3B: Explanation Agent (3-Layer Grounded Synthesis)
        # ----------------------------------------------------
        start_time = time.time()
        explanation, explanation_logs = self.explanation_agent.run(
            donor, recipient, rule_results, risk_results, evidence_results, grounding_status=grounding_status
        )
        elapsed = (time.time() - start_time) * 1000
        logs.append(explanation_logs)
        add_step("Explanation Agent (Layer 3 Synthesis)", "completed", f"Layer 3 clinical summary generated with grounded citations (Status: {grounding_status}).", elapsed)

        # Build combined output matching schemas.AssessmentResponse
        final_assessment = {
            "donor_id": donor.id,
            "recipient_id": recipient.id,
            "tier": rule_results["tier"],
            "rules_status": gate_status,
            "risk_score": risk_results["risk_score"],
            "prediction_probability": risk_results.get("prediction_probability", risk_results["risk_score"]),
            "abo_result": rule_results["abo_result"],
            "hla_mismatch": rule_results["hla_mismatch"],
            "hla_mismatch_a": rule_results["hla_mismatch_a"],
            "hla_mismatch_b": rule_results["hla_mismatch_b"],
            "hla_mismatch_dr": rule_results["hla_mismatch_dr"],
            "pra_category": rule_results["pra_category"],
            "crossmatch": rule_results["crossmatch"],
            "rule_flags": rule_results["rule_flags"],
            "contraindications": rule_results.get("contraindications", []),
            "advisory_flags": rule_results.get("advisory_flags", []),
            "risk_factors": risk_results.get("risk_factors", []),
            "shap_explanation": risk_results.get("shap_explanation", None),
            "evidence": evidence_results,
            "grounding_status": grounding_status,
            "explanation": explanation,
            "requires_clinician_review": rule_results["requires_clinician_review"]
        }

        return final_assessment, steps

