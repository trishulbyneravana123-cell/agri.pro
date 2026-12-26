import json
from pathlib import Path
from typing import Dict, List
import pandas as pd

from app.core.errors import AgriSenseError
from app.schemas.crop import (
    CropInputSummary,
    CropPredictionRequest,
    CropPredictionResponse,
    RankedCropPrediction,
)
from app.services.model_registry import registry


DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "crop_knowledge.json"
CROP_KNOWLEDGE: Dict[str, str] = json.loads(DATA_PATH.read_text(encoding="utf-8"))

FEATURE_COLUMNS = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]


def predict_crop(payload: CropPredictionRequest) -> CropPredictionResponse:
    input_summary = CropInputSummary(
        nitrogen_kg_ha=payload.nitrogen,
        phosphorus_kg_ha=payload.phosphorus,
        potassium_kg_ha=payload.potassium,
        temperature_c=payload.temperature,
        humidity_pct=payload.humidity,
        ph=payload.ph,
        rainfall_mm=payload.rainfall,
    )

    if registry.crop_model is None:
        raise AgriSenseError(
            code="CROP_MODEL_UNAVAILABLE",
            message=registry.crop_unavailable_reason
            or "Trained crop recommendation model is unavailable.",
            status_code=503,
            details={
                "missing_model": "crop_recommendation_model.joblib",
                "training_command": "python ml-training/crop_recommendation/train_crop_model.py",
            },
        )

    features_df = pd.DataFrame(
        [
            {
                "N": payload.nitrogen,
                "P": payload.phosphorus,
                "K": payload.potassium,
                "temperature": payload.temperature,
                "humidity": payload.humidity,
                "ph": payload.ph,
                "rainfall": payload.rainfall,
            }
        ],
        columns=FEATURE_COLUMNS,
    )

    model = registry.crop_model
    meta = registry.crop_metadata

    predicted_label = str(model.predict(features_df)[0])
    top_predictions: List[RankedCropPrediction] = []
    top_confidence: float | None = None

    if hasattr(model, "predict_proba") and hasattr(model, "classes_"):
        probs = model.predict_proba(features_df)[0]
        classes = [str(c) for c in model.classes_]
        ranked = sorted(zip(classes, probs), key=lambda item: float(item[1]), reverse=True)
        for idx, (crop_name, prob) in enumerate(ranked[:3], start=1):
            top_predictions.append(
                RankedCropPrediction(
                    crop=crop_name,
                    confidence=round(float(prob), 4),
                    rank=idx,
                )
            )
        if top_predictions:
            predicted_label = top_predictions[0].crop
            top_confidence = top_predictions[0].confidence
    else:
        top_predictions.append(
            RankedCropPrediction(crop=predicted_label, confidence=None, rank=1)
        )

    crop_key = predicted_label.strip().lower()
    general_explanation = CROP_KNOWLEDGE.get(
        crop_key,
        (
            f"General agronomic suitability for {predicted_label} depends on local cultivar selection, "
            "drainage, and seasonal rainfall distribution. Verify with a local agricultural officer."
        ),
    )

    model_name = meta.get("selected_model_name", type(model).__name__)
    model_version = meta.get("model_version", "unversioned")
    eval_acc = meta.get("selected_model_metrics", {}).get("accuracy")

    return CropPredictionResponse(
        model_available=True,
        recommended_crop=predicted_label,
        top_predictions=top_predictions,
        confidence=top_confidence,
        dataset_prediction_note=(
            f"Dataset-based ML classification from held-out evaluated model ({model_name}, "
            f"version {model_version}). Confidence reflects class probability on the training feature space."
        ),
        general_crop_explanation=general_explanation,
        input_summary=input_summary,
        model_name=model_name,
        model_version=model_version,
        evaluated_test_accuracy=round(float(eval_acc), 4) if eval_acc is not None else None,
    )
