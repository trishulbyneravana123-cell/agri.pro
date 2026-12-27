"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Save, UserCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { getSupabaseClient } from "@/lib/supabase";
import type { SupportedLanguage } from "@/types/api";

export default function SettingsPage() {
  const { user, profile, refreshProfile } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { theme, setTheme } = useTheme();
  const { notify } = useToast();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [farmLocation, setFarmLocation] = useState("");
  const [farmSize, setFarmSize] = useState("");
  const [primaryCrops, setPrimaryCrops] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setPhone(profile.phone || "");
      setFarmLocation(profile.farm_location || "");
      setFarmSize(profile.farm_size_acres !== null ? String(profile.farm_size_acres) : "");
      setPrimaryCrops(profile.primary_crops.join(", "));
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();

    if (!supabase || !user) {
      notify(
        "Local preferences updated",
        "Language and theme are saved locally. Sign in with Supabase to persist profile fields.",
        "info"
      );
      return;
    }

    if (farmSize.trim()) {
      const parsedSize = Number(farmSize);
      if (Number.isNaN(parsedSize) || parsedSize < 0) {
        notify("Invalid farm size", "Farm size must be zero or a positive number.", "error");
        return;
      }
    }

    setSaving(true);
    try {
      const cropsArray = primaryCrops
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

      const { error } = await supabase.from("profiles").upsert({
        id: user.id,
        email: user.email,
        full_name: fullName.trim(),
        phone: phone.trim(),
        farm_location: farmLocation.trim(),
        farm_size_acres: farmSize.trim() ? Number(farmSize) : null,
        primary_crops: cropsArray,
        preferred_language: language,
        theme_preference: theme,
      });

      if (error) throw error;
      await refreshProfile();
      notify("Profile saved", "Your farmer profile and preferences have been updated.", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update profile.";
      notify("Save failed", msg, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Profile & Settings"
      subtitle="Manage your farm profile, language preference, and light/dark appearance"
    >
      <div className="mx-auto max-w-3xl rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216]">
        <div className="flex items-center gap-3 border-b border-emerald-100 pb-4 dark:border-emerald-900/60">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-[#166534] dark:bg-emerald-900/60 dark:text-[#22C55E]">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Farmer Account & Preferences
            </h2>
            <p className="text-xs text-slate-500">
              {user ? `Signed in as ${user.email}` : "Preview mode (not signed in)"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Phone (Optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Farm Location / District</label>
              <input
                type="text"
                value={farmLocation}
                onChange={(e) => setFarmLocation(e.target.value)}
                placeholder="e.g., Mandya, Karnataka"
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Farm Size (Acres)</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={farmSize}
                onChange={(e) => setFarmSize(e.target.value)}
                placeholder="e.g., 4.5"
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              Primary Crops (comma-separated)
            </label>
            <input
              type="text"
              value={primaryCrops}
              onChange={(e) => setPrimaryCrops(e.target.value)}
              placeholder="Rice, Ragi, Tomato"
              className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Preferred Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Interface Theme</label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as "light" | "dark")}
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#07130C]"
              >
                <option value="light">Light Theme</option>
                <option value="dark">Dark Theme</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14532D] disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Profile & Settings
          </button>
        </form>
      </div>
    </AppShell>
  );
}
