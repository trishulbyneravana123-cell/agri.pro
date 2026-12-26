"use client";

import React from "react";
import Link from "next/link";
import { Cpu, Database, Layers, ShieldCheck, Sprout } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#F0FDF4] text-slate-900 dark:bg-[#07130C] dark:text-emerald-50">
      <Navbar />
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-emerald-200/80 bg-white p-8 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216]">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-[#166534] dark:bg-emerald-900/60 dark:text-[#22C55E]">
            <Sprout className="h-3.5 w-3.5" />
            Academic & Production-Oriented Architecture
          </div>
          <h1 className="mt-4 text-3xl font-extrabold text-slate-900 dark:text-white">
            About AgriSense AI
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-emerald-200/80">
            <strong>AgriSense AI</strong> — <em>An Intelligent Agricultural Decision Support System
            Using Generative AI and Machine Learning</em> — unifies four core agricultural AI modules
            inside a single full-stack platform designed for transparency, reproducibility, and farmer
            usability.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 dark:border-emerald-900/60 dark:bg-[#0E2216]">
            <Cpu className="h-6 w-6 text-[#166534] dark:text-[#22C55E]" />
            <h2 className="mt-3 text-lg font-bold">Machine Learning & Deep Learning</h2>
            <ul className="mt-2.5 list-disc space-y-2 pl-4 text-xs leading-relaxed text-slate-600 dark:text-emerald-200/80">
              <li>
                <strong>Crop Recommendation:</strong> Compares Random Forest, Decision Tree, and
                scaled KNN classifiers on held-out test metrics and exports the winning model via
                Joblib.
              </li>
              <li>
                <strong>Plant Disease Detection:</strong> MobileNetV2 transfer learning with image
                augmentation, checkpointing, held-out confusion matrix evaluation, foliage pre-screen
                heuristics, and confidence thresholding.
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 dark:border-emerald-900/60 dark:bg-[#0E2216]">
            <Layers className="h-6 w-6 text-[#CA8A04]" />
            <h2 className="mt-3 text-lg font-bold">Generative AI & Soil Rule Engine</h2>
            <ul className="mt-2.5 list-disc space-y-2 pl-4 text-xs leading-relaxed text-slate-600 dark:text-emerald-200/80">
              <li>
                <strong>AgriSense Assistant:</strong> Uses the official Google Gemini SDK strictly
                through FastAPI with farmer-friendly prompts in English, Kannada, and Hindi.
              </li>
              <li>
                <strong>Soil & Fertilizer Advisory:</strong> Reference-based rule engine citing ICAR
                Soil Health Card NPK/OC ratings and USDA-NRCS pH classifications without inventing
                universal chemical dosages.
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 dark:border-emerald-900/60 dark:bg-[#0E2216]">
            <Database className="h-6 w-6 text-[#166534] dark:text-[#22C55E]" />
            <h2 className="mt-3 text-lg font-bold">Stack & Security</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-emerald-200/80">
              Built with Next.js App Router, TypeScript, Tailwind CSS, Recharts, FastAPI, Pydantic,
              Scikit-learn, TensorFlow/Keras, and Supabase PostgreSQL with Auth and Row-Level Security
              (RLS).
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 dark:border-emerald-900/60 dark:bg-[#0E2216]">
            <ShieldCheck className="h-6 w-6 text-[#22C55E]" />
            <h2 className="mt-3 text-lg font-bold">Known Limitations & Ethics</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-emerald-200/80">
              Predictions are decision-support screening aids only. Leaf disease models depend on
              trained dataset classes (such as PlantVillage) and field lighting; soil recommendations
              must be calibrated with local laboratory tests and Krishi Vigyan Kendra (KVK) experts.
            </p>
          </div>
        </div>

        <div className="flex justify-center">
          <Link
            href="/dashboard"
            className="rounded-xl bg-[#166534] px-6 py-3 text-sm font-semibold text-white hover:bg-[#14532D]"
          >
            Go to Dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
