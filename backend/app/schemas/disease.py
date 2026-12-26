from typing import List, Optional
from pydantic import BaseModel, Field


class LeafHeuristicCheck(BaseModel):
    passed: bool
    green_pixel_ratio: float
    note: str


class DiseasePredictionResponse(BaseModel):
    model_available: bool
    image_filename: str
    predicted_class: Optional[str] = None
    crop_name: Optional[str] = None
    disease_name: Optional[str] = None
    confidence: Optional[float] = None
    is_low_confidence: bool = False
    leaf_check: Optional[LeafHeuristicCheck] = None
    basic_symptoms: Optional[str] = None
    prevention_guidance: Optional[str] = None
    supported_classes: List[str] = Field(default_factory=list)
    model_version: Optional[str] = None
    warnings: List[str] = Field(default_factory=list)
    disclaimer: str
    unavailable_reason: Optional[str] = None
    saved_to_db: bool = False
    record_id: Optional[str] = None
