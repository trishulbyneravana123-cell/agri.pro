import asyncio
from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, get_required_user
from app.schemas.history import HistoryResponse, HistorySummaryCounts
from app.services.supabase_service import SupabaseRestClient


router = APIRouter(prefix="/api", tags=["Prediction History"])


@router.get("/history", response_model=HistoryResponse)
async def get_history_endpoint(
    limit: int = 50,
    user: AuthenticatedUser = Depends(get_required_user),
    settings: Settings = Depends(get_settings),
):
    safe_limit = max(1, min(limit, 100))
    db = SupabaseRestClient(settings, user)

    crops, diseases, soils, chats = await asyncio.gather(
        db.select_user_records("crop_predictions", "created_at", safe_limit, raise_on_error=True),
        db.select_user_records("disease_predictions", "created_at", safe_limit, raise_on_error=True),
        db.select_user_records("soil_reports", "created_at", safe_limit, raise_on_error=True),
        db.select_user_records("chat_sessions", "updated_at", safe_limit, raise_on_error=True),
    )

    return HistoryResponse(
        counts=HistorySummaryCounts(
            crop_predictions=len(crops),
            disease_predictions=len(diseases),
            soil_reports=len(soils),
            chat_sessions=len(chats),
        ),
        crop_predictions=crops,
        disease_predictions=diseases,
        soil_reports=soils,
        chat_sessions=chats,
    )
