from typing import Optional
from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, get_optional_user
from app.schemas.soil import SoilAnalyzeRequest, SoilAnalyzeResponse
from app.services.soil_service import analyze_soil
from app.services.supabase_service import SupabaseRestClient


router = APIRouter(prefix="/api/soil", tags=["Soil & Fertilizer Advisory"])


@router.post("/analyze", response_model=SoilAnalyzeResponse)
async def analyze_soil_endpoint(
    payload: SoilAnalyzeRequest,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
    settings: Settings = Depends(get_settings),
):
    result = analyze_soil(payload)

    if user:
        db = SupabaseRestClient(settings, user)
        nutrient_map = {item.nutrient: item.model_dump() for item in result.nutrient_evaluations}
        record = await db.insert_record(
            "soil_reports",
            {
                "user_id": user.user_id,
                "nitrogen": payload.nitrogen,
                "phosphorus": payload.phosphorus,
                "potassium": payload.potassium,
                "ph": payload.ph,
                "crop_type": result.crop_type,
                "soil_type": result.soil_type,
                "organic_carbon": payload.organic_carbon,
                "nutrient_status": nutrient_map,
                "ph_classification": result.ph_classification,
                "advisory_payload": result.model_dump(),
            },
        )
        if record:
            result.saved_to_db = True
            result.record_id = str(record.get("id", ""))

    return result
