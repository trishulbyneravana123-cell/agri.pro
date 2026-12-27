export const DEFAULT_AUTH_REDIRECT = "/dashboard";

const DUMMY_ORIGIN = "https://agrisenseai-red.vercel.app";

/**
 * Validates and normalizes an internal post-auth redirect target.
 * Prevents open redirects (external hosts, protocol-relative //, javascript:, data:)
 * and infinite loops back to /auth*.
 */
export function sanitizeNextPath(
  rawNext: string | null | undefined,
  fallback: string = DEFAULT_AUTH_REDIRECT
): string {
  const safeFallback =
    fallback.startsWith("/") && !fallback.startsWith("//") ? fallback : DEFAULT_AUTH_REDIRECT;

  if (!rawNext || typeof rawNext !== "string") {
    return safeFallback;
  }

  const candidate = rawNext.trim();
  if (!candidate) return safeFallback;

  // Reject control chars, backslashes, or non-leading-slash values
  if (/[\u0000-\u001F\u007F\\]/.test(candidate)) {
    return safeFallback;
  }
  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return safeFallback;
  }

  try {
    const parsed = new URL(candidate, DUMMY_ORIGIN);
    if (parsed.origin !== DUMMY_ORIGIN) {
      return safeFallback;
    }
    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (!normalized.startsWith("/") || normalized.startsWith("//")) {
      return safeFallback;
    }
    // Prevent redirect loops back into /auth (except /auth/reset-password during recovery)
    if (
      parsed.pathname === "/auth" ||
      (parsed.pathname.startsWith("/auth/") && parsed.pathname !== "/auth/reset-password")
    ) {
      return safeFallback;
    }
    return normalized;
  } catch {
    return safeFallback;
  }
}

/**
 * Extracts a safe internal destination from either `next` or a `redirect_to` URL query param.
 */
export function extractSafeNextFromUrl(
  searchParams: URLSearchParams,
  siteOrigin: string,
  fallback: string = DEFAULT_AUTH_REDIRECT
): string {
  const directNext = searchParams.get("next");
  if (directNext) {
    return sanitizeNextPath(directNext, fallback);
  }

  const redirectTo = searchParams.get("redirect_to");
  if (redirectTo) {
    const trimmed = redirectTo.trim();
    if (trimmed.startsWith("/")) {
      return sanitizeNextPath(trimmed, fallback);
    }
    try {
      const parsedRedirect = new URL(trimmed);
      const allowedOrigin = new URL(siteOrigin).origin;
      if (parsedRedirect.origin === allowedOrigin) {
        const innerNext = parsedRedirect.searchParams.get("next");
        if (innerNext) {
          return sanitizeNextPath(innerNext, fallback);
        }
        return sanitizeNextPath(
          `${parsedRedirect.pathname}${parsedRedirect.search}${parsedRedirect.hash}`,
          fallback
        );
      }
    } catch {
      return sanitizeNextPath(null, fallback);
    }
  }

  return sanitizeNextPath(null, fallback);
}
