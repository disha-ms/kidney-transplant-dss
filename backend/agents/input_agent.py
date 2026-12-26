from typing import Dict, Any, Tuple
from ..app.schemas import DonorCreate, RecipientCreate

class InputAgent:
    def __init__(self):
        self.name = "Input Agent"
        self.description = "Validates, cleans, and normalizes patient and donor inputs."

    def run(self, donor_dict: Dict[str, Any], recipient_dict: Dict[str, Any]) -> Tuple[bool, Dict[str, Any], str]:
        """
        Validates and normalizes raw inputs, returning status (success/failure), 
        structured/cleaned data, and log messages.
        """
        logs = []
        logs.append(f"[{self.name}] Initiating input validation and cleaning...")

        try:
            # Create copies so caller dictionaries are not mutated unexpectedly
            d_copy = dict(donor_dict)
            r_copy = dict(recipient_dict)

            # 1. Donor/Recipient ID Validation
            d_id = str(d_copy.get("id", "")).strip()
            r_id = str(r_copy.get("id", "")).strip()
            if not d_id:
                raise ValueError("Donor ID cannot be empty.")
            if not r_id:
                raise ValueError("Recipient ID cannot be empty.")
            d_copy["id"] = d_id
            r_copy["id"] = r_id

            # 2. Blood group normalization
            d_bg = str(d_copy.get("blood_group", "")).strip().upper()
            r_bg = str(r_copy.get("blood_group", "")).strip().upper()
            
            if d_bg and d_bg[-1] not in ['+', '-']:
                d_bg += '+'
                logs.append(f"[{self.name}] Donor blood group normalized to {d_bg}")
            if r_bg and r_bg[-1] not in ['+', '-']:
                r_bg += '+'
                logs.append(f"[{self.name}] Recipient blood group normalized to {r_bg}")

            d_copy["blood_group"] = d_bg
            r_copy["blood_group"] = r_bg

            # 3. Gender normalization
            d_gender = str(d_copy.get("gender", "Other")).strip().capitalize()
            r_gender = str(r_copy.get("gender", "Other")).strip().capitalize()
            if d_gender not in ["Male", "Female", "Other"]:
                d_gender = "Other"
            if r_gender not in ["Male", "Female", "Other"]:
                r_gender = "Other"
            d_copy["gender"] = d_gender
            r_copy["gender"] = r_gender

            # 4. Crossmatch normalization
            r_cm = str(r_copy.get("crossmatch", "negative")).strip().lower()
            if r_cm not in ["positive", "negative"]:
                r_cm = "negative"
                logs.append(f"[{self.name}] Recipient crossmatch was invalid; defaulted to negative.")
            r_copy["crossmatch"] = r_cm

            # 5. Normalize HLA alleles to uppercase
            for hla_field in ["hla_a1", "hla_a2", "hla_b1", "hla_b2", "hla_dr1", "hla_dr2"]:
                if hla_field in d_copy:
                    d_copy[hla_field] = str(d_copy[hla_field]).strip().upper()
                if hla_field in r_copy:
                    r_copy[hla_field] = str(r_copy[hla_field]).strip().upper()

            # 6. Ensure numeric fields are converted and bounded
            d_copy["age"] = int(float(d_copy.get("age", 0)))
            r_copy["age"] = int(float(r_copy.get("age", 0)))
            r_copy["pra"] = float(r_copy.get("pra", 0.0))
            d_copy["creatinine"] = float(d_copy.get("creatinine", 1.0))
            r_copy["egfr"] = float(r_copy.get("egfr", 10.0))

            # 7. Pydantic validation checks
            validated_donor = DonorCreate(**d_copy)
            validated_recipient = RecipientCreate(**r_copy)
            
            logs.append(f"[{self.name}] Donor ({validated_donor.id}, {validated_donor.blood_group}, age {validated_donor.age}) and Recipient ({validated_recipient.id}, {validated_recipient.blood_group}, age {validated_recipient.age}, PRA {validated_recipient.pra}%) validated successfully.")
            
            return True, {
                "donor": validated_donor,
                "recipient": validated_recipient
            }, "\n".join(logs)

        except Exception as e:
            logs.append(f"[{self.name}] Input Validation Failed: {str(e)}")
            return False, {}, "\n".join(logs)

