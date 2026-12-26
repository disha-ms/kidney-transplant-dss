import os
# pyrefly: ignore [missing-import]
from dotenv import load_dotenv

# Load env variables if .env exists
load_dotenv()

class Settings:
    # App General Config
    APP_NAME: str = "Kidney Transplant Decision Support System"
    DEBUG: bool = True
    API_V1_STR: str = "/api"
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./kidney_transplant.db")
    
    # Configurable Medical Thresholds
    # PRA Categories (Percent Reactive Antibody)
    PRA_LOW_THRESHOLD: float = 20.0       # below 20% is low sensitization
    PRA_HIGH_THRESHOLD: float = 80.0      # above 80% is high sensitization, 20-80 is moderate
    
    # HLA Mismatch thresholds for Ideal Match
    IDEAL_HLA_MISMATCH_MAX: int = 2       # maximum HLA mismatch for ideal (e.g. <= 2)
    
    # Age Difference threshold (for warnings / monitor, e.g. donor-recipient age delta)
    AGE_DIFFERENCE_WARN_THRESHOLD: int = 30
    
    # ML Prediction Risk Thresholds (for warning / high risk classification)
    ML_HIGH_RISK_THRESHOLD: float = 0.50  # Risk score >= 0.50 triggers high-risk tier if not overridden by rules
    ML_MODERATE_RISK_THRESHOLD: float = 0.20 # Risk score >= 0.20 is moderate risk
    
    # Absolute Contraindications List (Configurable)
    # The recipient and donor checks for these will trigger 'NOT ELIGIBLE'
    ABSOLUTE_CONTRAINDICATIONS: list[str] = ["active infection", "active malignancy", "untreated HIV"]
    
    # RAG Settings
    KNOWLEDGE_BASE_DIR: str = os.getenv("KNOWLEDGE_BASE_DIR", "./knowledge_base")
    VECTOR_STORE_DIR: str = os.getenv("VECTOR_STORE_DIR", "./vector_store")
    RAG_TOP_K: int = 3
    EMBEDDING_MODEL_NAME: str = "all-MiniLM-L6-v2"
    
    # LLM Settings for Explanation Agent
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    # If no API keys are provided, system falls back to Local Template Explanation Agent
    FALLBACK_TO_LOCAL_LLM: bool = True
settings = Settings()
