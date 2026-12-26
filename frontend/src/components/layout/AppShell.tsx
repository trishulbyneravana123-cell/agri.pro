"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  FlaskConical,
  Globe,
  History,
  Info,
  LayoutDashboard,
  Leaf,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldAlert,
  Sprout,
  Sun,
  Wheat,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { LoadingCard } from "@/components/ui/StatusStates";
import type { SupportedLanguage } from "@/types/api";

interface AppShellProps {
  title: string;
  subtitle?: string;
  requireAuth?: boolean;
  children: React.ReactNode;
}

export function AppShell({ title, subtitle, requireAuth = true, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, loading, supabaseConfigured, signOut } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (requireAuth && supabaseConfigured && !loading && !user) {
      router.replace(`/auth?next=${encodeURIComponent(pathname)}`);
    }
  }, [requireAuth, supabaseConfigured, loading, user, router, pathname]);

  const navItems = [
    { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/crop-recommendation", label: t.nav.crop, icon: Wheat },
    { href: "/disease-detection", label: t.nav.disease, icon: Leaf },
    { href: "/assistant", label: t.nav.assistant, icon: Bot },
    { href: "/soil-advisory", label: t.nav.soil, icon: FlaskConical },
    { href: "/history", label: t.nav.history, icon: History },
    { href: "/settings", label: t.nav.settings, icon: Settings },
    { href: "/about", label: t.nav.about, icon: Info },
  ];

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
  };

  if (requireAuth && supabaseConfigured && (loading || !user)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F0FDF4] p-6 dark:bg-[#07130C]">
        <div className="w-full max-w-md">
          <LoadingCard label="Verifying authenticated session..." />
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <Link
          href="/"
          className="flex items-center gap-2.5 border-b border-emerald-100 px-5 py-4 dark:border-emerald-900/60"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#166534] text-white">
            <Sprout className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-emerald-50">AgriSense AI</p>
            <p className="text-[11px] font-medium text-[#166534] dark:text-[#22C55E]">
              Decision Support
            </p>
          </div>
        </Link>

        <nav className="space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[#166534] text-white shadow-sm"
                    : "text-slate-700 hover:bg-emerald-50 hover:text-[#166534] dark:text-emerald-100/85 dark:hover:bg-emerald-900/40"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-emerald-100 p-3 dark:border-emerald-900/60">
        {user ? (
          <div className="space-y-2.5 rounded-xl bg-[#F0FDF4] p-3 dark:bg-[#07130C]">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-emerald-50">
                {profile?.full_name || "Farmer Account"}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-emerald-300/70">
                {user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-red-50 hover:text-red-700 dark:border-emerald-800 dark:bg-[#0E2216] dark:text-emerald-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t.nav.signOut}
            </button>
          </div>
        ) : (
          <Link
            href="/auth"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#14532D]"
          >
            <LogIn className="h-4 w-4" />
            {t.nav.signIn}
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F0FDF4] text-slate-900 dark:bg-[#07130C] dark:text-emerald-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-emerald-200/80 bg-white dark:border-emerald-900/60 dark:bg-[#0E2216] lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 bg-white shadow-2xl dark:bg-[#0E2216]">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-emerald-200/80 bg-white/85 backdrop-blur-md dark:border-emerald-900/60 dark:bg-[#0E2216]/85">
          <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="rounded-lg border border-emerald-200 p-2 text-slate-700 dark:border-emerald-800 dark:text-emerald-100 lg:hidden"
                aria-label="Open sidebar"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold text-slate-900 dark:text-emerald-50 sm:text-xl">
                  {title}
                </h1>
                {subtitle && (
                  <p className="truncate text-xs text-slate-600 dark:text-emerald-200/75">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-2.5 py-1.5 dark:border-emerald-800 dark:bg-[#07130C]">
                <Globe className="h-3.5 w-3.5 text-[#166534] dark:text-[#22C55E]" />
                <select
                  aria-label="Language Selector"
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
                aria-label="Toggle theme"
                className="rounded-xl border border-emerald-200 bg-white p-2 text-slate-700 transition hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#07130C] dark:text-emerald-100"
              >
                {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {!supabaseConfigured && requireAuth && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#CA8A04]" />
              <span>
                <strong>Local Academic Preview Mode:</strong> Supabase Auth environment variables are not
                configured yet (`NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Modules
                run live against FastAPI, while account login and database persistence stay disabled until
                Supabase is configured.
              </span>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
