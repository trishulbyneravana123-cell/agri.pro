import { sanitizeNextPath } from "./redirect";

export const CANONICAL_PRODUCTION_URL = "https://agrisenseai-red.vercel.app";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);

function normalizeOrigin(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  return parsed.origin;
}

function isLocalHostname(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname.toLowerCase()) || hostname.endsWith(".local");
}

/**
 * Returns the canonical absolute application origin for auth redirects and email links.
 * - Never falls back to localhost in production.
 * - Never uses temporary preview Vercel deployment URLs for production email links.
 * - Allows localhost exclusively during local development.
 */
export function getSiteUrl(requestOrigin?: string): string {
  const isProd = process.env.NODE_ENV === "production";
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();

  if (configured) {
    const origin = normalizeOrigin(configured);
    const parsed = new URL(origin);
    if (isProd) {
      if (isLocalHostname(parsed.hostname)) {
        throw new Error(
          "Invalid NEXT_PUBLIC_SITE_URL in production: localhost/loopback URLs are not allowed."
        );
      }
      if (parsed.protocol !== "https:") {
        throw new Error("Invalid NEXT_PUBLIC_SITE_URL in production: HTTPS is required.");
      }
    }
    return origin;
  }

  // Server/Browser production safety: never use localhost or ephemeral preview domains for email redirects
  if (isProd) {
    if (requestOrigin) {
      try {
        const parsedReq = new URL(requestOrigin);
        if (!isLocalHostname(parsedReq.hostname) && parsedReq.protocol === "https:") {
          // If on a temporary *.vercel.app preview other than canonical, still prefer canonical for email links
          if (parsedReq.origin === CANONICAL_PRODUCTION_URL) {
            return CANONICAL_PRODUCTION_URL;
          }
        }
      } catch {
        // Fall through to canonical production URL
      }
    }
    return CANONICAL_PRODUCTION_URL;
  }

  // Local development only
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  if (requestOrigin) {
    return normalizeOrigin(requestOrigin);
  }
  return "http://localhost:3000";
}

/**
 * Builds an absolute URL for Supabase emailRedirectTo / resetPasswordForEmail redirectTo.
 */
export function buildAuthRedirectUrl(
  callbackPath: "/auth/callback" | "/auth/confirm" = "/auth/callback",
  nextPath?: string | null,
  requestOrigin?: string
): string {
  const siteUrl = getSiteUrl(requestOrigin);
  const url = new URL(callbackPath, siteUrl);
  const safeNext = sanitizeNextPath(nextPath, "/dashboard");
  url.searchParams.set("next", safeNext);
  return url.toString();
}
