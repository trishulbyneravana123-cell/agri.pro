"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ImagePlus,
  Leaf,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useToast } from "@/components/providers/ToastProvider";
import {
  EmptyState,
  ErrorState,
  ModelUnavailableBanner,
} from "@/components/ui/StatusStates";
import { extractApiError, predictDisease } from "@/lib/api";
import { exportDiseaseReportPdf } from "@/lib/pdfExport";
import type { DiseasePredictionResponse } from "@/types/api";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png"]);

export default function DiseaseDetectionPage() {
  const { notify } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiseasePredictionResponse | null>(null);

  const handleFileSelect = (selected: File | null) => {
    setError(null);
    setResult(null);
    if (!selected) return;

    if (!ALLOWED_TYPES.has(selected.type)) {
      setError("Invalid file type. Please upload a JPEG or PNG leaf image.");
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("File exceeds the 5 MB size limit. Please choose a smaller image.");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const clearImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleSubmit = async () => {
    if (loading) return;
    if (!file) {
      setError("Please select a JPEG or PNG leaf image first.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await predictDisease(file);
      setResult(data);
      if (!data.model_available) {
        notify("CNN model unavailable", "Trained MobileNetV2 model is not loaded yet.", "info");
      } else if (data.warnings.length > 0) {
        notify("Screening completed with warnings", data.warnings[0], "info");
      } else {
        notify("Leaf screening complete", `${data.crop_name} — ${data.disease_name}`, "success");
      }
    } catch (err) {
      setResult(null);
      const msg = extractApiError(err);
      setError(msg);
      notify("Upload analysis failed", msg, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      title="Plant Disease Detection"
      subtitle="MobileNetV2 transfer-learning leaf screening with image verification and safety disclaimers"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload Panel */}
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216] lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Upload Leaf Photograph
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-emerald-200/75">
            Accepted formats: JPEG or PNG (max 5 MB). Focus on a single well-lit plant leaf.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png"
            onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
            className="hidden"
          />

          {!previewUrl ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileSelect(e.dataTransfer.files?.[0] ?? null);
              }}
              className="mt-4 flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-300 bg-[#F0FDF4] px-6 py-12 text-center transition hover:border-[#166534] dark:border-emerald-800 dark:bg-[#07130C]"
            >
              <ImagePlus className="h-10 w-10 text-[#166534] dark:text-[#22C55E]" />
              <span className="mt-3 text-sm font-semibold text-slate-800 dark:text-emerald-50">
                Click or drag a leaf image here
              </span>
              <span className="mt-1 text-xs text-slate-500">JPEG or PNG up to 5 MB</span>
            </button>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-slate-100 dark:border-emerald-800 dark:bg-[#07130C]">
                <img
                  src={previewUrl}
                  alt="Selected leaf preview"
                  className="max-h-72 w-full object-contain"
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-emerald-200/80">
                <span className="truncate font-medium">{file?.name}</span>
                <span>{file ? `${(file.size / 1024).toFixed(0)} KB` : ""}</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 py-2 text-xs font-semibold text-[#166534] hover:bg-emerald-50 dark:border-emerald-800 dark:text-[#22C55E]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Replace Image
                </button>
                <button
                  type="button"
                  onClick={clearImage}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-red-200 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            </div>
          )}

          {error && <div className="mt-4"><ErrorState message={error} onRetry={() => void handleSubmit()} /></div>}

          <button
            type="button"
            disabled={!file || loading}
            onClick={handleSubmit}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] py-2.5 text-sm font-semibold text-white transition hover:bg-[#14532D] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Leaf className="h-4 w-4" />}
            {loading ? "Screening Leaf..." : "Analyze Leaf Image"}
          </button>

          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-[11px] text-amber-950 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
            <strong>Screening Notice:</strong> Automated image predictions assist initial screening only
            and do not replace professional plant pathology diagnosis.
          </div>
        </div>

        {/* Result Panel */}
        <div className="space-y-5 lg:col-span-7">
          {!result ? (
            <EmptyState
              title="No leaf image analyzed yet"
              description="Upload a clear JPEG or PNG leaf photo to run foliage pre-screening and MobileNetV2 disease classification."
            />
          ) : (
            <>
              {result.leaf_check && (
                <div
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-xs ${
                    result.leaf_check.passed
                      ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200"
                      : "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200"
                  }`}
                >
                  {result.leaf_check.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#CA8A04]" />
                  )}
                  <div>
                    <p className="font-bold">
                      Foliage Pre-Screen:{" "}
                      {result.leaf_check.passed ? "Passed" : "Flagged (Non-leaf or Low Foliage)"}
                    </p>
                    <p className="mt-0.5">
                      {result.leaf_check.note} (Estimated foliage ratio:{" "}
                      {(result.leaf_check.green_pixel_ratio * 100).toFixed(1)}%)
                    </p>
                  </div>
                </div>
              )}

              {!result.model_available ? (
                <ModelUnavailableBanner
                  moduleName="Plant Disease MobileNetV2"
                  reason={result.unavailable_reason}
                  trainingCommand="python ml-training/plant_disease/train_disease_model.py"
                />
              ) : (
                <div className="space-y-4 rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-[#166534] dark:bg-emerald-900/60 dark:text-[#22C55E]">
                        {result.model_version || "MobileNetV2"}
                      </span>
                      <h3 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                        {result.predicted_class
                          ? `${result.crop_name} — ${result.disease_name}`
                          : "Prediction Withheld"}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => exportDiseaseReportPdf(result)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-[#F0FDF4] px-3.5 py-2 text-xs font-semibold text-[#166534] hover:bg-emerald-100 dark:border-emerald-800 dark:bg-[#07130C] dark:text-[#22C55E]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export PDF
                    </button>
                  </div>

                  {result.confidence !== null && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>Model Confidence</span>
                        <span>{(result.confidence * 100).toFixed(1)}%</span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950">
                        <div
                          className={`h-full rounded-full ${
                            result.is_low_confidence ? "bg-[#CA8A04]" : "bg-[#22C55E]"
                          }`}
                          style={{ width: `${Math.round(result.confidence * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {result.warnings.length > 0 && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200">
                      <p className="font-bold">Screening Warnings</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4">
                        {result.warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.basic_symptoms && (
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Basic Symptoms
                      </h4>
                      <p className="mt-1 text-sm text-slate-700 dark:text-emerald-100/90">
                        {result.basic_symptoms}
                      </p>
                    </div>
                  )}

                  {result.prevention_guidance && (
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        General Prevention Guidance
                      </h4>
                      <p className="mt-1 text-sm text-slate-700 dark:text-emerald-100/90">
                        {result.prevention_guidance}
                      </p>
                    </div>
                  )}

                  <div className="rounded-xl border border-red-200/80 bg-red-50/60 p-3.5 text-xs text-red-900 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-200">
                    <div className="flex items-start gap-2">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{result.disclaimer}</span>
                    </div>
                  </div>

                  {result.supported_classes.length > 0 && (
                    <details className="rounded-xl border border-emerald-200/80 p-3 text-xs dark:border-emerald-900/60">
                      <summary className="cursor-pointer font-semibold text-[#166534] dark:text-[#22C55E]">
                        Supported Model Classes ({result.supported_classes.length})
                      </summary>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {result.supported_classes.map((cls) => (
                          <span
                            key={cls}
                            className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] text-slate-700 dark:bg-emerald-950 dark:text-emerald-200"
                          >
                            {cls.replace(/___/g, " — ").replace(/_/g, " ")}
                          </span>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
