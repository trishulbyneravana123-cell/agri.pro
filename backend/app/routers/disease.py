from typing import Optional
from fastapi import APIRouter, Depends, File, UploadFile

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, get_optional_user
from app.schemas.disease import DiseasePredictionResponse
from app.services.disease_service import predict_disease
from app.services.supabase_service import SupabaseRestClient


router = APIRouter(prefix="/api/disease", tags=["Plant Disease Detection"])


@router.post("/predict", response_model=DiseasePredictionResponse)
async def predict_disease_endpoint(
    file: UploadFile = File(..., description="JPEG or PNG leaf image"),
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
    settings: Settings = Depends(get_settings),
):
    content = await file.read()
    filename = file.filename or "uploaded_leaf.jpg"
    result = predict_disease(content, filename, file.content_type, settings)

    if user and result.model_available and result.predicted_class and result.confidence is not None:
        db = SupabaseRestClient(settings, user)
        record = await db.insert_record(
            "disease_predictions",
            {
                "user_id": user.user_id,
                "image_filename": filename,
                "predicted_class": result.predicted_class,
                "crop_name": result.crop_name,
                "disease_name": result.disease_name,
                "confidence": result.confidence,
                "is_low_confidence": result.is_low_confidence,
                "symptoms": result.basic_symptoms,
                "prevention_guidance": result.prevention_guidance,
                "model_version": result.model_version or "mobilenetv2-v1",
                "warnings": result.warnings,
            },
        )
        if record:
            result.saved_to_db = True
            result.record_id = str(record.get("id", ""))

    return result
