from typing import Optional
from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, get_optional_user
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.gemini_service import generate_chat_reply
from app.services.supabase_service import SupabaseRestClient


router = APIRouter(prefix="/api", tags=["AI Farming Assistant"])


@router.post("/chat", response_model=ChatResponse)
async def chat_endpoint(
    payload: ChatRequest,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
    settings: Settings = Depends(get_settings),
):
    result = generate_chat_reply(payload, settings)

    if user and result.configured:
        db = SupabaseRestClient(settings, user)
        session_id = await db.ensure_chat_session(
            payload.session_id,
            title=payload.message.strip(),
            language=payload.language,
        )
        if session_id:
            result.session_id = session_id
            user_saved = await db.insert_record(
                "chat_messages",
                {
                    "session_id": session_id,
                    "user_id": user.user_id,
                    "role": "user",
                    "content": payload.message,
                    "language": payload.language,
                },
            )
            assistant_saved = await db.insert_record(
                "chat_messages",
                {
                    "session_id": session_id,
                    "user_id": user.user_id,
                    "role": "assistant",
                    "content": result.reply,
                    "language": payload.language,
                    "metadata": {"model_used": result.model_used},
                },
            )
            result.saved_to_db = bool(user_saved and assistant_saved)

    return result
