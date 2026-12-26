from typing import Any, Dict, List
from pydantic import BaseModel


class HistorySummaryCounts(BaseModel):
    crop_predictions: int
    disease_predictions: int
    soil_reports: int
    chat_sessions: int


class HistoryResponse(BaseModel):
    counts: HistorySummaryCounts
    crop_predictions: List[Dict[str, Any]]
    disease_predictions: List[Dict[str, Any]]
    soil_reports: List[Dict[str, Any]]
    chat_sessions: List[Dict[str, Any]]
