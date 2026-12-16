import type { Express, Request, RequestHandler } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { parse as parseCookieHeader } from "cookie";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "../auth/adminSession";

/** Requests allowed per client IP per 15 minutes across /api. Configurable; never below 200 or above 20,000. */
export function globalApiRateLimit(configured: string | undefined): number {
  const value = Number(configured);
  if (!configured || !Number.isFinite(value)) return 1500;
  return Math.min(20_000, Math.max(200, Math.floor(value)));
}

/** Requests allowed per signed-in staff member per 15 minutes across /api. */
export function staffApiRateLimit(configured: string | undefined): number {
  const value = Number(configured);
  if (!configured || !Number.isFinite(value)) return 3000;
  return Math.min(20_000, Math.max(500, Math.floor(value)));
}

/** Validated number of reverse proxies in front of the app (Manus edge, CDN). */
export function trustedProxyHops(configured: string | undefined): number {
  const hops = Number(configured ?? 0);
  if (!Number.isInteger(hops) || hops < 0 || hops > 5) throw Error("TRUST_PROXY_HOPS must be an integer from 0 to 5");
  return hops;
}

export type RateLimitOptions = {
  /** Global per-client ceiling (15 minutes). */
  globalMax: number;
  /** Separate per-staff ceiling, or null to share the client-IP bucket (legacy behaviour). */
  staffMax: number | null;
};

export function rateLimitOptionsFromEnv(env: NodeJS.ProcessEnv): RateLimitOptions {
  return {
    globalMax: globalApiRateLimit(env.API_RATE_LIMIT_PER_15_MIN),
    staffMax: staffApiRateLimit(env.STAFF_API_RATE_LIMIT_PER_15_MIN),
  };
}

const clientKey = (req: Request) => `ip:${ipKeyGenerator(req.ip ?? "unknown")}`;

/**
 * A signed-in staff member gets their own bucket keyed by user id, so the
 * owner working in the admin never consumes the allowance of customers who
 * share the same office or mobile-carrier address, and customers browsing
 * never lock the owner out. Only a cryptographically valid admin session
 * cookie qualifies; a forged or expired cookie falls back to the IP bucket.
 */
async function staffUserId(req: Request): Promise<number | null> {
  const token = parseCookieHeader(req.headers.cookie ?? "")[ADMIN_COOKIE_NAME];
  if (!token) return null;
  const session = await verifyAdminSession(token).catch(() => null);
  return session ? session.userId : null;
}

// Mounted at /api, so req.path is relative ("/stripe/webhook"). The previous
// check compared it with "/api/stripe/webhook" and never matched: provider
// webhooks were counted against the global limit (and, with TRUST_PROXY_HOPS=0,
// against the single bucket shared by every customer).
const SKIP_GLOBAL = (req: Request) => {
  const path = `${req.baseUrl}${req.path}`;
  return path.startsWith("/api/oauth") || path === "/api/stripe/webhook" || path === "/api/email/webhook";
};

/**
 * Installs every /api rate limiter. Limits are keyed by req.ip, which Express
 * derives from X-Forwarded-For only for the configured number of trusted proxy
 * hops (app "trust proxy"), counting from the right. Entries a client adds to
 * the left of the header are never used as its identity.
 */
export function installApiRateLimits(app: Express, options: RateLimitOptions): void {
  const resolve = async (req: Request) => {
    const cached = (req as Request & { __rlKey?: { key: string; max: number } }).__rlKey;
    if (cached) return cached;
    const staffId = options.staffMax ? await staffUserId(req) : null;
    const value = staffId ? { key: `staff:${staffId}`, max: options.staffMax! } : { key: clientKey(req), max: options.globalMax };
    (req as Request & { __rlKey?: { key: string; max: number } }).__rlKey = value;
    return value;
  };
  // Global ceiling. The earlier fixed cap of 200 per 15 minutes was reached by
  // about 25 storefront page loads from one address (or one admin session).
  const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: async req => (await resolve(req)).max,
    keyGenerator: async req => (await resolve(req)).key,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again shortly." },
    // Don't rate-limit OAuth or the provider webhooks (they retry from their own IPs).
    skip: SKIP_GLOBAL,
  });
  app.use("/api", globalLimiter);

  const procedureLimiter = (names: string[], limiter: RequestHandler) => {
    app.use("/api/trpc", (req, res, next) => {
      const procedures = req.path.slice(1).split(",");
      const matching = procedures.filter(p => names.some(name => p === name || p.startsWith(name + ".")));
      if (matching.length === 0) return next();
      if (procedures.length > 1) return res.status(400).json({ error: "Sensitive operations must be submitted individually." });
      return limiter(req, res, next);
    });
  };
  // Sensitive limiters stay keyed by client address only (never by staff
  // session) so a stolen or forged session gains no extra attempts.
  const strict = (windowMs: number, max: number, error: string) =>
    rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, keyGenerator: clientKey, message: { error } });

  // Chat - 20 per 10 minutes per client.
  procedureLimiter(["chat"], strict(10 * 60 * 1000, 20, "Too many messages. Please wait a moment before trying again."));

  // Sign-in and account recovery - brute-force / credential-stuffing defence.
  const authLimiter = strict(15 * 60 * 1000, 30, "Too many attempts. Please wait a few minutes and try again.");
  procedureLimiter(["marketing.requestLink", "marketing.unsubscribe", "customerAuth.signup", "customerAuth.login", "customerAuth.requestPasswordReset", "customerAuth.resetPassword", "customerAuth.changePassword", "customerAuth.verifyEmail", "customerAuth.resendVerification"], authLimiter);
  procedureLimiter(["adminAuth.login", "adminAuth.mfaBeginEnroll", "adminAuth.mfaConfirm", "adminAuth.mfaDisable"], authLimiter);
  procedureLimiter(["adminAuth.requestPasswordReset", "adminAuth.resetPassword"], strict(15 * 60 * 1000, 5, "Too many recovery attempts. Please wait a few minutes and try again."));

  // Discount code validation - prevents enumeration. 10 per minute per client.
  procedureLimiter(["discounts.validateCode"], strict(60 * 1000, 10, "Too many discount code attempts. Please wait a minute and try again."));

  // Public submissions - 5 per 10 minutes per client.
  const contactLimiter = strict(10 * 60 * 1000, 5, "Too many submissions. Please wait a few minutes and try again.");
  procedureLimiter(["messages.save"], contactLimiter);
  procedureLimiter(["subscribers.add", "subscribers.sendQuizProtocol", "referral.requestLink"], contactLimiter);
  procedureLimiter(["waitlist.add"], contactLimiter);
  procedureLimiter(["reviews.submit"], contactLimiter);
  // Anonymous review photos: at most 4 per review, so a small per-client allowance is enough.
  procedureLimiter(["photoReviews.upload"], strict(10 * 60 * 1000, 12, "Too many photo uploads. Please wait a few minutes and try again."));

  // Admin AI - prevents LLM cost abuse. 30 per 10 minutes.
  const adminAiLimiter = strict(10 * 60 * 1000, 30, "Too many AI requests. Please wait a moment before trying again.");
  procedureLimiter(["analytics.ask", "copilot.ask", "copilot.fillField", "copilot.generateBrief", "copilot.explainJourney", "contextualSidekick.request"], adminAiLimiter);
  procedureLimiter(["aiProposals.generate"], adminAiLimiter);
  procedureLimiter(["aiProposals.suggest"], adminAiLimiter);

  // Public analytics events - 120 per 5 minutes per client.
  procedureLimiter(["analytics.track", "analytics.recordJourney", "analytics.confirmJourneyPurchase"], strict(5 * 60 * 1000, 120, "Too many tracking requests."));
}
