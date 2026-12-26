import io
import json
from pathlib import Path
from typing import Dict, List, Tuple
import numpy as np
from PIL import Image, UnidentifiedImageError

from app.core.config import Settings
from app.core.errors import AgriSenseError
from app.schemas.disease import DiseasePredictionResponse, LeafHeuristicCheck
from app.services.model_registry import registry


DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "disease_knowledge.json"
DISEASE_KNOWLEDGE: Dict[str, Dict[str, str]] = json.loads(DATA_PATH.read_text(encoding="utf-8"))

ALLOWED_MIME_TYPES = {"image/jpeg", "image/jpg", "image/png"}
SCREENING_DISCLAIMER = (
    "Screening assistance only — not a professional plant pathology diagnosis. "
    "Confirm any suspected crop disease with a local agricultural extension officer or plant clinic before applying treatments."
)


def _validate_and_load_image(content: bytes, content_type: str | None, settings: Settings) -> Image.Image:
    if not content:
        raise AgriSenseError("EMPTY_IMAGE", "Uploaded image file is empty.", status_code=400)

    if len(content) > settings.max_image_size_bytes:
        raise AgriSenseError(
            "FILE_TOO_LARGE",
            f"Image exceeds maximum allowed size of {settings.max_image_size_mb} MB.",
            status_code=413,
        )

    if content_type and content_type.lower() not in ALLOWED_MIME_TYPES:
        raise AgriSenseError(
            "INVALID_IMAGE_TYPE",
            "Only JPEG and PNG leaf images are supported.",
            status_code=415,
        )

    try:
        with Image.open(io.BytesIO(content)) as img:
            img.verify()
        image = Image.open(io.BytesIO(content))
        if image.format not in {"JPEG", "PNG"}:
            raise AgriSenseError(
                "INVALID_IMAGE_FORMAT",
                f"Unsupported image format '{image.format}'. Upload a valid JPEG or PNG file.",
                status_code=415,
            )
        return image.convert("RGB")
    except AgriSenseError:
        raise
    except (UnidentifiedImageError, OSError) as exc:
        raise AgriSenseError(
            "CORRUPT_IMAGE",
            f"Unable to decode uploaded image: {exc}",
            status_code=400,
        ) from exc


def _check_leaf_characteristics(image: Image.Image) -> LeafHeuristicCheck:
    """
    Lightweight HSV/RGB foliage heuristic pre-screen.
    Does not prove an image is a leaf, but flags obviously non-foliage inputs
    (blank screens, documents, portraits without greenery) so users get an honest warning.
    """
    sample = image.resize((128, 128))
    arr = np.asarray(sample, dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Greenish / plant-like hue or chlorotic yellow-green leaf regions
    foliage_mask = ((g > r * 0.92) & (g > b * 1.05) & (g > 0.14)) | (
        (r > 0.25) & (g > 0.25) & (b < g * 0.85)
    )
    green_ratio = float(np.mean(foliage_mask))
    std_val = float(np.std(arr))

    if std_val < 0.04:
        return LeafHeuristicCheck(
            passed=False,
            green_pixel_ratio=round(green_ratio, 4),
            note="Image appears nearly uniform or blank. Please upload a clear, well-lit photograph of a single plant leaf.",
        )

    if green_ratio < 0.08:
        return LeafHeuristicCheck(
            passed=False,
            green_pixel_ratio=round(green_ratio, 4),
            note=(
                "Very little foliage color detected. The model only supports plant leaf images from its "
                "trained crop classes and cannot reliably evaluate non-leaf photos."
            ),
        )

    return LeafHeuristicCheck(
        passed=True,
        green_pixel_ratio=round(green_ratio, 4),
        note="Image passed basic foliage color/contrast pre-screen.",
    )


def _split_class_label(label: str) -> Tuple[str, str]:
    if "___" in label:
        crop, disease = label.split("___", 1)
    elif "__" in label:
        crop, disease = label.split("__", 1)
    else:
        crop, disease = "Supported Crop", label
    return crop.replace("_", " ").strip(), disease.replace("_", " ").strip()


def predict_disease(
    content: bytes,
    filename: str,
    content_type: str | None,
    settings: Settings,
) -> DiseasePredictionResponse:
    image = _validate_and_load_image(content, content_type, settings)
    leaf_check = _check_leaf_characteristics(image)
    warnings: List[str] = []

    if not leaf_check.passed:
        warnings.append(leaf_check.note)

    if registry.disease_model is None or not registry.disease_labels:
        raise AgriSenseError(
            code="DISEASE_MODEL_UNAVAILABLE",
            message=registry.disease_unavailable_reason
            or "Trained plant disease detection model is unavailable.",
            status_code=503,
            details={
                "missing_model": "plant_disease_mobilenetv2.keras",
                "leaf_check": leaf_check.model_dump(),
                "warnings": warnings,
                "disclaimer": SCREENING_DISCLAIMER,
                "training_command": "python ml-training/plant_disease/train_disease_model.py",
            },
        )

    if not leaf_check.passed:
        warnings.append(
            "Prediction withheld or flagged because the uploaded image failed the foliage pre-screen. "
            "Upload a focused leaf image for screening."
        )
        return DiseasePredictionResponse(
            model_available=True,
            image_filename=filename,
            is_low_confidence=True,
            leaf_check=leaf_check,
            supported_classes=registry.disease_labels,
            model_version=registry.disease_metadata.get("model_version", "mobilenetv2-v1"),
            warnings=warnings,
            disclaimer=SCREENING_DISCLAIMER,
        )

    img_size = int(registry.disease_metadata.get("image_size", 224))
    resized = image.resize((img_size, img_size), Image.Resampling.BILINEAR)
    arr = np.asarray(resized, dtype=np.float32)
    # MobileNetV2 preprocess_input scales pixels from [0, 255] to [-1, 1]
    arr = (arr / 127.5) - 1.0
    batch = np.expand_dims(arr, axis=0)

    probs = registry.disease_model.predict(batch, verbose=0)[0]
    best_idx = int(np.argmax(probs))
    confidence = round(float(probs[best_idx]), 4)
    predicted_class = registry.disease_labels[best_idx]
    crop_name, disease_name = _split_class_label(predicted_class)

    is_low_conf = confidence < settings.disease_confidence_threshold
    if is_low_conf:
        warnings.append(
            f"Low prediction confidence ({confidence:.1%}). Lighting, background clutter, or an unsupported "
            "crop/disease class may affect screening accuracy."
        )

    knowledge = DISEASE_KNOWLEDGE.get(predicted_class, {})
    symptoms = knowledge.get(
        "symptoms",
        f"Visual features aligned with '{disease_name}' on '{crop_name}' within the trained dataset classes.",
    )
    prevention = knowledge.get(
        "prevention",
        "Inspect surrounding plants, practice field sanitation and clean irrigation, and confirm with a local agricultural specialist before chemical intervention.",
    )

    return DiseasePredictionResponse(
        model_available=True,
        image_filename=filename,
        predicted_class=predicted_class,
        crop_name=crop_name,
        disease_name=disease_name,
        confidence=confidence,
        is_low_confidence=is_low_conf,
        leaf_check=leaf_check,
        basic_symptoms=symptoms,
        prevention_guidance=prevention,
        supported_classes=registry.disease_labels,
        model_version=registry.disease_metadata.get("model_version", "mobilenetv2-v1"),
        warnings=warnings,
        disclaimer=SCREENING_DISCLAIMER,
    )
