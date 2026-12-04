"""Configuration management for ScamRakshak AI backend."""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
# Load backend/.env first, then fallback to project root .env
load_dotenv(BASE_DIR / ".env", override=True)
load_dotenv(BASE_DIR.parent / ".env", override=False)


class Settings:
    """Application settings loaded from environment variables."""

    @property
    def gemini_api_key(self) -> str:
        return os.getenv("GEMINI_API_KEY", "").strip()

    @property
    def gemini_model(self) -> str:
        return os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"

    @property
    def gemini_timeout_seconds(self) -> float:
        raw = os.getenv("GEMINI_TIMEOUT_SECONDS", "25").strip()
        try:
            return max(5.0, float(raw))
        except ValueError:
            return 25.0

    @property
    def database_path(self) -> str:
        raw = os.getenv("DATABASE_PATH", "./scamrakshak.db").strip()
        path = Path(raw)
        if not path.is_absolute():
            path = BASE_DIR / path
        return str(path)

    @property
    def cors_origins(self) -> list[str]:
        raw = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,https://scamrakshak-ai-frontend.vercel.app",
        )
        origins = [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]
        return origins or ["http://localhost:5173", "https://scamrakshak-ai-frontend.vercel.app"]

    def is_gemini_configured(self) -> bool:
        key = self.gemini_api_key
        return bool(key and key != "your_gemini_api_key_here")


settings = Settings()
