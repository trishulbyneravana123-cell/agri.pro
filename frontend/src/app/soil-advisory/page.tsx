"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Download,
  FlaskConical,
  Loader2,
  Sprout,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { useToast } from "@/components/providers/ToastProvider";
import { EmptyState, ErrorState } from "@/components/ui/StatusStates";
import { analyzeSoil, extractApiError } from "@/lib/api";
import { exportSoilReportPdf } from "@/lib/pdfExport";
import type { SoilAnalyzeResponse } from "@/types/api";

export default function SoilAdvisoryPage() {
  const { notify } = useToast();

  const [nitrogen, setNitrogen] = useState("");
  const [phosphorus, setPhosphorus] = useState("");
  const [potassium, setPotassium] = useState("");
  const [ph, setPh] = useState("");
  const [cropType, setCropType] = useState("Rice");
  const [soilType, setSoilType] = useState("");
  const [organicCarbon, setOrganicCarbon] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SoilAnalyzeResponse | null>(null);

  const handleSample = () => {
    setNitrogen("220");
    setPhosphorus("16");
    setPotassium("305");
    setPh("6.6");
    setCropType("Rice");
    setSoilType("Alluvial");
    setOrganicCarbon("0.45");
    notify("Sample soil test filled", "ICAR Soil Health Card style test sample loaded.", "info");
  };

  const runSoilAnalysis = async () => {
    if (loading) return;
    setError(null);
    setResult(null);

    if ([nitrogen, phosphorus, potassium, ph].some((v) => v.trim() === "") || !cropType.trim()) {
      setError("Please fill Nitrogen, Phosphorus, Potassium, Soil pH, and Target Crop.");
      return;
    }

    const n = Number(nitrogen);
    const p = Number(phosphorus);
    const k = Number(potassium);
    const phVal = Number(ph);
    const ocVal = organicCarbon.trim() ? Number(organicCarbon) : undefined;

    if ([n, p, k, phVal].some((v) => !Number.isFinite(v)) || (ocVal !== undefined && !Number.isFinite(ocVal))) {
      setError("Please enter valid finite numeric values for N, P, K, Soil pH, and Organic Carbon.");
      return;
    }

    setLoading(true);
    try {
      const data = await analyzeSoil({
        nitrogen: n,
        phosphorus: p,
        potassium: k,
        ph: phVal,
        crop_type: cropType.trim(),
        soil_type: soilType.trim() || undefined,
        organic_carbon: ocVal,
      });
      setResult(data);
      notify("Soil advisory generated", `pH Status: ${data.ph_classification}`, "success");
    } catch (err) {
      setResult(null);
      const msg = extractApiError(err);
      setError(msg);
      notify("Soil analysis failed", msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSoilAnalysis();
  };

  const statusBadgeColor = (status: string) => {
    if (status === "Low") return "bg-amber-100 text-[#92400E] dark:bg-amber-900/50 dark:text-amber-200";
    if (status === "Medium") return "bg-emerald-100 text-[#166534] dark:bg-emerald-900/60 dark:text-[#22C55E]";
    return "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200";
  };

  const barColor = (status: string) => {
    if (status === "Low") return "#CA8A04";
    if (status === "Medium") return "#22C55E";
    return "#166534";
  };

  return (
    <AppShell
      title="Soil & Fertilizer Advisory"
      subtitle="Configurable rule engine grounded in ICAR Soil Health Card and USDA-NRCS pH standards"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form */}
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216] lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Soil Test Parameters
            </h2>
            <button
              type="button"
              onClick={handleSample}
              className="rounded-lg border border-emerald-300 px-2.5 py-1 text-xs font-semibold text-[#166534] hover:bg-emerald-50 dark:border-emerald-800 dark:text-[#22C55E]"
            >
              Fill Sample Assay
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Nitrogen (N, kg/ha)</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={1200}
                  step="0.1"
                  value={nitrogen}
                  onChange={(e) => setNitrogen(e.target.value)}
                  placeholder="e.g., 240"
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Phosphorus (P, kg/ha)</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={400}
                  step="0.1"
                  value={phosphorus}
                  onChange={(e) => setPhosphorus(e.target.value)}
                  placeholder="e.g., 16"
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Potassium (K, kg/ha)</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={1200}
                  step="0.1"
                  value={potassium}
                  onChange={(e) => setPotassium(e.target.value)}
                  placeholder="e.g., 220"
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Soil pH</label>
                <input
                  type="number"
                  required
                  min={2.5}
                  max={10.5}
                  step="0.05"
                  value={ph}
                  onChange={(e) => setPh(e.target.value)}
                  placeholder="e.g., 6.6"
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Target Crop</label>
              <input
                type="text"
                required
                value={cropType}
                onChange={(e) => setCropType(e.target.value)}
                placeholder="Rice, Wheat, Maize, Tomato, Cotton..."
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
              />
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Soil Type (Optional)</label>
                <select
                  value={soilType}
                  onChange={(e) => setSoilType(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
                >
                  <option value="">Select if known</option>
                  <option value="Alluvial">Alluvial</option>
                  <option value="Black Cotton">Black Cotton</option>
                  <option value="Red Loam">Red Loam</option>
                  <option value="Laterite">Laterite</option>
                  <option value="Sandy Loam">Sandy Loam</option>
                  <option value="Clay Loam">Clay Loam</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Organic Carbon % (Optional)</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step="0.01"
                  value={organicCarbon}
                  onChange={(e) => setOrganicCarbon(e.target.value)}
                  placeholder="e.g., 0.55"
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
                />
              </div>
            </div>

            {error && <ErrorState message={error} onRetry={() => void runSoilAnalysis()} />}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] py-2.5 text-sm font-semibold text-white transition hover:bg-[#14532D] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FlaskConical className="h-4 w-4" />
              )}
              {loading ? "Analyzing Soil Profile..." : "Generate Soil Advisory"}
            </button>
          </form>
        </div>

        {/* Results */}
        <div className="space-y-5 lg:col-span-7">
          {!result ? (
            <EmptyState
              title="Enter soil test values to generate advisory"
              description="Submit available Nitrogen, Phosphorus, Potassium (kg/ha), and Soil pH to view documented fertility ratings and crop-specific guidance."
            />
          ) : (
            <>
              {/* Header + pH Summary */}
              <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#CA8A04]">
                      Target Crop: {result.crop_type}
                      {result.soil_type ? ` · ${result.soil_type} Soil` : ""}
                    </p>
                    <h3 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                      Soil pH {result.ph} — {result.ph_classification}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-emerald-200/80">
                      {result.ph_observation}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => exportSoilReportPdf(result)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-[#F0FDF4] px-3.5 py-2 text-xs font-semibold text-[#166534] hover:bg-emerald-100 dark:border-emerald-800 dark:bg-[#07130C] dark:text-[#22C55E]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export PDF
                  </button>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  {result.nutrient_evaluations.map((n) => (
                    <div
                      key={n.nutrient}
                      className="rounded-xl border border-emerald-100 bg-[#F0FDF4] p-3.5 dark:border-emerald-900/60 dark:bg-[#07130C]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-emerald-100">
                          {n.nutrient}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusBadgeColor(
                            n.status
                          )}`}
                        >
                          {n.status}
                        </span>
                      </div>
                      <p className="mt-1.5 text-lg font-extrabold text-slate-900 dark:text-white">
                        {n.value} <span className="text-xs font-medium">{n.unit}</span>
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">{n.reference_range}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Nutrient Chart */}
              <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216]">
                <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                  Measured Available Nutrients (kg/ha)
                </h4>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={result.nutrient_evaluations}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                      <XAxis dataKey="nutrient" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                        {result.nutrient_evaluations.map((entry) => (
                          <Cell key={entry.nutrient} fill={barColor(entry.status)} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Advisory Details */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 dark:border-emerald-900/60 dark:bg-[#0E2216]">
                  <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#166534] dark:text-[#22C55E]">
                    <Sprout className="h-4 w-4" />
                    Organic Amendments & Health
                  </h4>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs text-slate-700 dark:text-emerald-100/85">
                    {result.organic_amendments.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                    {result.soil_health_observations.slice(1).map((item, i) => (
                      <li key={`obs-${i}`}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 dark:border-emerald-900/60 dark:bg-[#0E2216]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#166534] dark:text-[#22C55E]">
                    Rule-Based Fertilizer & Crop Guidance
                  </h4>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs text-slate-700 dark:text-emerald-100/85">
                    {result.crop_considerations.map((item, i) => (
                      <li key={`c-${i}`}>{item}</li>
                    ))}
                    {result.fertilizer_guidance.map((item, i) => (
                      <li key={`f-${i}`}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Safety Warnings & References */}
              <div className="rounded-2xl border border-amber-300/80 bg-amber-50/80 p-4 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200">
                <p className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="h-4 w-4 text-[#CA8A04]" />
                  Safety & Dosage Calibration Warnings
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {result.safety_warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 text-xs dark:border-emerald-900/60 dark:bg-[#0E2216]">
                <p className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-emerald-100">
                  <BookOpen className="h-4 w-4 text-[#166534] dark:text-[#22C55E]" />
                  Documented Threshold References
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600 dark:text-emerald-200/80">
                  {result.references.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
