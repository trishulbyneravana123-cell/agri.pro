from typing import List, Optional
from pydantic import BaseModel, Field


class CropPredictionRequest(BaseModel):
    nitrogen: float = Field(..., ge=0, le=300, description="Soil Nitrogen (N) in kg/ha")
    phosphorus: float = Field(..., ge=0, le=300, description="Soil Phosphorus (P) in kg/ha")
    potassium: float = Field(..., ge=0, le=350, description="Soil Potassium (K) in kg/ha")
    temperature: float = Field(..., ge=-5, le=60, description="Ambient temperature in Celsius (°C)")
    humidity: float = Field(..., ge=0, le=100, description="Relative humidity in percentage (%)")
    ph: float = Field(..., ge=2.5, le=10.5, description="Soil pH (2.5 - 10.5)")
    rainfall: float = Field(..., ge=0, le=3000, description="Seasonal rainfall in millimeters (mm)")


class RankedCropPrediction(BaseModel):
    crop: str
    confidence: Optional[float] = None
    rank: int


class CropInputSummary(BaseModel):
    nitrogen_kg_ha: float
    phosphorus_kg_ha: float
    potassium_kg_ha: float
    temperature_c: float
    humidity_pct: float
    ph: float
    rainfall_mm: float


class CropPredictionResponse(BaseModel):
    model_available: bool
    recommended_crop: Optional[str] = None
    top_predictions: List[RankedCropPrediction] = Field(default_factory=list)
    confidence: Optional[float] = None
    dataset_prediction_note: str
    general_crop_explanation: Optional[str] = None
    input_summary: CropInputSummary
    model_name: Optional[str] = None
    model_version: Optional[str] = None
    evaluated_test_accuracy: Optional[float] = None
    unavailable_reason: Optional[str] = None
    saved_to_db: bool = False
    record_id: Optional[str] = None
