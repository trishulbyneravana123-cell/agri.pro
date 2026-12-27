import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { sanitizeNextPath, extractSafeNextFromUrl } = require("../.tmp-test/redirect.js");
const { getSiteUrl, buildAuthRedirectUrl, CANONICAL_PRODUCTION_URL } = require("../.tmp-test/siteUrl.js");

test("sanitizeNextPath allows valid internal paths and preserves query/hash", () => {
  assert.equal(sanitizeNextPath("/crop-recommendation"), "/crop-recommendation");
  assert.equal(sanitizeNextPath("/dashboard?tab=recent"), "/dashboard?tab=recent");
  assert.equal(sanitizeNextPath("/soil-advisory#report"), "/soil-advisory#report");
  assert.equal(sanitizeNextPath("/auth/reset-password?next=%2Fcrop-recommendation"), "/auth/reset-password?next=%2Fcrop-recommendation");
});

test("sanitizeNextPath rejects external, protocol-relative, script, and loop URLs", () => {
  assert.equal(sanitizeNextPath("https://malicious.example/phish"), "/dashboard");
  assert.equal(sanitizeNextPath("http://localhost:3000/crop-recommendation"), "/dashboard");
  assert.equal(sanitizeNextPath("//malicious.example"), "/dashboard");
  assert.equal(sanitizeNextPath("///malicious.example"), "/dashboard");
  assert.equal(sanitizeNextPath("javascript:alert(1)"), "/dashboard");
  assert.equal(sanitizeNextPath("data:text/html,<script>alert(1)</script>"), "/dashboard");
  assert.equal(sanitizeNextPath("/\\evil.com"), "/dashboard");
  assert.equal(sanitizeNextPath("/auth"), "/dashboard");
  assert.equal(sanitizeNextPath("/auth/callback?code=123"), "/dashboard");
  assert.equal(sanitizeNextPath(""), "/dashboard");
  assert.equal(sanitizeNextPath(null), "/dashboard");
});

test("extractSafeNextFromUrl reads next or same-origin redirect_to safely", () => {
  const p1 = new URLSearchParams("next=%2Fcrop-recommendation");
  assert.equal(extractSafeNextFromUrl(p1, CANONICAL_PRODUCTION_URL), "/crop-recommendation");

  const p2 = new URLSearchParams(
    "redirect_to=https%3A%2F%2Fagrisenseai-red.vercel.app%2Fauth%2Fcallback%3Fnext%3D%252Fcrop-recommendation"
  );
  assert.equal(extractSafeNextFromUrl(p2, CANONICAL_PRODUCTION_URL), "/crop-recommendation");

  const p3 = new URLSearchParams("redirect_to=https%3A%2F%2Fevil.example%2Fsteal");
  assert.equal(extractSafeNextFromUrl(p3, CANONICAL_PRODUCTION_URL), "/dashboard");
});

test("getSiteUrl never falls back to localhost in production and validates env URL", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevSite = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    process.env.NODE_ENV = "production";
    delete process.env.NEXT_PUBLIC_SITE_URL;
    assert.equal(getSiteUrl("http://localhost:3000"), CANONICAL_PRODUCTION_URL);
    assert.equal(getSiteUrl("https://agrisenseai-preview-123.vercel.app"), CANONICAL_PRODUCTION_URL);

    process.env.NEXT_PUBLIC_SITE_URL = "https://agrisenseai-red.vercel.app/";
    assert.equal(getSiteUrl(), CANONICAL_PRODUCTION_URL);
    assert.equal(
      buildAuthRedirectUrl("/auth/callback", "/crop-recommendation"),
      "https://agrisenseai-red.vercel.app/auth/callback?next=%2Fcrop-recommendation"
    );

    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
    assert.throws(() => getSiteUrl(), /localhost\/loopback URLs are not allowed/);

    process.env.NEXT_PUBLIC_SITE_URL = "http://agrisenseai-red.vercel.app";
    assert.throws(() => getSiteUrl(), /HTTPS is required/);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevSite === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = prevSite;
  }
});
