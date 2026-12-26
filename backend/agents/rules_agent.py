from typing import Dict, Any, Tuple
from ..app.rules_engine import evaluate_rules

class RulesAgent:
    def __init__(self):
        self.name = "Rules Agent (Layer 1 Gate)"
        self.description = "Authoritative Layer 1 Deterministic Rules Gate (PASS / FLAG / FAIL). Enforces hard clinical exclusions (ABO, crossmatch/DSA, infection/malignancy) with strict FAIL precedence over FLAG."

    def run(self, donor: Any, recipient: Any, ml_risk_score: float = 0.0) -> Tuple[Dict[str, Any], str]:
        """
        Runs deterministic compatibility checks on the validated donor and recipient as an authoritative gate.
        """
        logs = []
        logs.append(f"[{self.name}] Initiating Layer 1 Authoritative Rules Gate...")
        
        # Evaluate matching rules
        results = evaluate_rules(donor, recipient, ml_risk_score)
        
        status = results.get("rules_status", "PASS")
        logs.append(f"[{self.name}] ABO Match: {results['abo_result'].upper()} (Hard Rule)")
        logs.append(f"[{self.name}] Crossmatch Status: {results['crossmatch'].upper()} (Hard Rule)")
        logs.append(f"[{self.name}] HLA Antigen Distance: {results['hla_mismatch']}/6 loci (Handled as Layer 2 graded ML risk)")
        logs.append(f"[{self.name}] PRA Categorization: {results['pra_category']}")
        
        if results.get("contraindications"):
            for contra in results["contraindications"]:
                logs.append(f"[{self.name}] CRITICAL EXCLUSION (FAIL): {contra}")
        
        if results.get("advisory_flags"):
            for adv in results["advisory_flags"]:
                logs.append(f"[{self.name}] CLINICAL ADVISORY (FLAG): {adv}")
        
        logs.append(f"[{self.name}] LAYER 1 GATE OUTCOME: [{status}] (FAIL precedence: {'YES' if results.get('contraindications') else 'N/A'})")
        logs.append(f"[{self.name}] Assigned Eligibility Tier: {results['tier']}")
        
        return results, "\n".join(logs)
