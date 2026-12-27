import axios from "axios";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  ChatRequest,
  ChatResponse,
  CropPredictionRequest,
  CropPredictionResponse,
  DiseasePredictionResponse,
  HealthResponse,
  HistoryResponse,
  SoilAnalyzeRequest,
  SoilAnalyzeResponse,
} from "@/types/api";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);

export function resolveApiBaseUrl(): { url: string; configError: string | null } {
  const isProd = process.env.NODE_ENV === "production";
  const raw = (process.env.NEXT_PUBLIC_API_URL || "").trim();

  if (!raw) {
    if (!isProd) {
      return { url: "http://localhost:8000", configError: null };
    }
    return {
      url: "",
      configError:
        "Backend API URL (NEXT_PUBLIC_API_URL) is not configured for production. Deploy the FastAPI backend to Render and set NEXT_PUBLIC_API_URL in Vercel.",
    };
  }

  try {
    const normalized = raw.replace(/\/+$/, "").replace(/\/api$/i, "");
    const parsed = new URL(normalized);
    if (isProd) {
      if (LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
        return {
          url: "",
          configError:
            "Invalid NEXT_PUBLIC_API_URL in production: localhost/loopback backend URLs are not allowed.",
        };
      }
      if (parsed.protocol !== "https:") {
        return {
          url: "",
          configError: "Invalid NEXT_PUBLIC_API_URL in production: HTTPS is required.",
        };
      }
    }
    return { url: parsed.origin + parsed.pathname.replace(/\/+$/, ""), configError: null };
  } catch {
    return {
      url: "",
      configError: "Invalid NEXT_PUBLIC_API_URL format. Expected an absolute URL such as https://your-backend.onrender.com.",
    };
  }
}

const resolvedApi = resolveApiBaseUrl();
const API_BASE_URL = resolvedApi.url;

export const isBackendConfigured = Boolean(API_BASE_URL);

export const apiClient = axios.create({
  baseURL: API_BASE_URL || undefined,
  timeout: 60000,
});

apiClient.interceptors.request.use(async (config) => {
  if (!API_BASE_URL) {
    return Promise.reject(
      new Error(
        resolvedApi.configError ||
          "Backend API URL (NEXT_PUBLIC_API_URL) is not configured for production."
      )
    );
  }
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export function extractApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const payload = error.response?.data as
      | {
          error?: { message?: string };
          detail?: string | { message?: string } | Array<{ msg?: string; loc?: unknown[] }>;
        }
      | undefined;

    if (payload?.error?.message) return payload.error.message;
    if (typeof payload?.detail === "string") return payload.detail;
    if (Array.isArray(payload?.detail) && payload.detail.length > 0) {
      return payload.detail
        .map((item) => item.msg || "Invalid input value.")
        .join(" ");
    }
    if (payload?.detail && typeof payload.detail === "object" && "message" in payload.detail && payload.detail.message) {
      return payload.detail.message;
    }

    if (error.code === "ECONNABORTED") {
      return "Backend request timed out (the server may be waking up from a cold start). Please retry in a few seconds.";
    }
    if (error.code === "ERR_NETWORK") {
      return `Unable to reach the FastAPI backend (${API_BASE_URL || "unconfigured"}). Check that the server is running and CORS allows this site.`;
    }
    if (status === 422) {
      return "Some input values are outside the supported agronomic ranges. Please review the form fields.";
    }
    if (status && status >= 500) {
      return `Backend service temporarily returned HTTP ${status}. Please retry in a few moments.`;
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "An unexpected error occurred.";
}

export async function fetchHealth(): Promise<HealthResponse> {
  const { data } = await apiClient.get<HealthResponse>("/api/health");
  return data;
}

export async function predictCrop(payload: CropPredictionRequest): Promise<CropPredictionResponse> {
  try {
    const { data } = await apiClient.post<CropPredictionResponse>("/api/crop/predict", payload);
    return data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 503) {
      const body = error.response.data as { error?: { code?: string; message?: string } } | undefined;
      if (body?.error?.code === "CROP_MODEL_UNAVAILABLE") {
        return {
          model_available: false,
          recommended_crop: null,
          top_predictions: [],
          confidence: null,
          dataset_prediction_note: body.error.message || "Crop model is not loaded yet.",
          general_crop_explanation: null,
          input_summary: {
            nitrogen_kg_ha: payload.nitrogen,
            phosphorus_kg_ha: payload.phosphorus,
            potassium_kg_ha: payload.potassium,
            temperature_c: payload.temperature,
            humidity_pct: payload.humidity,
            ph: payload.ph,
            rainfall_mm: payload.rainfall,
          },
          model_name: null,
          model_version: null,
          evaluated_test_accuracy: null,
          unavailable_reason: body.error.message || "Crop model artifact is missing.",
          saved_to_db: false,
          record_id: null,
        };
      }
    }
    throw error;
  }
}

export async function predictDisease(file: File): Promise<DiseasePredictionResponse> {
  const formData = new FormData();
  formData.append("file", file);
  try {
    const { data } = await apiClient.post<DiseasePredictionResponse>("/api/disease/predict", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 503) {
      const body = error.response.data as {
        error?: {
          code?: string;
          message?: string;
          details?: {
            leaf_check?: DiseasePredictionResponse["leaf_check"];
            warnings?: string[];
            disclaimer?: string;
          };
        };
      } | undefined;
      if (body?.error?.code === "DISEASE_MODEL_UNAVAILABLE") {
        return {
          model_available: false,
          image_filename: file.name,
          predicted_class: null,
          crop_name: null,
          disease_name: null,
          confidence: null,
          is_low_confidence: false,
          leaf_check: body.error.details?.leaf_check ?? null,
          basic_symptoms: null,
          prevention_guidance: null,
          supported_classes: [],
          model_version: null,
          warnings: body.error.details?.warnings ?? [],
          disclaimer:
            body.error.details?.disclaimer ||
            "Screening assistance only — not a professional plant pathology diagnosis.",
          unavailable_reason: body.error.message || "Plant disease model artifact is missing.",
          saved_to_db: false,
          record_id: null,
        };
      }
    }
    throw error;
  }
}

export async function sendChatMessage(payload: ChatRequest): Promise<ChatResponse> {
  const { data } = await apiClient.post<ChatResponse>("/api/chat", payload);
  return data;
}

export async function analyzeSoil(payload: SoilAnalyzeRequest): Promise<SoilAnalyzeResponse> {
  const { data } = await apiClient.post<SoilAnalyzeResponse>("/api/soil/analyze", payload);
  return data;
}

export async function fetchHistory(limit = 50): Promise<HistoryResponse> {
  const { data } = await apiClient.get<HistoryResponse>("/api/history", { params: { limit } });
  return data;
}
