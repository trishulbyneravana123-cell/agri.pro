"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Sprout,
  User,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { sanitizeNextPath } from "@/lib/redirect";
import { buildAuthRedirectUrl } from "@/lib/siteUrl";
import { getSupabaseClient } from "@/lib/supabase";

type AuthMode = "login" | "signup" | "verify_pending" | "forgot";

const RESEND_COOLDOWN_SECONDS = 60;

function mapAuthError(err: unknown): {
  message: string;
  isUnverified?: boolean;
  isAlreadyRegistered?: boolean;
} {
  const raw = err instanceof Error ? err.message.toLowerCase() : "";
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code || "").toLowerCase()
      : "";

  if (raw.includes("email not confirmed") || code === "email_not_confirmed") {
    return {
      message:
        "Your email address is not verified yet. Check your inbox (or spam folder), resend the link below, or if this account was created before turning off email confirmation, confirm/remove it in Supabase Users.",
      isUnverified: true,
    };
  }
  if (
    raw.includes("already registered") ||
    raw.includes("already exists") ||
    code === "user_already_exists"
  ) {
    return {
      message:
        "An account with this email already exists. Switch to Login to sign in (or reset your password if needed).",
      isAlreadyRegistered: true,
    };
  }
  if (raw.includes("invalid login credentials")) {
    return {
      message: "Incorrect email or password. Please double-check your credentials and try again.",
    };
  }
  if (raw.includes("rate limit") || raw.includes("too many requests") || raw.includes("over_email_send_rate_limit")) {
    return {
      message: "Too many email requests right now. Please wait a minute before trying again.",
    };
  }
  if (raw.includes("password")) {
    return {
      message: "Password must be at least 6 characters long.",
    };
  }
  if (raw.includes("invalid format") || raw.includes("unable to validate email")) {
    return {
      message: "Please enter a valid email address.",
    };
  }
  if (raw.includes("network") || raw.includes("fetch")) {
    return {
      message: "Unable to reach the authentication service. Check your internet connection and retry.",
    };
  }
  return {
    message: "Unable to complete authentication right now. Please try again.",
  };
}

function noticeBannerText(notice: string | null): { tone: "info" | "warn"; text: string } | null {
  switch (notice) {
    case "cross_device":
      return {
        tone: "info",
        text: "You opened a verification link from another device or browser. If your email was verified, please sign in below to continue to your destination.",
      };
    case "link_expired":
      return {
        tone: "warn",
        text: "This verification or reset link has expired or has already been used. Sign in below, or request a new verification email.",
      };
    case "invalid_token":
    case "verification_failed":
      return {
        tone: "warn",
        text: "We could not validate that email link. Please sign in below or request a fresh verification email.",
      };
    default:
      return null;
  }
}

function AuthPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, supabaseConfigured } = useAuth();
  const { notify } = useToast();

  const safeNext = sanitizeNextPath(searchParams.get("next"), "/dashboard");
  const initialModeParam = searchParams.get("mode");
  const noticeParam = searchParams.get("notice");

  const [mode, setMode] = useState<AuthMode>(
    initialModeParam === "signup"
      ? "signup"
      : initialModeParam === "forgot"
      ? "forgot"
      : "login"
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showUnverifiedResend, setShowUnverifiedResend] = useState(false);
  const [showSwitchToLogin, setShowSwitchToLogin] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const noticeBanner = noticeBannerText(noticeParam);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace(safeNext);
    }
  }, [authLoading, user, router, safeNext]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const validateEmailFormat = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleResendVerification = async () => {
    if (resendCooldown > 0 || resending) return;
    const trimmedEmail = email.trim();
    if (!validateEmailFormat(trimmedEmail)) {
      setErrorMsg("Enter your email address first so we know where to resend the verification link.");
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorMsg("Authentication service is not configured.");
      return;
    }

    setResending(true);
    setErrorMsg(null);
    try {
      const emailRedirectTo = buildAuthRedirectUrl("/auth/callback", safeNext);
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: trimmedEmail,
        options: { emailRedirectTo },
      });
      if (error) throw error;

      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMsg("A new verification email has been sent. Please check your inbox and spam folder.");
      notify("Verification email sent", "Check your inbox to activate your account.", "success");
    } catch (err) {
      const mapped = mapAuthError(err);
      setErrorMsg(mapped.message);
      notify("Could not resend email", mapped.message, "error");
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setShowUnverifiedResend(false);
    setShowSwitchToLogin(false);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase authentication is not configured yet. You can explore modules in local preview mode."
      );
      return;
    }

    const trimmedEmail = email.trim();
    if (!validateEmailFormat(trimmedEmail)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    if (mode === "forgot") {
      setSubmitting(true);
      try {
        const resetTarget = `/auth/reset-password?next=${encodeURIComponent(safeNext)}`;
        const redirectTo = buildAuthRedirectUrl("/auth/callback", resetTarget);
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, { redirectTo });
        if (error) throw error;

        setInfoMsg(
          "If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder."
        );
        notify("Reset instructions sent", "Check your email for the password reset link.", "success");
      } catch (err) {
        const mapped = mapAuthError(err);
        setErrorMsg(mapped.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }

    if (mode === "signup" && password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
        notify("Welcome back!", "Signed in to AgriSense AI.", "success");
        router.replace(safeNext);
      } else {
        const emailRedirectTo = buildAuthRedirectUrl("/auth/callback", safeNext);
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo,
            data: { full_name: fullName.trim() },
          },
        });
        if (error) throw error;

        if (data.session) {
          notify("Account created", "Signed in to AgriSense AI.", "success");
          router.replace(safeNext);
        } else {
          // Neutral verification-pending state (works for both new and already-registered emails)
          setMode("verify_pending");
          setResendCooldown(RESEND_COOLDOWN_SECONDS);
          notify(
            "Verify your email",
            "Verification link sent. Open it to activate your AgriSense AI account.",
            "info"
          );
        }
      }
    } catch (err) {
      const mapped = mapAuthError(err);
      setErrorMsg(mapped.message);
      setShowUnverifiedResend(Boolean(mapped.isUnverified));
      setShowSwitchToLogin(Boolean(mapped.isAlreadyRegistered));
      notify("Authentication notice", mapped.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-12 sm:px-6">
      <Link
        href="/"
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] hover:underline dark:text-[#22C55E]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Home
      </Link>

      <div className="rounded-2xl border border-emerald-200 bg-white p-7 shadow-lg dark:border-emerald-900/60 dark:bg-[#0E2216]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#166534] text-white">
            <Sprout className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {mode === "signup"
                ? "Create Farmer Account"
                : mode === "verify_pending"
                ? "Verify your email"
                : mode === "forgot"
                ? "Reset your password"
                : "Sign in to AgriSense AI"}
            </h1>
            <p className="text-xs text-slate-600 dark:text-emerald-200/75">
              Secured with Supabase Authentication & Row-Level Security
            </p>
          </div>
        </div>

        {(mode === "login" || mode === "signup") && (
          <div className="mt-6 grid grid-cols-2 rounded-xl bg-[#F0FDF4] p-1 dark:bg-[#07130C]">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === "login"
                  ? "bg-[#166534] text-white shadow-xs"
                  : "text-slate-600 dark:text-emerald-200/80"
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === "signup"
                  ? "bg-[#166534] text-white shadow-xs"
                  : "text-slate-600 dark:text-emerald-200/80"
              }`}
            >
              Sign Up
            </button>
          </div>
        )}

        {!supabaseConfigured && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200">
            Supabase environment variables are not configured yet. You can still explore{" "}
            <Link href="/dashboard" className="font-bold underline">
              the Dashboard in local preview mode
            </Link>
            .
          </div>
        )}

        {noticeBanner && (
          <div
            className={`mt-4 rounded-xl border p-3 text-xs ${
              noticeBanner.tone === "warn"
                ? "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200"
                : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
            }`}
          >
            {noticeBanner.text}
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
            <p>{errorMsg}</p>
            {showUnverifiedResend && (
              <button
                type="button"
                disabled={resending || resendCooldown > 0}
                onClick={handleResendVerification}
                className="inline-flex items-center gap-1.5 font-semibold underline disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${resending ? "animate-spin" : ""}`} />
                {resendCooldown > 0
                  ? `Resend verification email (${resendCooldown}s)`
                  : "Resend verification email"}
              </button>
            )}
            {showSwitchToLogin && (
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMsg(null);
                  setShowSwitchToLogin(false);
                }}
                className="inline-flex items-center gap-1.5 font-semibold underline"
              >
                Switch to Login
              </button>
            )}
          </div>
        )}

        {infoMsg && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
            {infoMsg}
          </div>
        )}

        {mode === "verify_pending" ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-[#F0FDF4] p-4 text-xs leading-relaxed text-slate-700 dark:border-emerald-900/60 dark:bg-[#07130C] dark:text-emerald-100">
              <div className="flex items-center gap-2 font-bold text-[#166534] dark:text-[#22C55E]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Verify your email</span>
              </div>
              <p className="mt-2">
                We sent a verification link to <strong>{email}</strong>. Open the link to activate
                your AgriSense AI account.
              </p>
              <p className="mt-2">
                If you opened the link on another device, return here and sign in after
                verification.
              </p>
              <p className="mt-2 text-slate-500 dark:text-emerald-200/70">
                Didn&apos;t receive it? Check your spam or promotions folder before resending.
              </p>
            </div>

            <button
              type="button"
              disabled={resending || resendCooldown > 0}
              onClick={handleResendVerification}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-white py-2.5 text-xs font-semibold text-[#166534] transition hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-800 dark:bg-[#07130C] dark:text-[#22C55E]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
              {resendCooldown > 0
                ? `Resend verification email (${resendCooldown}s)`
                : "Resend verification email"}
            </button>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="rounded-xl bg-[#166534] py-2.5 font-semibold text-white hover:bg-[#14532D]"
              >
                Back to Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="rounded-xl border border-emerald-200 py-2.5 font-semibold text-slate-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-100"
              >
                Change Email
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === "signup" && (
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-emerald-100"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="auth-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Ramesh Gowda"
                    className="w-full rounded-xl border border-emerald-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#166534] focus:outline-none dark:border-emerald-800 dark:bg-[#07130C]"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-emerald-100"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="farmer@example.com"
                  className="w-full rounded-xl border border-emerald-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#166534] focus:outline-none dark:border-emerald-800 dark:bg-[#07130C]"
                />
              </div>
            </div>

            {mode !== "forgot" && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-slate-700 dark:text-emerald-100"
                  >
                    Password
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className="text-xs font-semibold text-[#166534] hover:underline dark:text-[#22C55E]"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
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
            )}

            {mode === "signup" && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-emerald-100"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full rounded-xl border border-emerald-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#166534] focus:outline-none dark:border-emerald-800 dark:bg-[#07130C]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] py-2.5 text-sm font-semibold text-white transition hover:bg-[#14532D] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "login"
                ? "Sign In"
                : mode === "signup"
                ? "Create Account"
                : "Send Reset Link"}
            </button>

            {mode === "forgot" && (
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="w-full text-center text-xs font-semibold text-[#166534] hover:underline dark:text-[#22C55E]"
              >
                Back to Sign In
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <div className="min-h-screen bg-[#F0FDF4] dark:bg-[#07130C]">
      <Navbar />
      <Suspense fallback={null}>
        <AuthPageInner />
      </Suspense>
    </div>
  );
}
