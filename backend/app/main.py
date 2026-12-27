from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.errors import (
    AgriSenseError,
    agrisense_exception_handler,
    http_exception_handler,
)
from app.routers import chat, crop, disease, health, history, soil
from app.services.model_registry import registry


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    registry.load_all(settings)
    yield


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "AgriSense AI — Intelligent Agricultural Decision Support System combining "
            "Scikit-learn crop recommendation, MobileNetV2 plant disease screening, "
            "Google Gemini farming assistance, and reference-based soil & fertilizer advisory."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    app.add_exception_handler(AgriSenseError, agrisense_exception_handler)
    app.add_exception_handler(HTTPException, http_exception_handler)

    app.include_router(health.router)
    app.include_router(crop.router)
    app.include_router(disease.router)
    app.include_router(chat.router)
    app.include_router(soil.router)
    app.include_router(history.router)

    return app


app = create_app()
