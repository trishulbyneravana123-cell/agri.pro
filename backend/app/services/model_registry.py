import json
import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional
import joblib

from app.core.config import Settings


logger = logging.getLogger("agrisense.models")


@dataclass
class ModelRegistry:
    crop_model: Optional[Any] = None
    crop_metadata: Dict[str, Any] = field(default_factory=dict)
    crop_unavailable_reason: Optional[str] = (
        "Trained crop recommendation artifact has not been loaded. "
        "Run ml-training/crop_recommendation/train_crop_model.py to generate it."
    )

    disease_model: Optional[Any] = None
    disease_labels: List[str] = field(default_factory=list)
    disease_metadata: Dict[str, Any] = field(default_factory=dict)
    disease_unavailable_reason: Optional[str] = (
        "Trained plant disease MobileNetV2 model has not been loaded. "
        "Run ml-training/plant_disease/train_disease_model.py to generate it."
    )

    def load_all(self, settings: Settings) -> None:
        self._load_crop_model(settings)
        self._load_disease_model(settings)

    def _load_crop_model(self, settings: Settings) -> None:
        model_path: Path = settings.resolve_path(settings.crop_model_path)
        meta_path: Path = settings.resolve_path(settings.crop_metadata_path)

        if not model_path.exists():
            logger.warning("Crop recommendation model artifact missing: %s", model_path.name)
            self.crop_model = None
            self.crop_metadata = {}
            self.crop_unavailable_reason = (
                "Trained crop recommendation model is not available on the server. "
                "Please train and deploy crop_recommendation_model.joblib."
            )
            return

        try:
            self.crop_model = joblib.load(model_path)
            if meta_path.exists():
                self.crop_metadata = json.loads(meta_path.read_text(encoding="utf-8"))
            else:
                self.crop_metadata = {}
            self.crop_unavailable_reason = None
        except Exception as exc:
            logger.exception("Failed to load crop model artifact: %s", type(exc).__name__)
            self.crop_model = None
            self.crop_metadata = {}
            self.crop_unavailable_reason = "Crop recommendation model failed to initialize on the server."

    def _load_disease_model(self, settings: Settings) -> None:
        model_path: Path = settings.resolve_path(settings.disease_model_path)
        labels_path: Path = settings.resolve_path(settings.disease_labels_path)
        meta_path: Path = settings.resolve_path(settings.disease_metadata_path)

        if not model_path.exists() or not labels_path.exists():
            logger.warning("Plant disease model or labels missing.")
            self.disease_model = None
            self.disease_labels = []
            self.disease_metadata = {}
            self.disease_unavailable_reason = (
                "Trained plant disease MobileNetV2 model or class labels are not available on the server."
            )
            return

        try:
            import tensorflow as tf  # Lazy import so backend runs even without TF installed
        except ImportError:
            self.disease_model = None
            self.disease_labels = json.loads(labels_path.read_text(encoding="utf-8"))
            self.disease_metadata = (
                json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
            )
            self.disease_unavailable_reason = (
                "TensorFlow runtime is not installed in the backend environment."
            )
            return

        try:
            self.disease_model = tf.keras.models.load_model(model_path)
            raw_labels = json.loads(labels_path.read_text(encoding="utf-8"))
            if isinstance(raw_labels, dict):
                if all(str(k).isdigit() for k in raw_labels.keys()):
                    self.disease_labels = [raw_labels[str(i)] for i in range(len(raw_labels))]
                else:
                    self.disease_labels = [
                        k for k, _ in sorted(raw_labels.items(), key=lambda item: int(item[1]))
                    ]
            elif isinstance(raw_labels, list):
                self.disease_labels = [str(item) for item in raw_labels]
            else:
                raise ValueError("Unsupported class labels format.")

            self.disease_metadata = (
                json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
            )
            self.disease_unavailable_reason = None
        except Exception as exc:
            logger.exception("Failed to load plant disease model: %s", type(exc).__name__)
            self.disease_model = None
            self.disease_unavailable_reason = "Plant disease detection model failed to initialize on the server."


registry = ModelRegistry()
