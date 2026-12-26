"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Filter, History, Search } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { EmptyState, ErrorState, LoadingCard } from "@/components/ui/StatusStates";
import { extractApiError, fetchHistory } from "@/lib/api";
import type { HistoryResponse } from "@/types/api";

type CategoryFilter = "all" | "crop" | "disease" | "soil" | "chat";

interface UnifiedHistoryRow {
  id: string;
  category: Exclude<CategoryFilter, "all">;
  title: string;
  summary: string;
  createdAt: string;
}

export default function HistoryPage() {
  const { user } = useAuth();
  const [data, setData] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    fetchHistory(100)
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(extractApiError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const rows = useMemo<UnifiedHistoryRow[]>(() => {
    if (!data) return [];
    const list: UnifiedHistoryRow[] = [];

    for (const item of data.crop_predictions) {
      list.push({
        id: String(item.id),
        category: "crop",
        title: `Crop: ${String(item.recommended_crop || "Unknown")}`,
        summary: `N:${item.nitrogen} P:${item.phosphorus} K:${item.potassium} · pH:${item.ph} · Rain:${item.rainfall}mm`,
        createdAt: String(item.created_at || ""),
      });
    }
    for (const item of data.disease_predictions) {
      list.push({
        id: String(item.id),
        category: "disease",
        title: `Leaf Screening: ${String(item.predicted_class || item.image_filename || "Leaf")}`,
        summary: `Confidence: ${
          item.confidence !== null && item.confidence !== undefined
            ? `${(Number(item.confidence) * 100).toFixed(1)}%`
            : "N/A"
        }`,
        createdAt: String(item.created_at || ""),
      });
    }
    for (const item of data.soil_reports) {
      list.push({
        id: String(item.id),
        category: "soil",
        title: `Soil Report: ${String(item.crop_type || "Crop")}`,
        summary: `pH ${item.ph} (${item.ph_classification}) · N:${item.nitrogen} P:${item.phosphorus} K:${item.potassium} kg/ha`,
        createdAt: String(item.created_at || ""),
      });
    }
    for (const item of data.chat_sessions) {
      list.push({
        id: String(item.id),
        category: "chat",
        title: `Assistant: ${String(item.title || "Farming Consultation")}`,
        summary: `Language: ${String(item.language || "en").toUpperCase()}`,
        createdAt: String(item.updated_at || item.created_at || ""),
      });
    }

    return list
      .filter((r) => (category === "all" ? true : r.category === category))
      .filter((r) => {
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return r.title.toLowerCase().includes(q) || r.summary.toLowerCase().includes(q);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data, category, query]);

  return (
    <AppShell
      title="Prediction History"
      subtitle="Search and filter your saved crop recommendations, leaf screenings, soil reports, and chats"
    >
      {!user ? (
        <EmptyState
          title="Sign in to view your prediction history"
          description="Your agronomic history is protected by Supabase Row-Level Security and tied to your authenticated account."
          action={
            <Link
              href="/auth"
              className="rounded-xl bg-[#166534] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#14532D]"
            >
              Sign In / Create Account
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Search and Filter Controls */}
          <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216] sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by crop name, disease class, pH, or topic..."
                className="w-full rounded-xl border border-emerald-200 bg-[#F0FDF4] py-2 pl-9 pr-3 text-sm focus:border-[#166534] focus:outline-none dark:border-emerald-800 dark:bg-[#07130C]"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-400" />
              <select
                aria-label="Filter by module"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryFilter)}
                className="rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-2 text-xs font-semibold dark:border-emerald-800 dark:bg-[#07130C]"
              >
                <option value="all">All Modules</option>
                <option value="crop">Crop Recommendation</option>
                <option value="disease">Disease Detection</option>
                <option value="soil">Soil Advisory</option>
                <option value="chat">AI Assistant Chats</option>
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingCard label="Loading your saved farm records..." />
          ) : error ? (
            <ErrorState message={error} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No matching history records"
              description="Try clearing your search filter or run a new analysis in any AgriSense AI module."
            />
          ) : (
            <div className="space-y-2.5">
              {rows.map((row) => (
                <div
                  key={`${row.category}-${row.id}`}
                  className="flex flex-col justify-between gap-2 rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216] sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[#166534] dark:bg-emerald-900/60 dark:text-[#22C55E]">
                      <History className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{row.title}</p>
                      <p className="text-xs text-slate-600 dark:text-emerald-200/75">{row.summary}</p>
                    </div>
                  </div>
                  <span className="text-xs text-slate-400">
                    {row.createdAt ? new Date(row.createdAt).toLocaleString() : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
