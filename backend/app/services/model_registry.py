import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional
import joblib

from app.core.config import Settings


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
            self.crop_model = None
            self.crop_metadata = {}
            self.crop_unavailable_reason = (
                f"Trained crop recommendation artifact not found at '{model_path}'. "
                "Please prepare the Crop Recommendation CSV dataset and run "
                "ml-training/crop_recommendation/train_crop_model.py."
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
            self.crop_model = None
            self.crop_metadata = {}
            self.crop_unavailable_reason = f"Failed to load crop model artifact: {exc}"

    def _load_disease_model(self, settings: Settings) -> None:
        model_path: Path = settings.resolve_path(settings.disease_model_path)
        labels_path: Path = settings.resolve_path(settings.disease_labels_path)
        meta_path: Path = settings.resolve_path(settings.disease_metadata_path)

        if not model_path.exists() or not labels_path.exists():
            self.disease_model = None
            self.disease_labels = []
            self.disease_metadata = {}
            self.disease_unavailable_reason = (
                "Trained plant disease MobileNetV2 model or class labels file not found. "
                "Please prepare the plant leaf dataset and run "
                "ml-training/plant_disease/train_disease_model.py."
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
                "TensorFlow runtime is not installed in the backend environment. "
                "Install tensorflow>=2.16.1 to enable CNN leaf disease inference."
            )
            return

        try:
            self.disease_model = tf.keras.models.load_model(model_path)
            raw_labels = json.loads(labels_path.read_text(encoding="utf-8"))
            if isinstance(raw_labels, dict):
                # Support {"0": "ClassA", ...} or {"ClassA": 0, ...}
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
            self.disease_model = None
            self.disease_unavailable_reason = f"Failed to load disease Keras model: {exc}"


registry = ModelRegistry()
