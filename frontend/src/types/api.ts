export type SupportedLanguage = "en" | "kn" | "hi";

export interface RankedCropPrediction {
  crop: string;
  confidence: number | null;
  rank: number;
}

export interface CropInputSummary {
  nitrogen_kg_ha: number;
  phosphorus_kg_ha: number;
  potassium_kg_ha: number;
  temperature_c: number;
  humidity_pct: number;
  ph: number;
  rainfall_mm: number;
}

export interface CropPredictionRequest {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  temperature: number;
  humidity: number;
  ph: number;
  rainfall: number;
}

export interface CropPredictionResponse {
  model_available: boolean;
  recommended_crop: string | null;
  top_predictions: RankedCropPrediction[];
  confidence: number | null;
  dataset_prediction_note: string;
  general_crop_explanation: string | null;
  input_summary: CropInputSummary;
  model_name: string | null;
  model_version: string | null;
  evaluated_test_accuracy: number | null;
  unavailable_reason: string | null;
  saved_to_db: boolean;
  record_id: string | null;
}

export interface LeafHeuristicCheck {
  passed: boolean;
  green_pixel_ratio: number;
  note: string;
}

export interface DiseasePredictionResponse {
  model_available: boolean;
  image_filename: string;
  predicted_class: string | null;
  crop_name: string | null;
  disease_name: string | null;
  confidence: number | null;
  is_low_confidence: boolean;
  leaf_check: LeafHeuristicCheck | null;
  basic_symptoms: string | null;
  prevention_guidance: string | null;
  supported_classes: string[];
  model_version: string | null;
  warnings: string[];
  disclaimer: string;
  unavailable_reason: string | null;
  saved_to_db: boolean;
  record_id: string | null;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  message: string;
  language: SupportedLanguage;
  session_id?: string | null;
  history: ChatTurn[];
}

export interface ChatResponse {
  configured: boolean;
  reply: string;
  language: SupportedLanguage;
  model_used: string | null;
  session_id: string | null;
  disclaimer: string;
  saved_to_db: boolean;
}

export interface SoilAnalyzeRequest {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  ph: number;
  crop_type: string;
  soil_type?: string;
  organic_carbon?: number;
}

export interface NutrientEvaluation {
  nutrient: string;
  value: number;
  unit: string;
  status: string;
  reference_range: string;
  observation: string;
}

export interface SoilAnalyzeResponse {
  crop_type: string;
  soil_type: string | null;
  ph: number;
  ph_classification: string;
  ph_observation: string;
  organic_carbon_status: string | null;
  nutrient_evaluations: NutrientEvaluation[];
  soil_health_observations: string[];
  organic_amendments: string[];
  crop_considerations: string[];
  fertilizer_guidance: string[];
  safety_warnings: string[];
  references: string[];
  saved_to_db: boolean;
  record_id: string | null;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  environment: string;
  integrations: {
    gemini_configured: boolean;
    supabase_configured: boolean;
  };
  models: {
    crop_recommendation: {
      available: boolean;
      model_name: string | null;
      model_version: string | null;
      unavailable_reason: string | null;
    };
    plant_disease: {
      available: boolean;
      supported_classes_count: number;
      model_version: string | null;
      unavailable_reason: string | null;
    };
  };
}

export interface HistoryResponse {
  counts: {
    crop_predictions: number;
    disease_predictions: number;
    soil_reports: number;
    chat_sessions: number;
  };
  crop_predictions: Array<Record<string, unknown>>;
  disease_predictions: Array<Record<string, unknown>>;
  soil_reports: Array<Record<string, unknown>>;
  chat_sessions: Array<Record<string, unknown>>;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  farm_location: string;
  farm_size_acres: number | null;
  primary_crops: string[];
  preferred_language: SupportedLanguage;
  theme_preference: "light" | "dark" | "system";
}
