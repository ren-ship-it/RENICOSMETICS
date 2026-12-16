import {registerResendWebhook} from "../email/webhook";
import { globalApiRateLimit } from "./rateLimits";
import "dotenv/config";
import type { RequestHandler } from "express";
import { sessionSecret } from "./env";
import express from "express";
import { createServer } from "http";
import net from "net";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { registerStripeWebhook } from "../stripeWebhook";
import { registerEventHandlers } from "../events";
import { registerHeartbeatRoutes } from "../heartbeat";
import { getPublicProducts as dbGetPublicProducts } from "../db";
import { assertStagingRuntimeSafety } from "../../shared/stagingSafety";

const RELEASE_FINGERPRINT = "rc-20261015-carrier-destination-safety";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  sessionSecret(); // Refuse to boot with a missing/weak JWT secret.
  assertStagingRuntimeSafety(); // Refuse a staging process that inherits production-like settings.
  const app = express();
  const server = createServer(app);

  // Trust the first proxy hop (required for rate-limiting behind Manus/nginx)
  const proxyHops=Number(process.env.TRUST_PROXY_HOPS??0);
  if(!Number.isInteger(proxyHops)||proxyHops<0||proxyHops>5)throw Error("TRUST_PROXY_HOPS must be an integer from 0 to 5");
  app.set("trust proxy", proxyHops);

  // Wire domain-event handlers (order.paid → notify + email + analytics, etc.).
  registerEventHandlers();

  // Register heartbeat/scheduler endpoints for automated jobs.
  registerHeartbeatRoutes(app);

  // Security headers via Helmet. CSP is now enforced (reportOnly: false).
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'", // Required for inline analytics init scripts in index.html
          "https://js.stripe.com",
          "https://www.googletagmanager.com",
          "https://www.google-analytics.com",
          "https://connect.facebook.net",
          "https://analytics.tiktok.com",
          "https://www.clarity.ms",
          "https://cdn.clarity.ms",
        ],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: [
          "'self'",
          "data:",
          "blob:",
          "https:",
          "https://www.facebook.com",
          "https://www.google-analytics.com",
        ],
        connectSrc: [
          "'self'",
          "https://api.stripe.com",
          "https://www.google-analytics.com",
          "https://analytics.google.com",
          "https://stats.g.doubleclick.net",
          "https://api.resend.com",
          "https://connect.facebook.net",
          "https://www.facebook.com",
          "https://analytics.tiktok.com",
          "https://www.clarity.ms",
        ],
        frameSrc: [
          "https://js.stripe.com",
          "https://hooks.stripe.com",
          "https://td.doubleclick.net",
        ],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: [],
      },
    },
    crossOriginEmbedderPolicy: false,
  }));

  // Reset URLs carry a credential in their query string. Prevent that value
  // from reaching analytics, third parties or subsequent navigation targets.
  app.use("/admin/reset-password", (_req, res, next) => {
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  // Permissions-Policy: restrict powerful browser features not used by this site.
  app.use((_req, res, next) => {
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=(self \"https://js.stripe.com\"), usb=(), interest-cohort=()"
    );
    next();
  });

  // Remove X-Powered-By header to avoid fingerprinting
  app.disable("x-powered-by");

  // Global API rate limiter per client IP. The earlier fixed cap of 200 per 15 minutes was reached by about
  // 25 storefront page loads, or by a single administrator in one working session, and mobile carriers place
  // many customers behind one shared address. Sensitive procedures keep their own strict limiters below.
  const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: globalApiRateLimit(process.env.API_RATE_LIMIT_PER_15_MIN),
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again shortly." },
    // Don't rate-limit OAuth or the Stripe webhook (Stripe retries from its own IPs).
    skip: (req) => req.path.startsWith("/api/oauth") || req.path === "/api/stripe/webhook" || req.path === "/api/email/webhook",
  });
  app.use("/api", globalLimiter);

  // Stripe webhook MUST be registered with a raw body parser BEFORE express.json
  // so the signature can be verified against the unparsed payload.
  registerStripeWebhook(app);
  registerResendWebhook(app);

  const procedureLimiter = (names:string[], limiter:RequestHandler) => {
    app.use("/api/trpc", (req,res,next)=>{
      const procedures=req.path.slice(1).split(",");
      const matching=procedures.filter(p=>names.some(name=>p===name||p.startsWith(name+".")));
      if(matching.length===0)return next();
      if(procedures.length>1)return res.status(400).json({error:"Sensitive operations must be submitted individually."});
      return limiter(req,res,next);
    });
  };
  // Stricter rate limiter for chat endpoint - 20 per 10 minutes per IP
  const chatLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many messages. Please wait a moment before trying again." },
  });
  procedureLimiter(["chat"], chatLimiter);

  // Strict limiter for auth endpoints - brute-force / credential-stuffing defence.
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many attempts. Please wait a few minutes and try again." },
  });
  procedureLimiter(["marketing.requestLink", "marketing.unsubscribe", "customerAuth.signup", "customerAuth.login", "customerAuth.requestPasswordReset", "customerAuth.resetPassword", "customerAuth.changePassword", "customerAuth.verifyEmail", "customerAuth.resendVerification"], authLimiter);
  procedureLimiter(["adminAuth.login", "adminAuth.mfaBeginEnroll", "adminAuth.mfaConfirm", "adminAuth.mfaDisable"], authLimiter);
  const adminRecoveryLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many recovery attempts. Please wait a few minutes and try again." },
  });
  procedureLimiter(["adminAuth.requestPasswordReset", "adminAuth.resetPassword"], adminRecoveryLimiter);

  // Strict rate limiter for discount code validation - prevents brute-force
  // enumeration of valid promo codes. 10 requests per minute per IP.
  const discountLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many discount code attempts. Please wait a minute and try again." },
  });
  procedureLimiter(["discounts.validateCode"], discountLimiter);

  // Rate limiter for public contact/subscriber/waitlist endpoints - prevents spam.
  // 5 submissions per 10 minutes per IP is generous for legitimate use.
  const contactLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many submissions. Please wait a few minutes and try again." },
  });
  procedureLimiter(["messages.save"], contactLimiter);
  procedureLimiter(["subscribers.add", "subscribers.sendQuizProtocol", "referral.requestLink"], contactLimiter);
  procedureLimiter(["waitlist.add"], contactLimiter);
  procedureLimiter(["reviews.submit"], contactLimiter);

  // Rate limiter for admin AI ask endpoint - prevents LLM cost abuse.
  // 30 requests per 10 minutes per IP is generous for legitimate admin use.
  const adminAiLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many AI requests. Please wait a moment before trying again." },
  });
  procedureLimiter(["analytics.ask", "copilot.ask", "copilot.fillField", "copilot.generateBrief", "copilot.explainJourney", "contextualSidekick.request"], adminAiLimiter);
  procedureLimiter(["aiProposals.generate"], adminAiLimiter);
  procedureLimiter(["aiProposals.suggest"], adminAiLimiter);

  // Rate limiter for public analytics track endpoint - prevents event spam.
  // 120 events per 5 minutes per IP covers normal browsing behaviour.
  const trackLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many tracking requests." },
  });
  procedureLimiter(["analytics.track", "analytics.recordJourney", "analytics.confirmJourneyPurchase"], trackLimiter);

  // Configure body parser with reasonable size limit
  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ limit: "5mb", extended: true }));

  // OAuth callback under /api/oauth/callback
  registerStorageProxy(app);
  registerOAuthRoutes(app);

  // Public, non-sensitive deployment check. This identifies the exact code release
  // reaching a customer origin without exposing configuration or private data.
  app.get("/api/health", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({ status: "ok", release: RELEASE_FINGERPRINT });
  });

  // Railway probes a simple absolute path during deployment. Keep this endpoint
  // separate from application APIs, unauthenticated and free of database work.
  app.get("/health", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).send("ok");
  });

  // Every tRPC response is private, including mixed public/private batches.
  app.use("/api/trpc", (_req, res, next) => {
    res.setHeader("Cache-Control", "private, no-store");
    next();
  });

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  // ── Sitemap index + sub-sitemaps ────────────────────────────────────────────
  // sitemap.xml is a sitemap index referencing four sub-sitemaps.
  // Each sub-sitemap regenerates on every request so new content is indexed
  // immediately without any manual intervention.

  const SITE_BASE = "https://renicosmetics.com";
  const XML_HEADER = '<?xml version="1.0" encoding="UTF-8"?>';
  const todayStr = () => new Date().toISOString().slice(0, 10);

  function urlEntry(loc: string, opts: { lastmod?: string; changefreq?: string; priority?: string } = {}) {
    const parts: string[] = [`<loc>${SITE_BASE}${loc}</loc>`];
    if (opts.lastmod) parts.push(`<lastmod>${opts.lastmod}</lastmod>`);
    if (opts.changefreq) parts.push(`<changefreq>${opts.changefreq}</changefreq>`);
    if (opts.priority) parts.push(`<priority>${opts.priority}</priority>`);
    return `  <url>\n    ${parts.join("\n    ")}\n  </url>`;
  }

  // Sitemap index — references all sub-sitemaps
  app.get("/sitemap.xml", (_req, res) => {
    const now = todayStr();
    const sitemaps = [
      "/sitemap-static.xml",
      "/sitemap-products.xml",
      "/sitemap-journal.xml",
      "/sitemap-policies.xml",
    ].map(loc => `  <sitemap>\n    <loc>${SITE_BASE}${loc}</loc>\n    <lastmod>${now}</lastmod>\n  </sitemap>`).join("\n");
    res.header("Content-Type", "application/xml");
    res.header("Cache-Control", "public, max-age=3600");
    res.send(`${XML_HEADER}\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemaps}\n</sitemapindex>`);
  });

  // Static pages sub-sitemap
  app.get("/sitemap-static.xml", (_req, res) => {
    const now = todayStr();
    const pages: Array<{ path: string; changefreq: string; priority: string }> = [
      { path: "/",                   changefreq: "daily",   priority: "1.0" },
      { path: "/shop",               changefreq: "daily",   priority: "0.9" },
      { path: "/bundle",             changefreq: "weekly",  priority: "0.9" },
      { path: "/quiz",               changefreq: "monthly", priority: "0.9" },
      { path: "/science",            changefreq: "monthly", priority: "0.8" },
      { path: "/system",             changefreq: "monthly", priority: "0.8" },
      { path: "/layering-guide",     changefreq: "monthly", priority: "0.7" },
      { path: "/ingredients",        changefreq: "monthly", priority: "0.7" },
      { path: "/about",              changefreq: "monthly", priority: "0.7" },
      { path: "/advisory-board",     changefreq: "monthly", priority: "0.6" },
      { path: "/journal",            changefreq: "weekly",  priority: "0.8" },
      { path: "/faq",                changefreq: "monthly", priority: "0.6" },
      { path: "/shipping",           changefreq: "monthly", priority: "0.5" },
      { path: "/contact",            changefreq: "monthly", priority: "0.5" },
      { path: "/stockists",          changefreq: "monthly", priority: "0.5" },
      { path: "/help",               changefreq: "monthly", priority: "0.5" },
      { path: "/track-order",        changefreq: "monthly", priority: "0.4" },
      { path: "/returns",            changefreq: "monthly", priority: "0.4" },
      { path: "/loyalty",            changefreq: "monthly", priority: "0.5" },
      { path: "/gift-cards",         changefreq: "monthly", priority: "0.5" },
      { path: "/wholesale",          changefreq: "monthly", priority: "0.5" },
      { path: "/nure",               changefreq: "monthly", priority: "0.4" },
      { path: "/referral",           changefreq: "monthly", priority: "0.4" },
    ];
    const urls = pages.map(p => urlEntry(p.path, { lastmod: now, changefreq: p.changefreq, priority: p.priority })).join("\n");
    res.header("Content-Type", "application/xml");
    res.header("Cache-Control", "public, max-age=3600");
    res.send(`${XML_HEADER}\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  });

  // Products sub-sitemap — regenerates from live DB on every request
  app.get("/sitemap-products.xml", async (_req, res) => {
    const now = todayStr();
    let products: Array<{ slug: string; updatedAt?: Date | null }> = [];
    try {
      products = await dbGetPublicProducts();
    } catch { /* empty fallback */ }
    const urls = products.map(p =>
      urlEntry(`/products/${p.slug}`, {
        lastmod: p.updatedAt ? p.updatedAt.toISOString().slice(0, 10) : now,
        changefreq: "weekly",
        priority: "0.85",
      })
    ).join("\n");
    res.header("Content-Type", "application/xml");
    res.header("Cache-Control", "public, max-age=1800");
    res.send(`${XML_HEADER}\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  });

  // Journal sub-sitemap — regenerates from live DB on every request
  app.get("/sitemap-journal.xml", async (_req, res) => {
    const now = todayStr();
    let slugs: string[] = [];
    try {
      const { getPublishedJournalSlugs } = await import("../db");
      slugs = await getPublishedJournalSlugs();
    } catch { /* empty fallback */ }
    const urls = slugs.map(s =>
      urlEntry(`/journal/${s}`, { lastmod: now, changefreq: "monthly", priority: "0.6" })
    ).join("\n");
    res.header("Content-Type", "application/xml");
    res.header("Cache-Control", "public, max-age=3600");
    res.send(`${XML_HEADER}\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  });

  // Policies sub-sitemap — legal pages
  app.get("/sitemap-policies.xml", (_req, res) => {
    const now = todayStr();
    const policies = ["/privacy", "/terms", "/terms-of-use", "/returns", "/shipping"];
    const urls = policies.map(p =>
      urlEntry(p, { lastmod: now, changefreq: "yearly", priority: "0.3" })
    ).join("\n");
    res.header("Content-Type", "application/xml");
    res.header("Cache-Control", "public, max-age=86400");
    res.send(`${XML_HEADER}\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  });

  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = process.env.NODE_ENV === "production" ? preferredPort : await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${port}/`);
  });
}

startServer().catch(error => {
  console.error(error);
  // A failed security/configuration check must also fail a process supervisor.
  process.exitCode = 1;
});

