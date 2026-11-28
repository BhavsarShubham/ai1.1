from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", extra="ignore")

    APP_NAME: str = "Enterprise AI Assistant"
    APP_VERSION: str = "1.0.0"
    
    # Server settings (loaded from .env)
    HOST: str
    PORT: int
    DEBUG: bool
    
    # Storage and paths
    BASE_DIR: Path = BASE_DIR
    DOCUMENTS_DIR: Path = BASE_DIR / "documents"
    STORAGE_DIR: Path = BASE_DIR / "storage"
    DATABASE_URL: str
    
    # AI Engine settings (loaded from .env)
    DEFAULT_LLM_PROVIDER: str
    DEFAULT_MODEL_NAME: str
    
    # API Keys (loaded from .env)
    GOOGLE_API_KEY: str
    OPENAI_API_KEY: str
    
    # RAG Settings
    CHUNK_SIZE: int = 800
    CHUNK_OVERLAP: int = 150
    EMBEDDING_PROVIDER: str
    
    # Agent settings
    MAX_AGENT_ITERATIONS: int = 6

settings = Settings()

# Ensure required directories exist
settings.DOCUMENTS_DIR.mkdir(parents=True, exist_ok=True)
settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)

