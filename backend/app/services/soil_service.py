import json
from pathlib import Path
from typing import Any, Dict, List

from app.schemas.soil import NutrientEvaluation, SoilAnalyzeRequest, SoilAnalyzeResponse


DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "soil_thresholds.json"
SOIL_RULES: Dict[str, Any] = json.loads(DATA_PATH.read_text(encoding="utf-8"))


def _classify_nutrient(name: str, value: float, rule: Dict[str, Any]) -> NutrientEvaluation:
    low_max = float(rule["low_max"])
    medium_max = float(rule["medium_max"])
    unit = str(rule["unit"])
    ranges_label = str(rule["ranges_label"])

    if value < low_max:
        status = "Low"
        obs = f"Available {name} ({value} {unit}) falls in the Low category relative to the reference threshold."
    elif value <= medium_max:
        status = "Medium"
        obs = f"Available {name} ({value} {unit}) falls in the Medium fertility category."
    else:
        status = "High"
        obs = f"Available {name} ({value} {unit}) falls in the High category; avoid excess basal application."

    return NutrientEvaluation(
        nutrient=name,
        value=value,
        unit=unit,
        status=status,
        reference_range=ranges_label,
        observation=obs,
    )


def _classify_ph(ph: float) -> tuple[str, str]:
    for entry in SOIL_RULES["ph_classes"]:
        if float(entry["min"]) <= ph < float(entry["max"]) or (ph == 14.0 and float(entry["max"]) == 14.0):
            return str(entry["label"]), str(entry["note"])
    return "Neutral", "Soil reaction falls near neutral."


def analyze_soil(payload: SoilAnalyzeRequest) -> SoilAnalyzeResponse:
    nutrients_cfg = SOIL_RULES["nutrients"]
    n_eval = _classify_nutrient("Nitrogen (N)", payload.nitrogen, nutrients_cfg["nitrogen_kg_ha"])
    p_eval = _classify_nutrient("Phosphorus (P)", payload.phosphorus, nutrients_cfg["phosphorus_kg_ha"])
    k_eval = _classify_nutrient("Potassium (K)", payload.potassium, nutrients_cfg["potassium_kg_ha"])

    ph_class, ph_note = _classify_ph(payload.ph)

    oc_status: str | None = None
    observations: List[str] = [ph_note]
    organic_amendments: List[str] = []
    fertilizer_guidance: List[str] = []
    crop_considerations: List[str] = []
    safety_warnings: List[str] = [
        "Exact fertilizer quantities depend on soil laboratory calibration, target yield, irrigation, and regional extension recommendations — never apply generic universal dosages.",
        "Avoid mixing ammonium-based fertilizers directly with lime or wood ash to prevent ammonia volatilization.",
    ]

    if payload.organic_carbon is not None:
        oc_rule = nutrients_cfg["organic_carbon_pct"]
        oc_eval = _classify_nutrient("Organic Carbon (OC)", payload.organic_carbon, oc_rule)
        oc_status = oc_eval.status
        observations.append(oc_eval.observation)
        if oc_eval.status == "Low":
            organic_amendments.append(
                "Low organic carbon (<0.50%): incorporate well-decomposed farmyard manure (FYM), vermicompost, green manuring (e.g., sunnhemp/dhaincha), or crop residue mulching to rebuild soil structure and water retention."
            )
        elif oc_eval.status == "Medium":
            organic_amendments.append(
                "Medium organic carbon (0.50%-0.75%): maintain seasonal compost additions and residue retention to sustain microbial activity."
            )
        else:
            organic_amendments.append(
                "High organic carbon (>0.75%): soil organic matter is well supported; continue conservative residue management."
            )
    else:
        organic_amendments.append(
            "Organic carbon (%) was not provided; consider testing OC% in your next Soil Health Card assay and maintaining regular compost or green manure inputs."
        )

    if n_eval.status == "Low":
        fertilizer_guidance.append(
            "Nitrogen is Low: prioritize split nitrogen application aligned with crop growth stages rather than a single heavy basal dose, paired with organic manure or legume rotation."
        )
    elif n_eval.status == "Medium":
        fertilizer_guidance.append(
            "Nitrogen is Medium: follow standard state agricultural university split schedules calibrated to your target crop."
        )
    else:
        fertilizer_guidance.append(
            "Nitrogen is High: reduce supplemental nitrogen rates to prevent excessive vegetative growth, lodging, pest susceptibility, and nitrate leaching."
        )

    if p_eval.status == "Low":
        fertilizer_guidance.append(
            "Phosphorus is Low: basal phosphorus placement near the root zone at sowing/planting supports early root vigor, especially when pH is kept near 6.0-7.0."
        )
    elif p_eval.status == "Medium":
        fertilizer_guidance.append(
            "Phosphorus is Medium: apply maintenance phosphorus based on local soil-test crop response (STCR) recommendations."
        )
    else:
        fertilizer_guidance.append(
            "Phosphorus is High: skip or minimize extra phosphate fertilizers to avoid micronutrient (zinc/iron) lock-up and runoff."
        )

    if k_eval.status == "Low":
        fertilizer_guidance.append(
            "Potassium is Low: include potash support as recommended by your local extension guide to strengthen drought tolerance, stalk strength, and grain/fruit quality."
        )
    elif k_eval.status == "Medium":
        fertilizer_guidance.append(
            "Potassium is Medium: maintain balanced potash replenishment alongside crop residue recycling."
        )
    else:
        fertilizer_guidance.append(
            "Potassium is High: additional potassic fertilizer is generally unnecessary unless high-removal horticulture crops require maintenance."
        )

    if payload.ph < 5.5:
        safety_warnings.append(
            "Strongly acidic soil detected (pH < 5.5): consult a soil testing lab for lime requirement testing (buffer pH) before applying agricultural lime."
        )
    elif payload.ph > 8.2:
        safety_warnings.append(
            "Strongly alkaline soil detected (pH > 8.2): test Electrical Conductivity (EC) and Exchangeable Sodium Percentage (ESP) before attempting gypsum or sulfur amendments."
        )

    if payload.soil_type:
        soil_lower = payload.soil_type.lower()
        if "sandy" in soil_lower:
            observations.append(
                "Sandy soils have higher nutrient leaching risk; split fertilizer applications and organic matter additions improve nutrient retention."
            )
        elif "clay" in soil_lower or "black" in soil_lower:
            observations.append(
                "Clay / Black Cotton soils retain moisture and nutrients well but require careful drainage management to avoid waterlogging."
            )
        elif "red" in soil_lower or "laterite" in soil_lower:
            observations.append(
                "Red / Laterite soils often exhibit lower organic matter and phosphorus fixation; organic amendments and liming checks (if acidic) are beneficial."
            )

    crop_key = payload.crop_type.strip().lower()
    crop_note = SOIL_RULES["crops"].get(
        crop_key,
        f"Verify local state agricultural university (SAU) or Krishi Vigyan Kendra nutrient schedules tailored for '{payload.crop_type}' under your irrigation regime.",
    )
    crop_considerations.append(crop_note)

    return SoilAnalyzeResponse(
        crop_type=payload.crop_type.strip(),
        soil_type=payload.soil_type.strip() if payload.soil_type else None,
        ph=payload.ph,
        ph_classification=ph_class,
        ph_observation=ph_note,
        organic_carbon_status=oc_status,
        nutrient_evaluations=[n_eval, p_eval, k_eval],
        soil_health_observations=observations,
        organic_amendments=organic_amendments,
        crop_considerations=crop_considerations,
        fertilizer_guidance=fertilizer_guidance,
        safety_warnings=safety_warnings,
        references=list(SOIL_RULES["references"]),
    )
