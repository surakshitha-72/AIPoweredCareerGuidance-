"""Application configuration loaded from environment variables."""

from functools import lru_cache
import os
from pathlib import Path
from typing import Optional

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for AI Powered Career Guidance."""

    APP_NAME: str = "AI Powered Career Guidance"
    APP_URL: Optional[str] = ""
    ENVIRONMENT: str = "development"
    PORT: int = 8080

    # Google Gemini API (server-side only, injected via AI Studio Secrets or .env)
    GEMINI_API_KEY: Optional[str] = ""
    GEMINI_MODEL: str = "gemini-4-hydrogen"

    # Firebase / Firestore (falls back to firebase-applet-config.json when unset)
    FIREBASE_PROJECT_ID: Optional[str] = ""
    FIREBASE_DATABASE_ID: Optional[str] = ""
    GOOGLE_APPLICATION_CREDENTIALS: Optional[str] = ""

    # Upload & Security Limits
    MAX_UPLOAD_BYTES: int = 10 * 1024 * 1024  # 10 MB
    UPLOAD_DIR: str = "/tmp/career_guidance_uploads"
    ALLOWED_ORIGINS: str = "http://localhost:3000,http://localhost:8080,http://127.0.0.1:3000,http://127.0.0.1:8080"
    RATE_LIMIT_DEFAULT: str = "60/minute"
    RATE_LIMIT_AI: str = "12/minute"

    # Optional Authorized Job Feed APIs (not required when ENABLE_SAMPLE_JOBS=true)
    AUTHORIZED_JOB_FEED_URL: Optional[str] = ""
    AUTHORIZED_JOB_FEED_API_KEY: Optional[str] = ""
    ENABLE_SAMPLE_JOBS: bool = True

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("PORT", mode="before")
    @classmethod
    def _default_port_if_empty(cls, v):
        if v is None or str(v).strip() == "":
            return 8080
        return v

    @field_validator("MAX_UPLOAD_BYTES", mode="before")
    @classmethod
    def _default_max_upload_if_empty(cls, v):
        if v is None or str(v).strip() == "":
            return 10 * 1024 * 1024
        return v

    @field_validator("ENABLE_SAMPLE_JOBS", mode="before")
    @classmethod
    def _default_sample_jobs_if_empty(cls, v):
        if v is None or str(v).strip() == "":
            return True
        return v

    @field_validator("GEMINI_MODEL", mode="before")
    @classmethod
    def _default_gemini_model_if_empty(cls, v):
        if v is None or str(v).strip() == "":
            return "gemini-4-hydrogen"
        return str(v).strip()

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def _default_origins_if_empty(cls, v):
        if v is None or str(v).strip() == "":
            return "http://localhost:3000,http://localhost:8080,http://127.0.0.1:3000,http://127.0.0.1:8080"
        return str(v)

    @property
    def allowed_origins_list(self) -> list[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    @property
    def upload_path(self) -> Path:
        path = Path(self.UPLOAD_DIR).resolve()
        path.mkdir(parents=True, exist_ok=True)
        return path


@lru_cache
def get_settings() -> Settings:
    return Settings()


def resolve_gemini_api_key() -> str:
    """Resolve GEMINI_API_KEY dynamically from runtime environment or .env settings."""
    candidates = [
        os.environ.get("GEMINI_API_KEY", ""),
        os.environ.get("GOOGLE_API_KEY", ""),
        get_settings().GEMINI_API_KEY or "",
    ]
    for raw in candidates:
        cleaned = raw.strip().strip('"').strip("'")
        if cleaned and cleaned != "MY_GEMINI_API_KEY":
            return cleaned
    return ""
