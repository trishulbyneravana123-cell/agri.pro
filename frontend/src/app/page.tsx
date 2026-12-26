"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  FlaskConical,
  Leaf,
  ShieldCheck,
  Sparkles,
  Wheat,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { useLanguage } from "@/components/providers/LanguageProvider";

export default function LandingPage() {
  const { t } = useLanguage();

  const modules = [
    {
      title: "Crop Recommendation",
      description:
        "Evaluates N, P, K, temperature, humidity, soil pH, and rainfall using held-out validated Random Forest, Decision Tree, and KNN models.",
      href: "/crop-recommendation",
      icon: Wheat,
      badge: "Scikit-learn ML",
    },
    {
      title: "Plant Disease Detection",
      description:
        "MobileNetV2 transfer-learning leaf screening with image verification, confidence warnings, symptom guides, and pathology disclaimers.",
      href: "/disease-detection",
      icon: Leaf,
      badge: "TensorFlow CNN",
    },
    {
      title: "AgriSense Assistant",
      description:
        "Farmer-friendly conversational guidance powered by Google Gemini via secure FastAPI backend with English, Kannada, and Hindi support.",
      href: "/assistant",
      icon: Bot,
      badge: "Gemini GenAI",
    },
    {
      title: "Soil & Fertilizer Advisory",
      description:
        "Reference-based fertility evaluation grounded in documented ICAR Soil Health Card and USDA-NRCS pH classifications.",
      href: "/soil-advisory",
      icon: FlaskConical,
      badge: "Rule Engine",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F0FDF4] text-slate-900 dark:bg-[#07130C] dark:text-emerald-50">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-emerald-200/70 dark:border-emerald-900/50">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#166534] shadow-xs dark:border-emerald-800 dark:bg-[#0E2216] dark:text-[#22C55E]">
              <Sparkles className="h-3.5 w-3.5 text-[#CA8A04]" />
              <span>{t.hero.badge}</span>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              AgriSense AI
              <span className="mt-2 block text-2xl font-bold text-[#166534] dark:text-[#22C55E] sm:text-3xl">
                {t.hero.title}
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-emerald-100/80 sm:text-lg">
              {t.hero.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#14532D]"
              >
                {t.hero.ctaPrimary}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/about"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-white px-6 py-3 text-sm font-semibold text-[#166534] transition hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#0E2216] dark:text-emerald-100"
              >
                {t.hero.ctaSecondary}
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-4 text-xs sm:max-w-md">
              <div className="rounded-xl border border-emerald-200/80 bg-white/90 p-3 dark:border-emerald-900/60 dark:bg-[#0E2216]">
                <p className="font-bold text-[#166534] dark:text-[#22C55E]">4 AI Modules</p>
                <p className="mt-0.5 text-slate-600 dark:text-emerald-200/75">Unified Dashboard</p>
              </div>
              <div className="rounded-xl border border-emerald-200/80 bg-white/90 p-3 dark:border-emerald-900/60 dark:bg-[#0E2216]">
                <p className="font-bold text-[#CA8A04]">3 Languages</p>
                <p className="mt-0.5 text-slate-600 dark:text-emerald-200/75">EN · ಕನ್ನಡ · हिन्दी</p>
              </div>
              <div className="rounded-xl border border-emerald-200/80 bg-white/90 p-3 dark:border-emerald-900/60 dark:bg-[#0E2216]">
                <p className="font-bold text-[#166534] dark:text-[#22C55E]">RLS Secured</p>
                <p className="mt-0.5 text-slate-600 dark:text-emerald-200/75">Supabase Postgres</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-emerald-200/80 bg-white p-3 shadow-xl dark:border-emerald-900/60 dark:bg-[#0E2216]">
              <img
                src="/images/hero-farm.svg"
                alt="AgriSense AI agricultural field telemetry illustration"
                className="h-auto w-full rounded-2xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Four Core Modules */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[#CA8A04]">
            Unified Decision Support
          </p>
          <h2 className="mt-1.5 text-3xl font-bold text-slate-900 dark:text-white">
            Four Integrated Agricultural AI Engines
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-emerald-200/80">
            Every module enforces strict input validation, transparent model status, and honest separation
            between ML predictions and general agronomic explanations.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group flex flex-col justify-between rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-1 hover:border-[#22C55E] hover:shadow-lg dark:border-emerald-900/60 dark:bg-[#0E2216]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-[#166534] transition group-hover:bg-[#166534] group-hover:text-white dark:bg-emerald-900/50 dark:text-[#22C55E]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full bg-amber-100/80 px-2.5 py-1 text-[11px] font-semibold text-[#92400E] dark:bg-amber-900/40 dark:text-amber-200">
                      {mod.badge}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                    {mod.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-emerald-200/75">
                    {mod.description}
                  </p>
                </div>

                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#166534] dark:text-[#22C55E]">
                  Launch Module
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Scientific & Data Integrity Pillars */}
      <section className="border-t border-emerald-200/70 bg-white/70 py-14 dark:border-emerald-900/50 dark:bg-[#0E2216]/40">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-3 lg:px-8">
          <div className="flex items-start gap-3.5">
            <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-[#166534] dark:text-[#22C55E]" />
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">Zero Fabricated Metrics</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-emerald-200/75">
                If a trained Joblib/Keras artifact or Gemini key is absent, the platform reports its exact
                unavailable state rather than mocking predictions.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <CheckCircle2 className="mt-1 h-6 w-6 shrink-0 text-[#22C55E]" />
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">Documented Soil Standards</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-emerald-200/75">
                Nutrient classifications reference ICAR Soil Health Card fertility classes and USDA-NRCS
                soil pH categories with explicit units.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <Bot className="mt-1 h-6 w-6 shrink-0 text-[#CA8A04]" />
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">Safe Agronomic AI</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-emerald-200/75">
                Screening disclaimers, foliage pre-checks, and KVK referral guidance protect farmers from
                blind reliance on automated outputs.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-emerald-200/70 py-8 text-center text-xs text-slate-600 dark:border-emerald-900/50 dark:text-emerald-200/70">
        <p className="font-semibold text-[#166534] dark:text-[#22C55E]">
          AgriSense AI — Smarter Farming Through Artificial Intelligence
        </p>
        <p className="mt-1">Academic Production-Oriented Decision Support System · Next.js + FastAPI + Supabase + Gemini</p>
      </footer>
    </div>
  );
}
