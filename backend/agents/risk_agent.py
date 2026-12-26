from typing import Dict, Any, Tuple
from ..ml.predict import predict_risk

class RiskAgent:
    def __init__(self):
        self.name = "Risk Agent"
        self.description = "Calculates probabilistic risk scores and explainable risk factors using trained machine learning models."

    def run(self, donor: Any, recipient: Any) -> Tuple[Dict[str, Any], str]:
        """
        Runs the ML model predictor to calculate transplant risk scores, prediction probability,
        and explainable risk factors.
        """
        logs = []
        logs.append(f"[{self.name}] Fetching transplant risk prediction and risk drivers...")
        
        prediction = predict_risk(donor, recipient)
        
        logs.append(f"[{self.name}] Research Risk Score: {prediction['risk_score'] * 100:.2f}% (Probability: {prediction.get('prediction_probability', prediction['risk_score']):.4f})")
        logs.append(f"[{self.name}] Model Utilized: {prediction['model_used']}")
        if prediction.get("is_heuristic"):
            logs.append(f"[{self.name}] Warning: ML weights missing or fallback triggered. Using Heuristic Fallback Engine.")

        risk_factors = prediction.get("risk_factors", [])
        logs.append(f"[{self.name}] Evaluated {len(risk_factors)} explainable risk factors.")
        for rf in risk_factors[:3]:
            logs.append(f"[{self.name}] Risk Factor: [{rf['severity']}] {rf['name']} -> {rf['impact']}")
            
        return prediction, "\n".join(logs)

