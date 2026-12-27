"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Lock, Sprout } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { useToast } from "@/components/providers/ToastProvider";
import { sanitizeNextPath } from "@/lib/redirect";
import { getSupabaseClient } from "@/lib/supabase";

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const safeNext = sanitizeNextPath(searchParams.get("next"), "/dashboard");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setCheckingSession(false);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      setHasSession(Boolean(data.user));
      setCheckingSession(false);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorMsg("Authentication service is not configured.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("expired") || msg.includes("session")) {
          setErrorMsg("Your reset link has expired. Please request a new password reset email.");
        } else {
          setErrorMsg("Unable to update password right now. Please try again.");
        }
        return;
      }

      setCompleted(true);
      notify("Password updated", "You can now continue to AgriSense AI.", "success");
      setTimeout(() => {
        router.replace(safeNext);
      }, 1500);
    } catch {
      setErrorMsg("Unable to update password right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-12 sm:px-6">
      <Link
        href={`/auth?next=${encodeURIComponent(safeNext)}`}
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] hover:underline dark:text-[#22C55E]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Sign In
      </Link>

      <div className="rounded-2xl border border-emerald-200 bg-white p-7 shadow-lg dark:border-emerald-900/60 dark:bg-[#0E2216]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#166534] text-white">
            <Sprout className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Set a New Password
            </h1>
            <p className="text-xs text-slate-600 dark:text-emerald-200/75">
              Choose a strong password for your AgriSense AI account
            </p>
          </div>
        </div>

        {checkingSession ? (
          <div className="mt-6 flex items-center justify-center gap-2 py-8 text-xs text-slate-600 dark:text-emerald-200">
            <Loader2 className="h-4 w-4 animate-spin text-[#166534]" />
            <span>Verifying recovery session...</span>
          </div>
        ) : completed ? (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Password updated successfully!</span>
            </div>
            <p className="mt-1">Redirecting you to your destination...</p>
          </div>
        ) : !hasSession ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200">
              Your password reset session is missing or has expired. Please request a fresh password
              reset link.
            </div>
            <Link
              href={`/auth?mode=forgot&next=${encodeURIComponent(safeNext)}`}
              className="flex w-full items-center justify-center rounded-xl bg-[#166534] py-2.5 text-sm font-semibold text-white hover:bg-[#14532D]"
            >
              Request New Reset Link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-emerald-100">
                New Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-emerald-200 bg-white py-2 pl-9 pr-10 text-sm focus:border-[#166534] focus:outline-none dark:border-emerald-800 dark:bg-[#07130C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-2 rounded p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-emerald-100">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full rounded-xl border border-emerald-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#166534] focus:outline-none dark:border-emerald-800 dark:bg-[#07130C]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] py-2.5 text-sm font-semibold text-white transition hover:bg-[#14532D] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-[#F0FDF4] dark:bg-[#07130C]">
      <Navbar />
      <Suspense fallback={null}>
        <ResetPasswordInner />
      </Suspense>
    </div>
  );
}
