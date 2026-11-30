import os
from pathlib import Path
from pydantic_settings import BaseSettings
from typing import Optional
from dotenv import load_dotenv

# Automatically locate and load .env from project root or backend folder
root_dir = Path(__file__).resolve().parent.parent.parent.parent
backend_dir = Path(__file__).resolve().parent.parent.parent

for candidate in [backend_dir / ".env", root_dir / ".env", Path(".env")]:
    if candidate.exists():
        load_dotenv(dotenv_path=candidate, override=False)

class Settings(BaseSettings):
    PROJECT_NAME: str = "V-Explore Travel Cost Sheet System"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "vexplore-travel-cost-sheet-secret-key-2026")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day
    ALGORITHM: str = "HS256"
    
    # Database: SQLite by default
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        "sqlite:///./travel_cost_sheet.db"
    )
    
    # SMTP Automated Email Settings (configured via .env)
    SMTP_HOST: Optional[str] = os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: Optional[str] = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD: Optional[str] = os.getenv("SMTP_PASSWORD", "")
    EMAILS_FROM_EMAIL: Optional[str] = os.getenv("EMAILS_FROM_EMAIL") or os.getenv("SMTP_USER", "notifications@vexplore.com")
    EMAILS_FROM_NAME: Optional[str] = os.getenv("EMAILS_FROM_NAME", "V-Explore Notifications")

    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()
