"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Globe, Menu, Moon, Sprout, Sun, X } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import type { SupportedLanguage } from "@/types/api";

export function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-200/70 bg-white/85 backdrop-blur-md dark:border-emerald-900/50 dark:bg-[#07130C]/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#166534] text-white shadow-sm">
            <Sprout className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-bold tracking-tight text-slate-900 dark:text-emerald-50">
              AgriSense AI
            </span>
            <span className="hidden text-[11px] font-medium text-[#166534] dark:text-[#22C55E] sm:block">
              {t.tagline}
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-700 dark:text-emerald-100 lg:flex">
          <Link href="/dashboard" className="hover:text-[#166534] dark:hover:text-[#22C55E]">
            {t.nav.dashboard}
          </Link>
          <Link href="/crop-recommendation" className="hover:text-[#166534] dark:hover:text-[#22C55E]">
            {t.nav.crop}
          </Link>
          <Link href="/disease-detection" className="hover:text-[#166534] dark:hover:text-[#22C55E]">
            {t.nav.disease}
          </Link>
          <Link href="/assistant" className="hover:text-[#166534] dark:hover:text-[#22C55E]">
            {t.nav.assistant}
          </Link>
          <Link href="/about" className="hover:text-[#166534] dark:hover:text-[#22C55E]">
            {t.nav.about}
          </Link>
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <div className="flex items-center gap-1 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-2.5 py-1.5 dark:border-emerald-900 dark:bg-[#0E2216]">
            <Globe className="h-3.5 w-3.5 text-[#166534] dark:text-[#22C55E]" />
            <select
              aria-label="Select Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none dark:text-emerald-100"
            >
              <option value="en" className="dark:bg-[#0E2216]">EN</option>
              <option value="kn" className="dark:bg-[#0E2216]">ಕನ್ನಡ</option>
              <option value="hi" className="dark:bg-[#0E2216]">हिन्दी</option>
            </select>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="rounded-xl border border-emerald-200 p-2 text-slate-700 transition hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-100 dark:hover:bg-[#0E2216]"
          >
            {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            href={user ? "/dashboard" : "/auth"}
            className="rounded-xl bg-[#166534] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#14532D]"
          >
            {user ? t.nav.dashboard : t.nav.signIn}
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-slate-700 dark:text-emerald-100 lg:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-emerald-200/70 bg-white px-4 py-4 dark:border-emerald-900/50 dark:bg-[#07130C] lg:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium">
            <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
              {t.nav.dashboard}
            </Link>
            <Link href="/crop-recommendation" onClick={() => setMobileOpen(false)}>
              {t.nav.crop}
            </Link>
            <Link href="/disease-detection" onClick={() => setMobileOpen(false)}>
              {t.nav.disease}
            </Link>
            <Link href="/assistant" onClick={() => setMobileOpen(false)}>
              {t.nav.assistant}
            </Link>
            <Link href="/soil-advisory" onClick={() => setMobileOpen(false)}>
              {t.nav.soil}
            </Link>
            <Link href="/about" onClick={() => setMobileOpen(false)}>
              {t.nav.about}
            </Link>
            <div className="flex items-center justify-between pt-2">
              <select
                aria-label="Select Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="rounded-lg border border-emerald-200 px-2.5 py-1.5 text-xs dark:border-emerald-800 dark:bg-[#0E2216]"
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ</option>
                <option value="hi">हिन्दी</option>
              </select>
              <button
                type="button"
                onClick={toggleTheme}
                className="rounded-lg border border-emerald-200 p-2 dark:border-emerald-800"
              >
                {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              </button>
              <Link
                href={user ? "/dashboard" : "/auth"}
                className="rounded-lg bg-[#166534] px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                {user ? t.nav.dashboard : t.nav.signIn}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
