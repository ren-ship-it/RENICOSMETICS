/**
 * Content router: admin-managed Journal posts, Stockists, FAQs, and Policy Pages.
 *
 * Public procedures read published/active content for the storefront; admin
 * procedures provide full CRUD. The DB is the source of truth; the storefront
 * falls back to static content if no DB record exists.
 */
import { z } from "zod";
import { and, asc, desc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { publicProcedure, adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { journalPosts, stockists, faqs, policyPages } from "../../drizzle/schema";
import { isReservedContentSlug } from "./workspaceRouter";

const journalInput = z.object({
  id: z.number().optional(),
  slug: z.string().min(1).max(160),
  title: z.string().min(1).max(256),
  category: z.string().max(64).optional(),
  excerpt: z.string().optional(),
  content: z.string().optional(),
  image: z.string().optional(),
  author: z.string().max(128).optional(),
  readTime: z.string().max(32).optional(),
  relatedProductSlugs: z.array(z.string()).optional(),
  status: z.enum(["draft", "published", "archived"]).default("published"),
});

const stockistInput = z.object({
  id: z.number().optional(),
  name: z.string().min(1).max(256),
  type: z.string().max(128).optional(),
  region: z.string().max(128).optional(),
  location: z.string().max(256).optional(),
  url: z.string().max(2048).optional(),
  online: z.boolean().default(false),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export const contentRouter = router({
  // ── Journal (public) ────────────────────────────────────────────────────
  journalList: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    return db
      .select()
      .from(journalPosts)
      .where(eq(journalPosts.status, "published"))
      .orderBy(desc(journalPosts.publishedAt), desc(journalPosts.createdAt));
  }),

  journalBySlug: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return undefined;
      const [post] = await db
        .select()
        .from(journalPosts)
        .where(and(eq(journalPosts.slug, input.slug), eq(journalPosts.status, "published")))
        .limit(1);
      return post;
    }),

  // ── Stockists (public) ──────────────────────────────────────────────────
  stockistsList: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    return db
      .select()
      .from(stockists)
      .where(eq(stockists.active, true))
      .orderBy(asc(stockists.sortOrder), asc(stockists.name));
  }),

  // ── Journal (admin CRUD) ────────────────────────────────────────────────
  journalAdminList: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    return db.select().from(journalPosts).orderBy(desc(journalPosts.updatedAt));
  }),

  journalSave: adminProcedure.input(journalInput).mutation(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const { id, ...data } = input;
    const values = {
      ...data,
      publishedAt: data.status === "published" ? new Date() : null,
    };
    if (id) {
      await db.update(journalPosts).set(values).where(eq(journalPosts.id, id));
    } else {
      await db.insert(journalPosts).values(values);
    }
    return { ok: true };
  }),

  journalDelete: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await db.delete(journalPosts).where(eq(journalPosts.id, input.id));
    return { ok: true };
  }),

  // ── Stockists (admin CRUD) ──────────────────────────────────────────────
  stockistAdminList: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    return db.select().from(stockists).orderBy(asc(stockists.sortOrder), asc(stockists.name));
  }),

  stockistSave: adminProcedure.input(stockistInput).mutation(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const { id, ...data } = input;
    if (id) {
      await db.update(stockists).set(data).where(eq(stockists.id, id));
    } else {
      await db.insert(stockists).values(data);
    }
    return { ok: true };
  }),

  stockistDelete: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await db.delete(stockists).where(eq(stockists.id, input.id));
    return { ok: true };
  }),

  // ── FAQs (public) ──────────────────────────────────────────────────────────
  faqList: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    return db
      .select()
      .from(faqs)
      .where(eq(faqs.active, true))
      .orderBy(asc(faqs.sortOrder), asc(faqs.id));
  }),

  // ── FAQs (admin CRUD) ──────────────────────────────────────────────────────
  faqAdminList: adminProcedure.query(async () => {
    const db = await getDb();
    // RENI-022: an outage must not render as "no FAQs" in the editor.
    if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "FAQ records are temporarily unavailable. This is not an empty list. Retry shortly." });
    return db.select().from(faqs).orderBy(asc(faqs.sortOrder), asc(faqs.id));
  }),

  faqSave: adminProcedure
    .input(z.object({
      id: z.number().optional(),
      question: z.string().min(1).max(512),
      answer: z.string().min(1).max(4096),
      category: z.string().max(128).optional(),
      sortOrder: z.number().int().default(0),
      active: z.boolean().default(true),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const { id, ...data } = input;
      if (id) {
        await db.update(faqs).set(data).where(eq(faqs.id, id));
      } else {
        await db.insert(faqs).values(data);
      }
      return { ok: true };
    }),

  faqDelete: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      await db.delete(faqs).where(eq(faqs.id, input.id));
      return { ok: true };
    }),

  // ── Policy Pages (public) ─────────────────────────────────────────────────
  /** Returns the full policy page record by slug, or null if not yet in DB.
   *  Public pages fall back to their hardcoded content when null is returned. */
  policyBySlug: publicProcedure
    .input(z.object({ slug: z.string().min(1).max(64) }))
    .query(async ({ input }) => {
      // Workspace documents and immutable revision snapshots are never public
      // policy pages, even if a caller guesses their storage key.
      if (isReservedContentSlug(input.slug)) return null;
      const db = await getDb();
      if (!db) return null;
      const [row] = await db
        .select()
        .from(policyPages)
        .where(eq(policyPages.slug, input.slug))
        .limit(1);
      return row ?? null;
    }),

  // ── Policy Pages (admin CRUD) ─────────────────────────────────────────────
  policyAdminList: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    const rows = await db.select().from(policyPages).orderBy(policyPages.slug);
    return rows.filter(row => !isReservedContentSlug(row.slug));
  }),

  policySave: adminProcedure
    .input(z.object({
      slug: z.string().min(1).max(64),
      title: z.string().min(1).max(256),
      contentHtml: z.string(),
      metaTitle: z.string().max(256).optional(),
      metaDescription: z.string().max(512).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (isReservedContentSlug(input.slug)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Reserved content workspace records can only be changed through Content Workspace." });
      }
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const updatedBy = (ctx.user as any)?.name ?? (ctx.user as any)?.email ?? "admin";
      await db
        .insert(policyPages)
        .values({ ...input, updatedBy })
        .onDuplicateKeyUpdate({
          set: {
            title: input.title,
            contentHtml: input.contentHtml,
            metaTitle: input.metaTitle ?? null,
            metaDescription: input.metaDescription ?? null,
            updatedBy,
            updatedAt: new Date(),
          },
        });
      const [saved] = await db
        .select()
        .from(policyPages)
        .where(eq(policyPages.slug, input.slug))
        .limit(1);
      return saved;
    }),
});
