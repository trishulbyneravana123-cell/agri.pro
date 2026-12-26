from typing import List, Literal, Optional
from pydantic import BaseModel, Field


SupportedLanguage = Literal["en", "kn", "hi"]


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    language: SupportedLanguage = "en"
    session_id: Optional[str] = None
    history: List[ChatTurn] = Field(default_factory=list, max_length=20)


class ChatResponse(BaseModel):
    configured: bool
    reply: str
    language: SupportedLanguage
    model_used: Optional[str] = None
    session_id: Optional[str] = None
    disclaimer: str
    saved_to_db: bool = False
