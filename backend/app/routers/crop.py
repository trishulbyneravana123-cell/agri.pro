from typing import Optional
from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, get_optional_user
from app.schemas.crop import CropPredictionRequest, CropPredictionResponse
from app.services.crop_service import predict_crop
from app.services.supabase_service import SupabaseRestClient


router = APIRouter(prefix="/api/crop", tags=["Crop Recommendation"])


@router.post("/predict", response_model=CropPredictionResponse)
async def predict_crop_endpoint(
    payload: CropPredictionRequest,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
    settings: Settings = Depends(get_settings),
):
    result = predict_crop(payload)

    if user and result.model_available and result.recommended_crop:
        db = SupabaseRestClient(settings, user)
        record = await db.insert_record(
            "crop_predictions",
            {
                "user_id": user.user_id,
                "nitrogen": payload.nitrogen,
                "phosphorus": payload.phosphorus,
                "potassium": payload.potassium,
                "temperature": payload.temperature,
                "humidity": payload.humidity,
                "ph": payload.ph,
                "rainfall": payload.rainfall,
                "recommended_crop": result.recommended_crop,
                "top_predictions": [item.model_dump() for item in result.top_predictions],
                "confidence": result.confidence,
                "model_name": result.model_name or "unknown",
                "model_version": result.model_version or "unversioned",
                "explanation": result.general_crop_explanation,
            },
        )
        if record:
            result.saved_to_db = True
            result.record_id = str(record.get("id", ""))

    return result
