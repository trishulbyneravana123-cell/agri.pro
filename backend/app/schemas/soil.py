from typing import List, Optional
from pydantic import BaseModel, Field


class SoilAnalyzeRequest(BaseModel):
    nitrogen: float = Field(..., ge=0, le=1200, description="Available Nitrogen (N) in kg/ha")
    phosphorus: float = Field(..., ge=0, le=400, description="Available Phosphorus (P) in kg/ha")
    potassium: float = Field(..., ge=0, le=1200, description="Available Potassium (K) in kg/ha")
    ph: float = Field(..., ge=2.5, le=10.5, description="Soil pH")
    crop_type: str = Field(..., min_length=2, max_length=80, description="Target crop name")
    soil_type: Optional[str] = Field(default=None, max_length=60, description="Optional soil texture/type")
    organic_carbon: Optional[float] = Field(
        default=None, ge=0, le=10, description="Optional Organic Carbon (%) "
    )


class NutrientEvaluation(BaseModel):
    nutrient: str
    value: float
    unit: str
    status: str
    reference_range: str
    observation: str


class SoilAnalyzeResponse(BaseModel):
    crop_type: str
    soil_type: Optional[str] = None
    ph: float
    ph_classification: str
    ph_observation: str
    organic_carbon_status: Optional[str] = None
    nutrient_evaluations: List[NutrientEvaluation]
    soil_health_observations: List[str]
    organic_amendments: List[str]
    crop_considerations: List[str]
    fertilizer_guidance: List[str]
    safety_warnings: List[str]
    references: List[str]
    saved_to_db: bool = False
    record_id: Optional[str] = None
