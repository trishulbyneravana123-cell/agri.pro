"use client";

import React, { useState } from "react";
import { Download, Info, Loader2, Sparkles, Wheat } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { useToast } from "@/components/providers/ToastProvider";
import {
  EmptyState,
  ErrorState,
  ModelUnavailableBanner,
} from "@/components/ui/StatusStates";
import { extractApiError, predictCrop } from "@/lib/api";
import { exportCropReportPdf } from "@/lib/pdfExport";
import type { CropPredictionResponse } from "@/types/api";

interface FormState {
  nitrogen: string;
  phosphorus: string;
  potassium: string;
  temperature: string;
  humidity: string;
  ph: string;
  rainfall: string;
}

const INITIAL_FORM: FormState = {
  nitrogen: "",
  phosphorus: "",
  potassium: "",
  temperature: "",
  humidity: "",
  ph: "",
  rainfall: "",
};

export default function CropRecommendationPage() {
  const { notify } = useToast();
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CropPredictionResponse | null>(null);

  const handleSampleFill = () => {
    setForm({
      nitrogen: "90",
      phosphorus: "42",
      potassium: "43",
      temperature: "21.5",
      humidity: "82",
      ph: "6.5",
      rainfall: "202",
    });
    notify("Sample parameters loaded", "Explicit test values filled for model evaluation.", "info");
  };

  const runPrediction = async () => {
    if (loading) return;
    setError(null);
    setResult(null);

    const parsed = {
      nitrogen: Number(form.nitrogen),
      phosphorus: Number(form.phosphorus),
      potassium: Number(form.potassium),
      temperature: Number(form.temperature),
      humidity: Number(form.humidity),
      ph: Number(form.ph),
      rainfall: Number(form.rainfall),
    };

    const rawEntries = Object.values(form);
    if (rawEntries.some((raw) => raw.trim() === "")) {
      setError("Please fill all numeric soil and weather fields.");
      return;
    }
    if (Object.values(parsed).some((v) => !Number.isFinite(v))) {
      setError("All fields must contain valid finite numbers.");
      return;
    }
    if (parsed.nitrogen < 0 || parsed.nitrogen > 300) {
      setError("Nitrogen (N) must be between 0 and 300 kg/ha.");
      return;
    }
    if (parsed.phosphorus < 0 || parsed.phosphorus > 300) {
      setError("Phosphorus (P) must be between 0 and 300 kg/ha.");
      return;
    }
    if (parsed.potassium < 0 || parsed.potassium > 350) {
      setError("Potassium (K) must be between 0 and 350 kg/ha.");
      return;
    }
    if (parsed.temperature < -5 || parsed.temperature > 60) {
      setError("Temperature must be between -5 °C and 60 °C.");
      return;
    }
    if (parsed.humidity < 0 || parsed.humidity > 100) {
      setError("Relative humidity must be between 0% and 100%.");
      return;
    }
    if (parsed.ph < 2.5 || parsed.ph > 10.5) {
      setError("Soil pH must be between 2.5 and 10.5.");
      return;
    }
    if (parsed.rainfall < 0 || parsed.rainfall > 3000) {
      setError("Seasonal rainfall must be between 0 and 3000 mm.");
      return;
    }

    setLoading(true);
    try {
      const data = await predictCrop(parsed);
      setResult(data);
      if (data.model_available) {
        notify("Crop prediction complete", `Top recommendation: ${data.recommended_crop}`, "success");
      } else {
        notify("Model unavailable", "Trained crop model file is not loaded yet.", "info");
      }
    } catch (err) {
      setResult(null);
      const msg = extractApiError(err);
      setError(msg);
      notify("Prediction failed", msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runPrediction();
  };

  const fields: Array<{
    key: keyof FormState;
    label: string;
    unit: string;
    min: number;
    max: number;
    step: string;
    placeholder: string;
  }> = [
    { key: "nitrogen", label: "Nitrogen (N)", unit: "kg/ha", min: 0, max: 300, step: "0.1", placeholder: "0 - 300" },
    { key: "phosphorus", label: "Phosphorus (P)", unit: "kg/ha", min: 0, max: 300, step: "0.1", placeholder: "0 - 300" },
    { key: "potassium", label: "Potassium (K)", unit: "kg/ha", min: 0, max: 350, step: "0.1", placeholder: "0 - 350" },
    { key: "temperature", label: "Temperature", unit: "°C", min: -5, max: 60, step: "0.1", placeholder: "-5 to 60" },
    { key: "humidity", label: "Relative Humidity", unit: "%", min: 0, max: 100, step: "0.1", placeholder: "0 - 100" },
    { key: "ph", label: "Soil pH", unit: "pH", min: 2.5, max: 10.5, step: "0.05", placeholder: "2.5 - 10.5" },
    { key: "rainfall", label: "Seasonal Rainfall", unit: "mm", min: 0, max: 3000, step: "0.1", placeholder: "0 - 3000" },
  ];

  const chartData =
    result?.top_predictions.map((p) => ({
      crop: p.crop,
      confidencePct: p.confidence !== null ? Number((p.confidence * 100).toFixed(1)) : 0,
    })) ?? [];

  return (
    <AppShell
      title="Crop Recommendation"
      subtitle="Compare soil NPK, pH, and climate inputs against our held-out evaluated ML classifier"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Card */}
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216] lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Soil & Climate Inputs
            </h2>
            <button
              type="button"
              onClick={handleSampleFill}
              className="rounded-lg border border-emerald-300 px-2.5 py-1 text-xs font-semibold text-[#166534] hover:bg-emerald-50 dark:border-emerald-800 dark:text-[#22C55E]"
            >
              Fill Sample Input
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div className="grid gap-3.5 sm:grid-cols-2">
              {fields.map((f) => (
                <div key={f.key} className={f.key === "rainfall" ? "sm:col-span-2" : ""}>
                  <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-emerald-100">
                    <span>{f.label}</span>
                    <span className="text-[11px] font-normal text-slate-500">{f.unit}</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    placeholder={f.placeholder}
                    value={form[f.key]}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-[#166534] focus:outline-none dark:border-emerald-800 dark:bg-[#07130C]"
                  />
                </div>
              ))}
            </div>

            {error && <ErrorState message={error} onRetry={() => void runPrediction()} />}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] py-2.5 text-sm font-semibold text-white transition hover:bg-[#14532D] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wheat className="h-4 w-4" />}
              {loading ? "Running ML Model..." : "Predict Recommended Crop"}
            </button>
          </form>
        </div>

        {/* Result Panel */}
        <div className="space-y-5 lg:col-span-7">
          {!result ? (
            <EmptyState
              title="Enter field measurements to begin"
              description="Provide soil Nitrogen, Phosphorus, Potassium, temperature, humidity, pH, and rainfall to receive ranked crop predictions."
            />
          ) : !result.model_available ? (
            <ModelUnavailableBanner
              moduleName="Crop Recommendation"
              reason={result.unavailable_reason}
              trainingCommand="python ml-training/crop_recommendation/train_crop_model.py"
            />
          ) : (
            <>
              {/* Main Crop Card */}
              <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216]">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#166534] dark:bg-emerald-900/60 dark:text-[#22C55E]">
                      Dataset ML Prediction
                    </span>
                    <h3 className="mt-2 text-3xl font-extrabold capitalize text-slate-900 dark:text-white">
                      {result.recommended_crop}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-emerald-200/75">
                      Model: {result.model_name} (v{result.model_version})
                      {result.evaluated_test_accuracy !== null &&
                        ` · Held-out Test Accuracy: ${(result.evaluated_test_accuracy * 100).toFixed(1)}%`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => exportCropReportPdf(result)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-[#F0FDF4] px-3.5 py-2 text-xs font-semibold text-[#166534] hover:bg-emerald-100 dark:border-emerald-800 dark:bg-[#07130C] dark:text-[#22C55E]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export PDF
                  </button>
                </div>

                {/* Top 3 Progress Bars */}
                <div className="mt-5 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Top Ranked Candidates
                  </p>
                  {result.top_predictions.map((pred) => {
                    const pct = pred.confidence !== null ? Math.round(pred.confidence * 100) : null;
                    return (
                      <div key={pred.crop} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="capitalize">
                            #{pred.rank} {pred.crop}
                          </span>
                          <span>{pct !== null ? `${pct}%` : "N/A"}</span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950">
                          <div
                            className="h-full rounded-full bg-[#22C55E] transition-all"
                            style={{ width: `${pct ?? 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Input Summary Badges */}
                <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-[#F0FDF4] p-3 text-xs dark:bg-[#07130C] sm:grid-cols-4">
                  <div>N: <strong>{result.input_summary.nitrogen_kg_ha} kg/ha</strong></div>
                  <div>P: <strong>{result.input_summary.phosphorus_kg_ha} kg/ha</strong></div>
                  <div>K: <strong>{result.input_summary.potassium_kg_ha} kg/ha</strong></div>
                  <div>pH: <strong>{result.input_summary.ph}</strong></div>
                  <div>Temp: <strong>{result.input_summary.temperature_c} °C</strong></div>
                  <div>Humidity: <strong>{result.input_summary.humidity_pct}%</strong></div>
                  <div className="sm:col-span-2">Rain: <strong>{result.input_summary.rainfall_mm} mm</strong></div>
                </div>
              </div>

              {/* Recharts Probability Chart */}
              {chartData.length > 0 && (
                <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216]">
                  <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                    Top-3 Confidence Comparison (%)
                  </h4>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                        <XAxis dataKey="crop" tick={{ fontSize: 12 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="confidencePct" name="Confidence %" fill="#22C55E" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Separate Dataset Note vs General Agronomic Guidance */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 dark:border-emerald-900/60 dark:bg-[#0E2216]">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#166534] dark:text-[#22C55E]">
                    <Info className="h-4 w-4" />
                    Dataset Model Note
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-emerald-200/80">
                    {result.dataset_prediction_note}
                  </p>
                </div>

                <div className="rounded-2xl border border-amber-200/80 bg-white p-5 dark:border-amber-900/50 dark:bg-[#0E2216]">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#CA8A04]">
                    <Sparkles className="h-4 w-4" />
                    General Crop Explanation
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-emerald-200/80">
                    {result.general_crop_explanation}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
