import { and, eq, sql } from "drizzle-orm";
import { createHmac } from "node:crypto";
import { sessionSecret } from "../_core/env";
import { z } from "zod";
import { publicProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { analyticsEvents, checkoutAttempts } from "../../drizzle/schema";
import { latestConsent } from "./consentGate";
import { isModuleEnabled } from "./config";
import { deriveRequestContext } from "./pseudonymise";
import {
  JOURNEY_KINDS,
  JOURNEY_SLOTS,
  journeyPath,
} from "../../shared/analytics/journeys";
import { CHANNELS } from "../../shared/analytics/safeDimensions";
const id = z.string().regex(/^[a-zA-Z0-9_-]{8,64}$/);
export const journeyEventSchema = z.object({
  eventKey: id,
  pageKey: id,
  sessionId: id,
  kind: z.enum(JOURNEY_KINDS),
  slot: z.enum(JOURNEY_SLOTS).default("page"),
  path: z.string().max(160),
  productSlug: z
    .string()
    .regex(/^[a-z0-9-]{1,128}$/)
    .optional(),
  clientAt: z.number().int().positive(),
  elapsedMs: z.number().int().min(0).max(86400000),
  sequence: z.number().int().min(0).max(100000),
  visibleMs: z.number().int().min(0).max(86400000).optional(),
  scrollPercent: z.number().int().min(0).max(100).optional(),
  reversals: z.number().int().min(0).max(10000).optional(),
  sectionEntries: z.number().int().min(0).max(10000).optional(),
  resultCount: z.number().int().min(0).max(10000).optional(),
  shippingCents: z.number().int().min(0).max(100000).optional(),
  quantity: z.number().int().min(1).max(100).optional(),
  channel: z.enum(CHANNELS).optional(),
  campaign: z.enum(["c_core", "c_sun", "c_protocol"]).optional(),
  dropped: z.number().int().min(0).max(100000).optional(),
});
export const recordJourney = publicProcedure
  .input(
    z.object({
      visitorId: id,
      events: z.array(journeyEventSchema).min(1).max(30),
    })
  )
  .mutation(async ({ ctx, input }) => {
    const consent = await latestConsent(ctx.req, input.visitorId);
    if (!consent?.journeys || !(await isModuleEnabled("session_journeys")))
      return { accepted: false, stored: 0 };
    const req = deriveRequestContext(ctx.req);
    if (req.device.deviceType === "bot") return { accepted: false, stored: 0 };
    const now = Date.now();
    const events = input.events.filter(
      e =>
        journeyPath(e.path) &&
        e.clientAt >= now - 300000 &&
        e.clientAt <= now + 10000
    );
    const db = await getDb();
    if (!db) return { accepted: false, stored: 0 };
    if (events.length)
      await db.insert(analyticsEvents).values(
        events.map(e => ({
          visitorId: input.visitorId,
          sessionId: e.sessionId,
          classification: "pseudonymised" as const,
          module: "session_journeys",
          eventType: `journey_${e.kind}`,
          path: journeyPath(e.path),
          productSlug: e.productSlug,
          deviceType: req.device.deviceType,
          browser: req.device.browser,
          os: req.device.os,
          consentJourneys: true,
          consentAnalytics: consent.analytics,
          consentMarketing: false,
          consentPersonalisation: false,
          ipHash: null,
          metadata: {
            ...e,
            path: undefined,
            productSlug: undefined,
            sessionId: undefined,
            receivedAt: now,
            version: 1,
          },
        }))
      );
    return {
      accepted: events.length === input.events.length,
      stored: events.length,
    };
  });

export const confirmJourneyPurchase = publicProcedure
  .input(
    z.object({
      visitorId: id,
      sessionId: id,
      stripeSessionId: z
        .string()
        .regex(/^cs_[A-Za-z0-9_]+$/)
        .max(256),
    })
  )
  .mutation(async ({ ctx, input }) => {
    const consent = await latestConsent(ctx.req, input.visitorId);
    if (!consent?.journeys || !(await isModuleEnabled("session_journeys")))
      return { accepted: false };
    const db = await getDb();
    if (!db) return { accepted: false };
    const [attempt] = await db
      .select({ id: checkoutAttempts.id, status: checkoutAttempts.status })
      .from(checkoutAttempts)
      .where(eq(checkoutAttempts.sessionId, input.stripeSessionId))
      .limit(1);
    if (!attempt || attempt.status !== "paid") return { accepted: false };
    const receiptKey = createHmac("sha256", sessionSecret())
      .update(attempt.id)
      .digest("hex");
    const [prior] = await db
      .select({ id: analyticsEvents.id })
      .from(analyticsEvents)
      .where(
        and(
          eq(analyticsEvents.module, "session_journeys"),
          eq(analyticsEvents.visitorId, input.visitorId),
          sql`JSON_UNQUOTE(JSON_EXTRACT(${analyticsEvents.metadata}, '$.receiptKey'))=${receiptKey}`
        )
      )
      .limit(1);
    if (prior) return { accepted: true };
    const now = Date.now(),
      req = deriveRequestContext(ctx.req);
    // The select above is only a fast path: two concurrent returns (two tabs,
    // a retry) can both pass it. The UNIQUE dedupeKey makes the database the
    // arbiter, so one verified purchase is recorded exactly once.
    try {
    await db
      .insert(analyticsEvents)
      .values({
        dedupeKey: receiptKey,
        visitorId: input.visitorId,
        sessionId: input.sessionId,
        classification: "pseudonymised",
        module: "session_journeys",
        eventType: "journey_purchase",
        path: "/order-confirmation",
        consentJourneys: true,
        consentAnalytics: consent.analytics,
        deviceType: req.device.deviceType,
        browser: req.device.browser,
        metadata: {
          verified: true,
          receiptKey,
          eventKey: receiptKey,
          clientAt: now,
          receivedAt: now,
          kind: "purchase",
          version: 1,
        },
      });
    } catch (error) {
      const e = error as { code?: string; errno?: number; cause?: { code?: string; errno?: number } };
      const duplicate = [e?.code, e?.cause?.code].includes("ER_DUP_ENTRY") || [e?.errno, e?.cause?.errno].includes(1062);
      if (!duplicate) throw error;
    }
    return { accepted: true };
  });
