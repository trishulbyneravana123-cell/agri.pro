import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest } from "next/server";
import { extractSafeNextFromUrl, sanitizeNextPath } from "@/lib/redirect";
import { getSiteUrl } from "@/lib/siteUrl";
import { createRouteSupabaseClient } from "@/utils/supabase/route";

export async function GET(request: NextRequest) {
  const siteUrl = getSiteUrl(request.url);
  const { searchParams } = new URL(request.url);

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const errorCode = searchParams.get("error_code");
  const errorParam = searchParams.get("error");
  const safeNext = extractSafeNextFromUrl(searchParams, siteUrl, "/dashboard");

  // Handle upstream error parameters returned directly by Supabase Auth
  if (errorParam || errorCode) {
    console.error("[auth/callback] upstream auth error:", { errorParam, errorCode });
    const notice =
      errorCode === "otp_expired" || (errorParam || "").includes("expired")
        ? "link_expired"
        : "invalid_token";
    const errUrl = new URL("/auth", siteUrl);
    errUrl.searchParams.set("notice", notice);
    errUrl.searchParams.set("next", safeNext);
    return Response.redirect(errUrl.toString());
  }

  try {
    const { supabase, redirectWithCookies } = createRouteSupabaseClient(request);

    // Support token_hash on /auth/callback too for cross-device compatibility
    if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (error) {
        console.error("[auth/callback] verifyOtp failed:", {
          type,
          code: error.code || "unknown",
        });
        const msg = (error.message || "").toLowerCase();
        const notice = msg.includes("expired") ? "link_expired" : "invalid_token";
        const errUrl = new URL("/auth", siteUrl);
        errUrl.searchParams.set("notice", notice);
        errUrl.searchParams.set("next", safeNext);
        return redirectWithCookies(errUrl.toString());
      }

      if (type === "recovery") {
        const resetUrl = new URL("/auth/reset-password", siteUrl);
        resetUrl.searchParams.set("next", safeNext);
        return redirectWithCookies(resetUrl.toString());
      }

      const destUrl = new URL(sanitizeNextPath(safeNext, "/dashboard"), siteUrl);
      return redirectWithCookies(destUrl.toString());
    }

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        const msg = (error.message || "").toLowerCase();
        const errCode = (error.code || "").toLowerCase();
        console.error("[auth/callback] exchangeCodeForSession failed:", {
          code: errCode || "unknown",
          status: error.status || 400,
        });

        let notice = "invalid_token";
        if (
          msg.includes("code verifier") ||
          msg.includes("both auth code and code verifier") ||
          errCode.includes("pkce")
        ) {
          // Cross-device PKCE link opened on a different browser/phone
          notice = "cross_device";
        } else if (msg.includes("expired")) {
          notice = "link_expired";
        }

        const errUrl = new URL("/auth", siteUrl);
        errUrl.searchParams.set("notice", notice);
        errUrl.searchParams.set("next", safeNext);
        return redirectWithCookies(errUrl.toString());
      }

      const destUrl = new URL(sanitizeNextPath(safeNext, "/dashboard"), siteUrl);
      return redirectWithCookies(destUrl.toString());
    }

    const errUrl = new URL("/auth", siteUrl);
    errUrl.searchParams.set("notice", "invalid_token");
    errUrl.searchParams.set("next", safeNext);
    return redirectWithCookies(errUrl.toString());
  } catch (err) {
    console.error("[auth/callback] unexpected error:", err instanceof Error ? err.message : "error");
    const errUrl = new URL("/auth", siteUrl);
    errUrl.searchParams.set("notice", "verification_failed");
    errUrl.searchParams.set("next", safeNext);
    return Response.redirect(errUrl.toString());
  }
}
