/**
 * Product reviews: public submission (moderated) + display, admin moderation.
 * New reviews land as `pending` and only appear publicly once approved.
 * Approving a review automatically marks it as `verified` (Verified Purchase).
 */
import { z } from "zod";
import { and, desc, eq, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { publicProcedure, adminProcedure, customerProcedure, router } from "../_core/trpc";
import { getDb, getOrdersByCustomer } from "../db";
import { reviews } from "../../drizzle/schema";
import { notifyOwner } from "../_core/notification";

export const reviewsRouter = router({
  // Approved reviews for a product (public).
  listForProduct: publicProcedure
    .input(z.object({ productSlug: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(reviews)
        .where(and(eq(reviews.productSlug, input.productSlug), eq(reviews.status, "approved")))
        .orderBy(desc(reviews.approvedAt), desc(reviews.createdAt))
        .limit(50);
    }),

  // Aggregate rating for a product (public).
  summary: publicProcedure
    .input(z.object({ productSlug: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return { count: 0, average: 0 };
      const [row] = await db
        .select({ count: sql<number>`COUNT(*)`, avg: sql<number>`AVG(${reviews.rating})` })
        .from(reviews)
        .where(and(eq(reviews.productSlug, input.productSlug), eq(reviews.status, "approved")));
      return { count: Number(row?.count ?? 0), average: row?.avg ? Math.round(Number(row.avg) * 10) / 10 : 0 };
    }),

  // Featured approved reviews across products (public - homepage).
  featured: publicProcedure
    .input(z.object({ limit: z.number().int().min(1).max(12).default(6) }).optional())
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(reviews)
        .where(eq(reviews.status, "approved"))
        .orderBy(desc(reviews.approvedAt), desc(reviews.createdAt))
        .limit(input?.limit ?? 6);
    }),

  // Submit a review (requires signed-in + verified email). Lands as pending for moderation.
  submit: customerProcedure
    .input(
      z.object({
        productSlug: z.string().min(1).max(128),
        productName: z.string().max(256).trim().optional(),
        customerName: z.string().min(1).max(128).trim(),
        location: z.string().max(128).trim().optional(),
        rating: z.number().int().min(1).max(5),
        title: z.string().max(200).trim().optional(),
        body: z.string().min(4).max(4000).trim(),
        skinType: z.string().max(64).trim().optional(),
        weeksUsed: z.number().int().min(0).max(520).optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      // Require a verified email to prevent throwaway-account review spam.
      if (!ctx.customer.emailVerified) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Please verify your email address before submitting a review.",
        });
      }
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      await db.insert(reviews).values({
        productSlug: input.productSlug,
        productName: input.productName,
        customerName: input.customerName,
        location: input.location,
        rating: input.rating,
        title: input.title,
        body: input.body,
        skinType: input.skinType,
        weeksUsed: input.weeksUsed,
        status: "pending",
        verified: false,
      });
      notifyOwner({
        title: `New review pending - ${input.productSlug}`,
        content: `${input.rating}★ · ${input.customerName}${input.location ? ` (${input.location})` : ""}${input.skinType ? ` · ${input.skinType} skin` : ""}${input.weeksUsed ? ` · ${input.weeksUsed}w use` : ""}\n\n"${input.title ? input.title + ": " : ""}${input.body.slice(0, 300)}"`,
      }).catch(() => {});
      return { ok: true };
    }),

  // ── Admin moderation ────────────────────────────────────────────────────

  // List reviews by status (admin).
  adminList: adminProcedure
    .input(z.object({ status: z.enum(["pending", "approved", "rejected", "all"]).default("pending") }).optional())
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const status = input?.status ?? "pending";
      let q = db.select().from(reviews).$dynamic();
      if (status !== "all") q = q.where(eq(reviews.status, status));
      return q.orderBy(desc(reviews.createdAt)).limit(200);
    }),

  // Approve a review - automatically sets verified: true and records approvedAt.
  approve: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      await db
        .update(reviews)
        .set({ status: "approved", verified: true, approvedAt: new Date(), rejectionReason: null })
        .where(eq(reviews.id, input.id));
      return { ok: true };
    }),

  // Reject a review with an optional internal reason.
  reject: adminProcedure
    .input(z.object({ id: z.number(), reason: z.string().max(512).trim().optional() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      await db
        .update(reviews)
        .set({ status: "rejected", verified: false, approvedAt: null, rejectionReason: input.reason ?? null })
        .where(eq(reviews.id, input.id));
      return { ok: true };
    }),

  // Legacy moderate procedure kept for backwards compatibility with AdminContent.
  moderate: adminProcedure
    .input(z.object({ id: z.number(), status: z.enum(["approved", "rejected", "pending"]), verified: z.boolean().optional() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const updates: Record<string, unknown> = { status: input.status };
      if (input.status === "approved") {
        updates.verified = true;
        updates.approvedAt = new Date();
      } else if (input.status === "rejected") {
        updates.verified = false;
        updates.approvedAt = null;
      }
      if (input.verified !== undefined) updates.verified = input.verified;
      await db.update(reviews).set(updates).where(eq(reviews.id, input.id));
      return { ok: true };
    }),

  // Set or clear a brand reply on an approved review.
  setBrandReply: adminProcedure
    .input(z.object({ id: z.number(), reply: z.string().max(2000).trim().nullable() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      await db
        .update(reviews)
        .set({
          brandReply: input.reply ?? null,
          brandReplyAt: input.reply ? new Date() : null,
        })
        .where(eq(reviews.id, input.id));
      return { ok: true };
    }),

  // Pin or unpin a review as featured (shown prominently on the product page).
  toggleFeatured: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const [existing] = await db.select({ featuredAt: reviews.featuredAt }).from(reviews).where(eq(reviews.id, input.id));
      await db
        .update(reviews)
        .set({ featuredAt: existing?.featuredAt ? null : new Date() })
        .where(eq(reviews.id, input.id));
      return { ok: true };
    }),

  remove: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await db.delete(reviews).where(eq(reviews.id, input.id));
    return { ok: true };
  }),

  /**
   * Look up orders by customer email so the admin can confirm a Verified Purchase
   * without the reviewer's email being stored on the review itself.
   * Returns the 5 most recent matching orders.
   */
  lookupOrdersByEmail: adminProcedure
    .input(z.object({ email: z.string().email() }))
    .query(async ({ input }) => {
      const rows = await getOrdersByCustomer(input.email);
      if (!rows || rows.length === 0) return [];
      return rows.slice(0, 5).map(o => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        total: o.total,
        createdAt: o.createdAt,
      }));
    }),

  // AUD-22: Aggregate stats for homepage social proof strip
  aggregate: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { count: 0, average: 0 };
    const rows = await db
      .select({
        count: sql<number>`COUNT(*)`,
        average: sql<number>`ROUND(AVG(${reviews.rating}), 1)`,
      })
      .from(reviews)
      .where(eq(reviews.status, "approved"));
    const row = rows[0];
    return {
      count: Number(row?.count ?? 0),
      average: Number(row?.average ?? 0),
    };
  }),
});
