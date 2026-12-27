from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "AgriSense AI API"
    app_version: str = "1.0.0"
    environment: str = "development"

    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000,https://agrisenseai-red.vercel.app"

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"

    supabase_url: str = ""
    supabase_key: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""

    crop_model_path: str = "models/crop_recommendation_model.joblib"
    crop_metadata_path: str = "models/crop_model_metadata.json"
    disease_model_path: str = "models/plant_disease_mobilenetv2.keras"
    disease_labels_path: str = "models/disease_class_labels.json"
    disease_metadata_path: str = "models/disease_model_metadata.json"

    max_image_size_mb: int = 5
    disease_confidence_threshold: float = 0.60
    allow_guest_inference: bool = True

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def effective_supabase_key(self) -> str:
        return (self.supabase_key or self.supabase_anon_key).strip()

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def max_image_size_bytes(self) -> int:
        return self.max_image_size_mb * 1024 * 1024

    def resolve_path(self, raw_path: str) -> Path:
        path = Path(raw_path)
        return path if path.is_absolute() else (BASE_DIR / path)


@lru_cache()
def get_settings() -> Settings:
    return Settings()
