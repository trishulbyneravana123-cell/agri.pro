from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from app.core.config import Settings
from app.schemas.chat import ChatRequest, ChatResponse, SupportedLanguage


LANGUAGE_NAMES = {
    "en": "English",
    "kn": "Kannada (ಕನ್ನಡ)",
    "hi": "Hindi (हिन्दी)",
}

CHAT_DISCLAIMER = (
    "AgriSense Assistant provides general agricultural information and educational guidance. "
    "Always verify chemical dosages, seed varieties, and pest interventions with your local Krishi Vigyan Kendra (KVK) or agricultural extension officer."
)


def _build_system_instruction(language: SupportedLanguage) -> str:
    lang_label = LANGUAGE_NAMES.get(language, "English")
    return (
        "You are AgriSense Assistant, a farmer-friendly agricultural decision-support assistant. "
        f"Respond clearly in {lang_label}. "
        "Follow these strict principles:\n"
        "1. Focus exclusively on agriculture, crops, soil health, irrigation, weather resilience, and sustainable farming.\n"
        "2. Explain concepts in simple, practical, farmer-friendly language using clean headings or bullet points.\n"
        "3. Never fabricate statistics, research citations, weather forecasts, or field measurements.\n"
        "4. Explicitly acknowledge uncertainty when local soil lab tests, cultivar details, or field inspections are missing.\n"
        "5. Never prescribe unsafe, banned, or unverified exact pesticide/chemical dosages; advise consulting a licensed local agronomist or Krishi Vigyan Kendra (KVK) for chemical prescriptions.\n"
        "6. Recommend local agricultural experts when symptoms look severe or ambiguous.\n"
        "7. Do not ask for or store unnecessary personal or financial information."
    )


def generate_chat_reply(payload: ChatRequest, settings: Settings) -> ChatResponse:
    if not settings.gemini_api_key.strip():
        return ChatResponse(
            configured=False,
            reply=(
                "Google Gemini API key is not configured on the backend (`GEMINI_API_KEY` is missing). "
                "Add a valid `GEMINI_API_KEY` to `backend/.env` and restart the FastAPI server to enable "
                "AgriSense Assistant."
            ),
            language=payload.language,
            model_used=None,
            session_id=payload.session_id,
            disclaimer=CHAT_DISCLAIMER,
            saved_to_db=False,
        )

    client = genai.Client(
        api_key=settings.gemini_api_key.strip(),
        http_options=types.HttpOptions(timeout=20_000),
    )

    contents = []
    for turn in payload.history:
        role = "user" if turn.role == "user" else "model"
        contents.append(types.Content(role=role, parts=[types.Part.from_text(text=turn.content)]))
    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=payload.message)]))

    try:
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=_build_system_instruction(payload.language),
                temperature=0.4,
                max_output_tokens=1024,
            ),
        )
        reply_text = (response.text or "").strip()
        if not reply_text:
            reply_text = (
                "I could not generate a complete response for that query. "
                "Please rephrase your farming question or consult a local agricultural specialist."
            )

        return ChatResponse(
            configured=True,
            reply=reply_text,
            language=payload.language,
            model_used=settings.gemini_model,
            session_id=payload.session_id,
            disclaimer=CHAT_DISCLAIMER,
            saved_to_db=False,
        )
    except genai_errors.APIError as exc:
        code = getattr(exc, "code", None)
        if code in (401, 403):
            msg = "Google Gemini API key is invalid or unauthorized. Verify GEMINI_API_KEY in backend/.env."
        elif code == 429:
            msg = "Google Gemini API rate limit or quota exceeded. Please wait briefly and try again."
        else:
            msg = f"Google Gemini API returned an error (HTTP {code or 'unknown'}): {exc.message}"
        return ChatResponse(
            configured=True,
            reply=msg,
            language=payload.language,
            model_used=settings.gemini_model,
            session_id=payload.session_id,
            disclaimer=CHAT_DISCLAIMER,
            saved_to_db=False,
        )
    except TimeoutError:
        return ChatResponse(
            configured=True,
            reply="Google Gemini API request timed out. Please try again in a few moments.",
            language=payload.language,
            model_used=settings.gemini_model,
            session_id=payload.session_id,
            disclaimer=CHAT_DISCLAIMER,
            saved_to_db=False,
        )
    except Exception as exc:
        return ChatResponse(
            configured=True,
            reply=(
                f"Unable to reach Google Gemini API right now ({type(exc).__name__}). "
                "Please check your network connectivity and GEMINI_API_KEY configuration."
            ),
            language=payload.language,
            model_used=settings.gemini_model,
            session_id=payload.session_id,
            disclaimer=CHAT_DISCLAIMER,
            saved_to_db=False,
        )
