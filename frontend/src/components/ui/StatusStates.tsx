"use client";

import React from "react";
import { AlertTriangle, Database, Inbox, Loader2 } from "lucide-react";

export function LoadingCard({ label = "Analyzing data..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-200/80 bg-white p-10 text-center shadow-sm dark:border-emerald-900/60 dark:bg-[#0E2216]">
      <Loader2 className="h-9 w-9 animate-spin text-[#166534] dark:text-[#22C55E]" />
      <p className="mt-3 text-sm font-medium text-slate-700 dark:text-emerald-100">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-300 bg-white/80 px-6 py-12 text-center dark:border-emerald-800/80 dark:bg-[#0E2216]/70">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-[#166534] dark:bg-emerald-900/50 dark:text-[#22C55E]">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-emerald-50">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-emerald-200/75">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50/80 p-5 dark:border-red-900/60 dark:bg-red-950/30">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
        <div className="flex-1">
          <h4 className="text-sm font-semibold text-red-900 dark:text-red-200">{title}</h4>
          <p className="mt-1 text-sm text-red-700 dark:text-red-300/90">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
            >
              Try Again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ModelUnavailableBanner({
  moduleName,
  reason,
  trainingCommand,
}: {
  moduleName: string;
  reason?: string | null;
  trainingCommand: string;
}) {
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 dark:border-amber-700/60 dark:bg-amber-950/30">
      <div className="flex items-start gap-3">
        <Database className="mt-0.5 h-5 w-5 shrink-0 text-[#CA8A04]" />
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
            {moduleName} Model Not Loaded Yet
          </h4>
          <p className="text-sm text-amber-900/90 dark:text-amber-100/80">
            {reason ||
              "Trained model weights are not present yet. AgriSense AI never fabricates predictions or accuracy scores."}
          </p>
          <div className="rounded-lg bg-white/80 px-3 py-2 font-mono text-xs text-slate-800 dark:bg-black/40 dark:text-amber-100">
            {trainingCommand}
          </div>
        </div>
      </div>
    </div>
  );
}
