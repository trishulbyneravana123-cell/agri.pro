import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest } from "next/server";
import { extractSafeNextFromUrl, sanitizeNextPath } from "@/lib/redirect";
import { getSiteUrl } from "@/lib/siteUrl";
import { createRouteSupabaseClient } from "@/utils/supabase/route";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

export async function GET(request: NextRequest) {
  const siteUrl = getSiteUrl(request.url);
  const { searchParams } = new URL(request.url);

  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type") as EmailOtpType | null;
  const safeNext = extractSafeNextFromUrl(searchParams, siteUrl, "/dashboard");

  if (!tokenHash || !rawType || !ALLOWED_OTP_TYPES.has(rawType)) {
    const errUrl = new URL("/auth", siteUrl);
    errUrl.searchParams.set("notice", "invalid_token");
    errUrl.searchParams.set("next", safeNext);
    return Response.redirect(errUrl.toString());
  }

  try {
    const { supabase, redirectWithCookies } = createRouteSupabaseClient(request);
    const { error } = await supabase.auth.verifyOtp({
      type: rawType,
      token_hash: tokenHash,
    });

    if (error) {
      const msg = (error.message || "").toLowerCase();
      console.error("[auth/confirm] verifyOtp failed:", {
        type: rawType,
        code: error.code || "unknown",
        status: error.status || 400,
      });

      const notice =
        msg.includes("expired") || msg.includes("already") || error.code === "otp_expired"
          ? "link_expired"
          : "invalid_token";
      const errUrl = new URL("/auth", siteUrl);
      errUrl.searchParams.set("notice", notice);
      errUrl.searchParams.set("next", safeNext);
      return redirectWithCookies(errUrl.toString());
    }

    if (rawType === "recovery") {
      const resetUrl = new URL("/auth/reset-password", siteUrl);
      resetUrl.searchParams.set("next", safeNext);
      return redirectWithCookies(resetUrl.toString());
    }

    const destUrl = new URL(sanitizeNextPath(safeNext, "/dashboard"), siteUrl);
    return redirectWithCookies(destUrl.toString());
  } catch (err) {
    console.error("[auth/confirm] unexpected error:", err instanceof Error ? err.message : "error");
    const errUrl = new URL("/auth", siteUrl);
    errUrl.searchParams.set("notice", "verification_failed");
    errUrl.searchParams.set("next", safeNext);
    return Response.redirect(errUrl.toString());
  }
}
