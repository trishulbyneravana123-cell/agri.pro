"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  FlaskConical,
  Leaf,
  MessageSquare,
  Wheat,
} from "lucide-react";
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
import { useAuth } from "@/components/providers/AuthProvider";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { EmptyState, LoadingCard } from "@/components/ui/StatusStates";
import { fetchHealth, fetchHistory } from "@/lib/api";
import type { HealthResponse, HistoryResponse } from "@/types/api";

export default function DashboardPage() {
  const { user, profile } = useAuth();
  const { t } = useLanguage();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [history, setHistory] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const healthRes = await fetchHealth();
        if (active) setHealth(healthRes);
      } catch {
        // Backend offline handled gracefully in UI
      }
      if (user) {
        try {
          const histRes = await fetchHistory(20);
          if (active) setHistory(histRes);
        } catch {
          if (active) setHistory(null);
        }
      } else {
        setHistory(null);
      }
      if (active) setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [user]);

  const nutrientChartData = useMemo(() => {
    if (!history) return [];
    const latestSoil = history.soil_reports[0] as Record<string, unknown> | undefined;
    if (latestSoil) {
      return [
        { nutrient: "Nitrogen (N)", value: Number(latestSoil.nitrogen || 0) },
        { nutrient: "Phosphorus (P)", value: Number(latestSoil.phosphorus || 0) },
        { nutrient: "Potassium (K)", value: Number(latestSoil.potassium || 0) },
      ];
    }
    const latestCrop = history.crop_predictions[0] as Record<string, unknown> | undefined;
    if (latestCrop) {
      return [
        { nutrient: "Nitrogen (N)", value: Number(latestCrop.nitrogen || 0) },
        { nutrient: "Phosphorus (P)", value: Number(latestCrop.phosphorus || 0) },
        { nutrient: "Potassium (K)", value: Number(latestCrop.potassium || 0) },
      ];
    }
    return [];
  }, [history]);

  const recentActivity = useMemo(() => {
    if (!history) return [];
    const items: Array<{ type: string; title: string; date: string; href: string }> = [];
    for (const c of history.crop_predictions.slice(0, 3)) {
      items.push({
        type: "Crop",
        title: `Recommended: ${String(c.recommended_crop || "Crop")}`,
        date: String(c.created_at || ""),
        href: "/crop-recommendation",
      });
    }
    for (const d of history.disease_predictions.slice(0, 3)) {
      items.push({
        type: "Disease",
        title: `Screened: ${String(d.predicted_class || "Leaf")}`,
        date: String(d.created_at || ""),
        href: "/disease-detection",
      });
    }
    for (const s of history.soil_reports.slice(0, 3)) {
      items.push({
        type: "Soil",
        title: `Soil Report: ${String(s.crop_type || "Field")} (pH ${String(s.ph || "-")})`,
        date: String(s.created_at || ""),
        href: "/soil-advisory",
      });
    }
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  }, [history]);

  const counts = history?.counts ?? {
    crop_predictions: 0,
    disease_predictions: 0,
    soil_reports: 0,
    chat_sessions: 0,
  };

  const modules = [
    {
      title: t.nav.crop,
      desc: "NPK, weather & pH ML suitability analysis",
      href: "/crop-recommendation",
      icon: Wheat,
      color: "bg-emerald-100 text-[#166534] dark:bg-emerald-900/50 dark:text-[#22C55E]",
    },
    {
      title: t.nav.disease,
      desc: "MobileNetV2 leaf symptom screening",
      href: "/disease-detection",
      icon: Leaf,
      color: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300",
    },
    {
      title: t.nav.assistant,
      desc: "Multilingual Gemini farming guidance",
      href: "/assistant",
      icon: Bot,
      color: "bg-amber-100 text-[#92400E] dark:bg-amber-900/40 dark:text-amber-300",
    },
    {
      title: t.nav.soil,
      desc: "ICAR & USDA-NRCS fertility advisory",
      href: "/soil-advisory",
      icon: FlaskConical,
      color: "bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-300",
    },
  ];

  return (
    <AppShell title={t.dashboard.welcome} subtitle={t.dashboard.subtitle}>
      <div className="space-y-6">
        {/* Welcome Hero Card */}
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216] md:flex-row md:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#CA8A04]">
              AgriSense AI Workspace
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              Welcome{profile?.full_name ? `, ${profile.full_name}` : user ? `, ${user.email}` : ""}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-emerald-200/75">
              {user
                ? "Your saved predictions and soil reports reflect your actual Supabase history."
                : "Sign in to save crop, disease, soil, and chat records to your personal farm history."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/crop-recommendation"
              className="rounded-xl bg-[#166534] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#14532D]"
            >
              New Crop Check
            </Link>
            <Link
              href="/assistant"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-[#F0FDF4] px-4 py-2.5 text-xs font-semibold text-[#166534] transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-[#07130C] dark:text-[#22C55E]"
            >
              <Bot className="h-4 w-4" />
              Ask AgriSense Assistant
            </Link>
          </div>
        </section>

        {/* Real Stat Counters */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: t.dashboard.totalCrops, value: counts.crop_predictions, icon: Wheat },
            { label: t.dashboard.totalDiseases, value: counts.disease_predictions, icon: Leaf },
            { label: t.dashboard.totalSoil, value: counts.soil_reports, icon: FlaskConical },
            { label: t.dashboard.totalChats, value: counts.chat_sessions, icon: MessageSquare },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-emerald-200/75">
                    {stat.label}
                  </span>
                  <Icon className="h-4 w-4 text-[#166534] dark:text-[#22C55E]" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
                  {stat.value}
                </p>
              </div>
            );
          })}
        </section>

        {/* Four Main Module Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#22C55E] hover:shadow-md dark:border-emerald-900/60 dark:bg-[#0E2216]"
              >
                <div className={`inline-flex rounded-xl p-2.5 ${mod.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3.5 text-base font-bold text-slate-900 dark:text-white">
                  {mod.title}
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-emerald-200/75">{mod.desc}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#166534] dark:text-[#22C55E]">
                  Open <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </section>

        {loading ? (
          <LoadingCard label="Loading saved workspace insights..." />
        ) : (
          <section className="grid gap-6 lg:grid-cols-12">
            {/* Nutrient Chart from actual saved records */}
            <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216] lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Latest Saved NPK Nutrient Profile
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-emerald-200/70">
                    Rendered exclusively from your most recent saved soil or crop record (kg/ha)
                  </p>
                </div>
                <Activity className="h-5 w-5 text-[#166534] dark:text-[#22C55E]" />
              </div>

              {nutrientChartData.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={nutrientChartData}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                      <XAxis dataKey="nutrient" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="value" fill="#166534" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  title={t.dashboard.noDataTitle}
                  description={t.dashboard.noDataDesc}
                  action={
                    <Link
                      href="/soil-advisory"
                      className="rounded-xl bg-[#166534] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532D]"
                    >
                      Run Soil Advisory
                    </Link>
                  }
                />
              )}
            </div>

            {/* Recent Activity & System Status */}
            <div className="space-y-6 lg:col-span-5">
              <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216]">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {t.dashboard.recentActivity}
                </h3>
                {recentActivity.length > 0 ? (
                  <ul className="mt-4 space-y-2.5">
                    {recentActivity.map((item, idx) => (
                      <li key={idx}>
                        <Link
                          href={item.href}
                          className="flex items-center justify-between rounded-xl border border-emerald-100 px-3.5 py-2.5 text-xs transition hover:bg-emerald-50 dark:border-emerald-900/50 dark:hover:bg-emerald-900/30"
                        >
                          <div>
                            <span className="mr-2 rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-[#166534] dark:bg-emerald-900/60 dark:text-[#22C55E]">
                              {item.type}
                            </span>
                            <span className="font-medium text-slate-800 dark:text-emerald-50">
                              {item.title}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {item.date ? new Date(item.date).toLocaleDateString() : ""}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-xs text-slate-500 dark:text-emerald-200/70">
                    No saved predictions yet. Your recent crop, disease, and soil entries will appear
                    here automatically once you run analyses while signed in.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216]">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Backend & Model Readiness
                </h3>
                {health ? (
                  <div className="mt-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-emerald-200/75">Crop ML Model</span>
                      <span
                        className={`font-semibold ${
                          health.models.crop_recommendation.available
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {health.models.crop_recommendation.available ? "Loaded" : "Not Trained"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-emerald-200/75">Disease CNN</span>
                      <span
                        className={`font-semibold ${
                          health.models.plant_disease.available
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {health.models.plant_disease.available ? "Loaded" : "Not Trained"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-emerald-200/75">Gemini AI</span>
                      <span
                        className={`font-semibold ${
                          health.integrations.gemini_configured
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {health.integrations.gemini_configured ? "Configured" : "Key Missing"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-emerald-200/75">Soil Rule Engine</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                    FastAPI backend unreachable on configured API URL. Start FastAPI to check live
                    model status.
                  </p>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
