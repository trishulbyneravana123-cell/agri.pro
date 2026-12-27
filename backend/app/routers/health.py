from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.services.model_registry import registry


router = APIRouter(tags=["Health"])


@router.get("/health")
async def root_health_check():
    return {
        "status": "ok",
        "service": "agrisense-ai-backend",
    }


@router.get("/ready")
async def readiness_check():
    return {
        "status": "ready" if registry.crop_model is not None else "degraded",
        "crop_model_loaded": registry.crop_model is not None,
        "disease_model_loaded": registry.disease_model is not None,
    }


@router.get("/api/health")
async def health_check(settings: Settings = Depends(get_settings)):
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.environment,
        "integrations": {
            "gemini_configured": bool(settings.gemini_api_key.strip()),
            "supabase_configured": bool(
                settings.supabase_url.strip() and settings.effective_supabase_key
            ),
        },
        "models": {
            "crop_recommendation": {
                "available": registry.crop_model is not None,
                "model_name": registry.crop_metadata.get("selected_model_name"),
                "model_version": registry.crop_metadata.get("model_version"),
                "unavailable_reason": registry.crop_unavailable_reason,
            },
            "plant_disease": {
                "available": registry.disease_model is not None,
                "supported_classes_count": len(registry.disease_labels),
                "model_version": registry.disease_metadata.get("model_version"),
                "unavailable_reason": registry.disease_unavailable_reason,
            },
        },
    }
