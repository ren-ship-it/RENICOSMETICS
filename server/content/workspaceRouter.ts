import { EVIDENCE_IMAGE_ALTERATIONS, evidencePublicationProblem } from "../../shared/evidencePolicy";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { and, asc, desc, eq, like } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { getDb, getProductBySlug } from "../db";
import { adminActionLog, policyPages } from "../../drizzle/schema";
import { getEffectiveStaffRole } from "../staffPermissions";
import { storageGet, storagePut } from "../storage";
import { plainText, sanitizeContentHtml } from "./contentSanitizer";
import { PRODUCTS } from "../../client/src/data/products";
import { PRODUCT_FAQ_BASELINES } from "../../shared/productEditorialBaselines";
import { POLICY_CONTENT_BASELINES } from "../../shared/policyContentBaselines";
import {
  assertProductContentSafeForPublication,
  normaliseProductDirectionsForPublic,
  normaliseProductFaqsForPublic,
  normaliseProductSuitabilityForPublic,
  findProhibitedProductClaim,
} from "../../shared/productContentSafety";

const INTERNAL_PREFIX = "cw_";
/** The database record decides; the shipped catalogue is the fallback when there is no row. */
async function isPublicProductSlug(slug: string) {
  const record = await getProductBySlug(slug);
  if (record) return record.phase === 1;
  return PRODUCTS.some(item => item.slug === slug && item.phase === 1);
}
const REVISION_PREFIX = "cwr_";
const PUBLIC_ASSET_PREFIX = "content-public/";
const PRIVATE_ASSET_PREFIX = "private-evidence/";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PIXELS = 20_000_000;

export const CONTENT_SURFACES = ["home", "product", "journal", "policy", "help"] as const;
export type ContentSurface = (typeof CONTENT_SURFACES)[number];

const contentKeySchema = z.object({
  surface: z.enum(CONTENT_SURFACES),
  resourceKey: z.string().regex(/^[a-z0-9][a-z0-9-]{0,30}$/).default("global"),
});

const sectionSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,60}$/),
  label: z.string().max(120).optional(),
  bodyHtml: z.string().max(50_000).default(""),
  evidenceNote: z.string().max(1_000).optional(),
  visualUrl: z.string().max(500).optional(),
  visible: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(50).default(0),
});
const publicAssetUrl = z.string().regex(/^\/manus-storage\/(?!private-evidence\/)[a-zA-Z0-9_./-]+$/).max(500);
const publicAssetDraftUrl = z.union([publicAssetUrl, z.literal("")]);
const productContentSchema = z.object({
  gallery: z.array(z.object({ url: publicAssetUrl, alt: z.string().max(240), caption: z.string().max(500).optional() })).max(8).default([]),
  directions: z.array(z.string().min(1).max(700)).max(10).default([]),
  ingredients: z.string().max(12_000).optional(),
  suitability: z.string().max(2_000).optional(),
  durationEstimate: z.string().max(280).optional(),
  faqs: z.array(z.object({ question: z.string().min(1).max(512), answer: z.string().min(1).max(4_096) })).max(12).default([]),
  evidence: z.array(z.object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,40}$/),
    scope: z.enum(["ingredient-study", "customer-beta", "customer-product-result", "supplier-evidence", "ai-illustration"]),
    beforeImageUrl: publicAssetDraftUrl,
    afterImageUrl: publicAssetDraftUrl,
    beforeAlt: z.string().max(240).default("Before"),
    afterAlt: z.string().max(240).default("After"),
    caption: z.string().max(1_000),
    source: z.string().min(1).max(500),
    timeframe: z.string().max(120).optional(),
    reviewStatus: z.enum(["draft", "review", "approved"]).default("draft"),
    imageAlteration: z.enum(EVIDENCE_IMAGE_ALTERATIONS).default("unknown"),
    consentConfirmed: z.boolean().default(false),
    privateEvidenceKey: z.string().regex(/^private-evidence\/[a-zA-Z0-9_./-]+$/).max(300).optional(),
  })).max(8).default([]),
}).optional();

const payloadSchema = z.object({
  title: z.string().min(1).max(256),
  seoTitle: z.string().max(256).optional(),
  seoDescription: z.string().max(512).optional(),
  bodyHtml: z.string().max(60_000).default(""),
  sections: z.array(sectionSchema).max(12).default([]),
  hero: z.object({
    eyebrow: z.string().max(100).optional(),
    headline: z.string().max(200).optional(),
    supportingText: z.string().max(600).optional(),
    ctaLabel: z.string().max(60).optional(),
    ctaHref: z.string().max(256).optional(),
    imageUrl: z.string().max(500).optional(),
    alt: z.string().max(240).optional(),
  }).optional(),
  evidence: z.array(z.object({
    label: z.string().max(120),
    source: z.string().max(300),
    note: z.string().max(500).optional(),
    privateAssetKey: z.string().max(300).optional(),
  })).max(12).default([]),
  product: productContentSchema,
});

type Payload = z.infer<typeof payloadSchema>;

type Document = {
  format: "reni-content-workspace-v1";
  surface: ContentSurface;
  resourceKey: string;
  status: "draft" | "review" | "published";
  revision: number;
  publishedRevision: number | null;
  payload: Payload;
  updatedBy: string;
  updatedAt: string;
};

function internalSlug(surface: ContentSurface, resourceKey: string) {
  return `${INTERNAL_PREFIX}${surface}_${resourceKey}`;
}
function revisionSlug(surface: ContentSurface, resourceKey: string, revision: number) {
  return `${REVISION_PREFIX}${surface}_${resourceKey}_${revision}`;
}
function isWorkspaceSlug(slug: string) {
  return slug.startsWith(INTERNAL_PREFIX) || slug.startsWith(REVISION_PREFIX);
}
function parseDocument(contentHtml: string): Document | null {
  try {
    const doc = JSON.parse(contentHtml) as Document;
    if (doc.format !== "reni-content-workspace-v1" || !CONTENT_SURFACES.includes(doc.surface)) return null;
    return doc;
  } catch {
    return null;
  }
}
function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
/**
 * A first visit opens the content currently rendered in the existing layout.
 * Saving creates the first versioned document, so a caption-only change cannot
 * silently replace unrelated layout or data.
 */
async function baselineDocument(surface: ContentSurface, resourceKey: string): Promise<Document | null> {
  const now = new Date().toISOString();
  if (surface === "home" && resourceKey === "global") {
    return {
      format: "reni-content-workspace-v1", surface, resourceKey, status: "draft", revision: 0, publishedRevision: null, updatedBy: "system baseline", updatedAt: now,
      payload: {
        title: "Homepage campaign",
        seoTitle: "Reni Cosmetics | Considered Cosmetic Skincare",
        seoDescription: "Explore Reni Cosmetics' considered four-product Phase 1 routine, with clear formula information, practical use guidance and Australian shipping details.",
        bodyHtml: "<p>Product pages provide the complete ingredient list where confirmed, practical cosmetic use guidance, and clear routine context. Patch test a new cosmetic formula before full use.</p>",
        sections: [
          { id: "formula-detail", label: "Formula detail", bodyHtml: "<p>Product pages provide the complete ingredient list where confirmed, practical cosmetic use guidance, and clear routine context. Patch test a new cosmetic formula before full use.</p>", visible: true, sortOrder: 0 },
          { id: "routine-note", label: "Routine note", bodyHtml: "<p>Use directions on each product page. In the morning, follow your routine with sunscreen as appropriate.</p>", visible: true, sortOrder: 1 },
        ],
        hero: { eyebrow: "The serum edit", headline: "A more considered kind of care.", supportingText: "Targeted cosmetic skincare, considered airless packaging and a clear place in your daily routine.", ctaLabel: "Explore Core", ctaHref: "/products/neurovectrix-core", alt: "" },
        evidence: [],
      },
    };
  }
  if (surface === "product") {
    const product = await getProductBySlug(resourceKey);
    const fallback = PRODUCTS.find(item => item.slug === resourceKey);
    if (!product && !fallback) return null;
    const current = product ?? fallback!;
    const currentDirections = (current.howToUse ?? "").split(". ").map(step => step.trim()).filter(Boolean);
    return {
      format: "reni-content-workspace-v1", surface, resourceKey, status: "draft", revision: 0, publishedRevision: null, updatedBy: "system baseline", updatedAt: now,
      payload: {
        title: current.name,
        seoTitle: "",
        seoDescription: "",
        bodyHtml: `<p>${escapeHtml(current.description ?? "")}</p>`,
        sections: [],
        hero: { eyebrow: "", headline: "The context behind the formula", supportingText: current.tagline ?? "", ctaLabel: "", ctaHref: "", alt: "" },
        evidence: [],
        product: {
          gallery: fallback?.image ? [{ url: fallback.image, alt: current.name, caption: "Primary product image" }] : [],
          directions: currentDirections,
          ingredients: current.fullInci ?? "",
          faqs: PRODUCT_FAQ_BASELINES[resourceKey] ?? [],
          evidence: [],
        },
      },
    };
  }
  if (surface === "policy") {
    const db = await getDb();
    if (!db) return null;
    const [policy] = await db.select().from(policyPages).where(eq(policyPages.slug, resourceKey)).limit(1);
    if (policy && !isWorkspaceSlug(policy.slug)) return {
      format: "reni-content-workspace-v1", surface, resourceKey, status: "draft", revision: 0, publishedRevision: null, updatedBy: "system baseline", updatedAt: now,
      payload: { title: policy.title, seoTitle: policy.metaTitle ?? "", seoDescription: policy.metaDescription ?? "", bodyHtml: sanitizeContentHtml(policy.contentHtml), sections: [], evidence: [] },
    };
    const baseline = POLICY_CONTENT_BASELINES[resourceKey as keyof typeof POLICY_CONTENT_BASELINES];
    if (!baseline) return null;
    return {
      format: "reni-content-workspace-v1", surface, resourceKey, status: "draft", revision: 0, publishedRevision: null, updatedBy: "system baseline", updatedAt: now,
      payload: { title: baseline.title, seoTitle: "", seoDescription: "", bodyHtml: sanitizeContentHtml(baseline.bodyHtml), sections: [], evidence: [] },
    };
  }
  return null;
}
function toPublicPayload(document: Document) {
  const payload = document.payload;
  const product = payload.product;
  return {
    title: payload.title,
    seoTitle: payload.seoTitle ?? null,
    seoDescription: payload.seoDescription ?? null,
    bodyHtml: payload.bodyHtml,
    sections: payload.sections.map(section => ({
      id: section.id,
      label: section.label ?? null,
      bodyHtml: section.bodyHtml,
      evidenceNote: section.evidenceNote ?? null,
      visualUrl: section.visualUrl ?? null,
      visible: section.visible,
      sortOrder: section.sortOrder,
    })),
    hero: payload.hero ? {
      eyebrow: payload.hero.eyebrow ?? null,
      headline: payload.hero.headline ?? null,
      supportingText: payload.hero.supportingText ?? null,
      ctaLabel: payload.hero.ctaLabel ?? null,
      ctaHref: payload.hero.ctaHref ?? null,
      imageUrl: payload.hero.imageUrl ?? null,
      alt: payload.hero.alt ?? null,
    } : null,
    evidence: payload.evidence.map(entry => ({ label: entry.label, source: entry.source, note: entry.note ?? null })),
    product: product ? {
      gallery: product.gallery,
      directions: normaliseProductDirectionsForPublic(document.resourceKey, product.directions),
      ingredients: product.ingredients ?? null,
      suitability: normaliseProductSuitabilityForPublic(document.resourceKey, product.suitability),
      durationEstimate: product.durationEstimate ?? null,
      faqs: normaliseProductFaqsForPublic(document.resourceKey, product.faqs),
      evidence: product.evidence
        .filter(entry => entry.reviewStatus === "approved")
        .map(({ privateEvidenceKey: _privateEvidenceKey, reviewStatus: _reviewStatus, ...entry }) => entry),
    } : null,
  };
}
function sanitisePayload(payload: Payload): Payload {
  const hero = payload.hero ? {
    ...payload.hero,
    ctaHref: payload.hero.ctaHref && /^(\/|https:\/\/)/.test(payload.hero.ctaHref) ? payload.hero.ctaHref : undefined,
    imageUrl: payload.hero.imageUrl && /^\/manus-storage\/content-public\/[a-zA-Z0-9_./-]+$/.test(payload.hero.imageUrl) ? payload.hero.imageUrl : undefined,
  } : undefined;
  return {
    ...payload,
    bodyHtml: sanitizeContentHtml(payload.bodyHtml),
    sections: payload.sections.map(section => ({
      ...section,
      bodyHtml: sanitizeContentHtml(section.bodyHtml),
      visualUrl: section.visualUrl && /^\/manus-storage\/content-public\/[a-zA-Z0-9_./-]+$/.test(section.visualUrl) ? section.visualUrl : undefined,
    })),
    hero,
  };
}
const stripTags = (html: string | null | undefined) => (html ?? "").replace(/<[^>]*>/g, " ");
/** Marketing surfaces (home, product) carry the same public-claim rule as product records. */
function assertMarketingCopySafe(document: Document) {
  if (document.surface !== "home" && document.surface !== "product") return;
  const p = document.payload;
  const found = findProhibitedProductClaim(
    p.title, p.seoTitle, p.seoDescription, stripTags(p.bodyHtml),
    ...p.sections.flatMap(section => [section.label, stripTags(section.bodyHtml), section.evidenceNote]),
    p.hero?.eyebrow, p.hero?.headline, p.hero?.supportingText, p.hero?.ctaLabel, p.hero?.alt,
    ...p.evidence.flatMap(entry => [entry.label, entry.note]),
    ...(p.product?.evidence ?? []).map(entry => entry.caption),
    ...(p.product?.gallery ?? []).flatMap(image => [image.alt, image.caption]),
  );
  if (found) throw new TRPCError({ code: "BAD_REQUEST", message: `Public content cannot include "${found}". Use cosmetic wording only.` });
}
function assertReadyToPublish(document: Document) {
  assertMarketingCopySafe(document);
  if (document.surface !== "product" || !document.payload.product) return;
  try {
    assertProductContentSafeForPublication(document.resourceKey, document.payload.product);
  } catch (error) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: error instanceof Error ? error.message : "Product content cannot be published safely.",
    });
  }
  const unreviewed = document.payload.product.evidence.filter(entry => entry.reviewStatus !== "approved");
  if (unreviewed.length) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Review or remove every product evidence item before publishing. Only approved evidence can be public." });
  }
  const incomplete = document.payload.product.evidence.find(entry => !entry.beforeImageUrl || !entry.afterImageUrl || !entry.caption.trim() || !entry.source.trim());
  if (incomplete) throw new TRPCError({ code: "BAD_REQUEST", message: "Approved evidence needs before and after images, a caption, and a source before publishing." });
  for (const entry of document.payload.product.evidence) {
    const problem = evidencePublicationProblem(entry);
    if (problem) throw new TRPCError({ code: "BAD_REQUEST", message: problem });
  }
}
function assertEvidenceReviewAuthority(user: { staffRole: string; email: string | null; role: string }, payload: Payload, existing: Document | null) {
  if (!payload.product?.evidence.some(entry => entry.reviewStatus === "approved") || getEffectiveStaffRole(user as any) === "owner") return;
  const earlier = new Map((existing?.payload.product?.evidence ?? []).filter(entry => entry.reviewStatus === "approved").map(entry => [entry.id, JSON.stringify(entry)]));
  const changed = payload.product.evidence.some(entry => entry.reviewStatus === "approved" && earlier.get(entry.id) !== JSON.stringify(entry));
  if (changed) throw new TRPCError({ code: "FORBIDDEN", message: "Only the owner can approve or change approved public evidence." });
}
/**
 * R4-4: approval belongs to the exact imagery that was reviewed. Replacing either
 * image (or the private source, or re-classifying the scope) of an approved entry
 * returns it to "review" for everyone, the owner included, so it cannot be
 * published until it is approved again in a separate save.
 */
function invalidateReplacedEvidence(payload: Payload, existing: Document | null) {
  const earlier = new Map((existing?.payload.product?.evidence ?? []).filter(entry => entry.reviewStatus === "approved").map(entry => [entry.id, entry]));
  for (const entry of payload.product?.evidence ?? []) {
    const before = earlier.get(entry.id);
    if (!before || entry.reviewStatus !== "approved") continue;
    const replaced = before.beforeImageUrl !== entry.beforeImageUrl || before.afterImageUrl !== entry.afterImageUrl
      || (before.privateEvidenceKey ?? null) !== (entry.privateEvidenceKey ?? null) || before.scope !== entry.scope;
    if (replaced) entry.reviewStatus = "review";
  }
}
function titleFor(surface: ContentSurface, resourceKey: string, payload: Payload) {
  return `[Content workspace] ${surface}:${resourceKey} ${plainText(payload.title, 130)}`.slice(0, 256);
}
function requireOwner(user: { staffRole: string; email: string | null; role: string }) {
  if (getEffectiveStaffRole(user as any) !== "owner") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Only the owner can publish, roll back, or retrieve private evidence." });
  }
}
function requireSurfaceResource(input: { surface: ContentSurface; resourceKey: string }) {
  if (input.surface === "home" && input.resourceKey !== "global") {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Home content uses the global resource only." });
  }
  if (input.surface === "product" && !/^[-a-z0-9]+$/.test(input.resourceKey)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Product content requires a product slug." });
  }
}
function readImageDimensions(buffer: Buffer, mime: string): { width: number; height: number } | null {
  if (mime === "image/png" && buffer.length >= 24 && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) {
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  if (mime === "image/webp" && buffer.length >= 30 && buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") {
    const kind = buffer.subarray(12, 16).toString("ascii");
    if (kind === "VP8X") return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) };
  }
  if (mime === "image/jpeg" && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) { offset += 1; continue; }
      const marker = buffer[offset + 1];
      const length = buffer.readUInt16BE(offset + 2);
      if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
        return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
      }
      if (!length || offset + 2 + length > buffer.length) break;
      offset += 2 + length;
    }
  }
  return null;
}
function stripPngMetadata(buffer: Buffer) {
  if (!buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return buffer;
  const chunks: Buffer[] = [buffer.subarray(0, 8)];
  let offset = 8;
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const end = offset + 12 + length;
    if (end > buffer.length) return buffer;
    const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
    if (!["eXIf", "tEXt", "zTXt", "iTXt"].includes(type)) chunks.push(buffer.subarray(offset, end));
    offset = end;
    if (type === "IEND") break;
  }
  return Buffer.concat(chunks);
}
function stripJpegExif(buffer: Buffer) {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return buffer;
  const chunks: Buffer[] = [buffer.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) { chunks.push(buffer.subarray(offset)); break; }
    const marker = buffer[offset + 1];
    if (marker === 0xda) { chunks.push(buffer.subarray(offset)); break; }
    const length = buffer.readUInt16BE(offset + 2);
    if (!length || offset + 2 + length > buffer.length) return buffer;
    const app1Exif = marker === 0xe1 && buffer.subarray(offset + 4, offset + 10).toString("ascii") === "Exif\0\0";
    if (!app1Exif) chunks.push(buffer.subarray(offset, offset + 2 + length));
    offset += 2 + length;
  }
  return Buffer.concat(chunks);
}
/** Validates the image bytes against the declared type and strips PNG/JPEG metadata (camera, GPS). */
export function safeImageBuffer(buffer: Buffer, contentType: string) {
  const dimensions = readImageDimensions(buffer, contentType);
  if (!dimensions || !dimensions.width || !dimensions.height || dimensions.width * dimensions.height > MAX_PIXELS) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Use a valid PNG, JPEG, or WebP image no larger than 20 megapixels." });
  }
  if (contentType === "image/png") return stripPngMetadata(buffer);
  if (contentType === "image/jpeg") return stripJpegExif(buffer);
  return buffer;
}

const currentDocumentInput = contentKeySchema.extend({ expectedRevision: z.number().int().min(0).nullable().optional() });

export const contentWorkspaceRouter = router({
  list: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    const rows = await db.select().from(policyPages).where(like(policyPages.slug, `${INTERNAL_PREFIX}%`)).orderBy(asc(policyPages.slug));
    return rows.flatMap(row => {
      const doc = parseDocument(row.contentHtml);
      return doc ? [{
        surface: doc.surface,
        resourceKey: doc.resourceKey,
        title: doc.payload.title,
        status: doc.status,
        revision: doc.revision,
        publishedRevision: doc.publishedRevision,
        updatedBy: doc.updatedBy,
        updatedAt: doc.updatedAt,
      }] : [];
    });
  }),

  get: adminProcedure.input(contentKeySchema).query(async ({ input }) => {
    requireSurfaceResource(input);
    const db = await getDb();
    if (!db) return input.surface === "home" ? baselineDocument(input.surface, input.resourceKey) : null;
    const [row] = await db.select().from(policyPages).where(eq(policyPages.slug, internalSlug(input.surface, input.resourceKey))).limit(1);
    if (!row) return baselineDocument(input.surface, input.resourceKey);
    const doc = parseDocument(row.contentHtml);
    if (!doc) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Content record is not readable." });
    return doc;
  }),

  saveDraft: adminProcedure.input(currentDocumentInput.extend({ payload: payloadSchema })).mutation(async ({ ctx, input }) => {
    requireSurfaceResource(input);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const key = internalSlug(input.surface, input.resourceKey);
    const actor = ctx.user.email ?? ctx.user.name ?? "admin";
    const payload = sanitisePayload(input.payload);
    return db.transaction(async tx => {
      const [row] = await tx.select().from(policyPages).where(eq(policyPages.slug, key)).limit(1).for("update");
      const existing = row ? parseDocument(row.contentHtml) : null;
      const currentRevision = existing?.revision ?? 0;
      if (input.expectedRevision !== undefined && input.expectedRevision !== null && input.expectedRevision !== currentRevision) {
        throw new TRPCError({ code: "CONFLICT", message: "This content changed elsewhere. Refresh before saving." });
      }
      invalidateReplacedEvidence(payload, existing);
      assertEvidenceReviewAuthority(ctx.user, payload, existing);
      const doc: Document = {
        format: "reni-content-workspace-v1",
        surface: input.surface,
        resourceKey: input.resourceKey,
        // A later edit becomes a draft. The previously published immutable
        // snapshot remains the public source until an owner publishes again.
        status: "draft",
        revision: currentRevision + 1,
        publishedRevision: existing?.publishedRevision ?? null,
        payload,
        updatedBy: actor,
        updatedAt: new Date().toISOString(),
      };
      const snapshot = JSON.stringify(doc);
      if (row) {
        await tx.update(policyPages).set({ title: titleFor(input.surface, input.resourceKey, payload), contentHtml: snapshot, updatedBy: actor, updatedAt: new Date() }).where(eq(policyPages.id, row.id));
      } else {
        await tx.insert(policyPages).values({ slug: key, title: titleFor(input.surface, input.resourceKey, payload), contentHtml: snapshot, updatedBy: actor });
      }
      await tx.insert(policyPages).values({
        slug: revisionSlug(input.surface, input.resourceKey, doc.revision),
        title: `[Revision] ${input.surface}:${input.resourceKey}`,
        contentHtml: snapshot,
        updatedBy: actor,
      });
      await tx.insert(adminActionLog).values({ adminId: ctx.user.id, adminEmail: ctx.user.email, action: "content.draft_saved", entity: "content", entityId: key, detail: JSON.stringify({ revision: doc.revision, surface: doc.surface, resourceKey: doc.resourceKey }) });
      return doc;
    });
  }),

  requestReview: adminProcedure.input(currentDocumentInput).mutation(async ({ ctx, input }) => {
    requireSurfaceResource(input);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const key = internalSlug(input.surface, input.resourceKey);
    return db.transaction(async tx => {
      const [row] = await tx.select().from(policyPages).where(eq(policyPages.slug, key)).limit(1).for("update");
      const existing = row ? parseDocument(row.contentHtml) : null;
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Save a draft before requesting review." });
      if (input.expectedRevision !== undefined && input.expectedRevision !== null && input.expectedRevision !== existing.revision) throw new TRPCError({ code: "CONFLICT", message: "This content changed elsewhere. Refresh before requesting review." });
      const doc: Document = { ...existing, status: "review", updatedBy: ctx.user.email ?? ctx.user.name ?? "admin", updatedAt: new Date().toISOString() };
      await tx.update(policyPages).set({ contentHtml: JSON.stringify(doc), updatedBy: doc.updatedBy, updatedAt: new Date() }).where(eq(policyPages.id, row!.id));
      await tx.insert(adminActionLog).values({ adminId: ctx.user.id, adminEmail: ctx.user.email, action: "content.review_requested", entity: "content", entityId: key, detail: JSON.stringify({ revision: doc.revision }) });
      return doc;
    });
  }),

  publish: adminProcedure.input(currentDocumentInput).mutation(async ({ ctx, input }) => {
    requireOwner(ctx.user);
    requireSurfaceResource(input);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const key = internalSlug(input.surface, input.resourceKey);
    return db.transaction(async tx => {
      const [row] = await tx.select().from(policyPages).where(eq(policyPages.slug, key)).limit(1).for("update");
      const existing = row ? parseDocument(row.contentHtml) : null;
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Save a draft before publishing." });
      if (input.expectedRevision !== undefined && input.expectedRevision !== null && input.expectedRevision !== existing.revision) throw new TRPCError({ code: "CONFLICT", message: "This content changed elsewhere. Refresh before publishing." });
      assertReadyToPublish(existing);
      if (existing.surface === "product" && !(await isPublicProductSlug(existing.resourceKey)))
        throw new TRPCError({ code: "BAD_REQUEST", message: "This product is not published on the storefront (Phase 2 or unknown), so its content cannot be published." });
      const doc: Document = { ...existing, status: "published", publishedRevision: existing.revision, updatedBy: ctx.user.email ?? ctx.user.name ?? "owner", updatedAt: new Date().toISOString() };
      await tx.update(policyPages).set({ contentHtml: JSON.stringify(doc), updatedBy: doc.updatedBy, updatedAt: new Date() }).where(eq(policyPages.id, row!.id));
      await tx.insert(adminActionLog).values({ adminId: ctx.user.id, adminEmail: ctx.user.email, action: "content.published", entity: "content", entityId: key, detail: JSON.stringify({ revision: doc.revision, publicFields: Object.keys(toPublicPayload(doc)) }) });
      return { revision: doc.revision, publishedRevision: doc.publishedRevision, publishedAt: doc.updatedAt };
    });
  }),

  revisions: adminProcedure.input(contentKeySchema).query(async ({ input }) => {
    requireSurfaceResource(input);
    const db = await getDb();
    if (!db) return [];
    const prefix = `${REVISION_PREFIX}${input.surface}_${input.resourceKey}_`;
    const rows = await db.select().from(policyPages).where(like(policyPages.slug, `${prefix}%`)).orderBy(desc(policyPages.updatedAt));
    return rows.flatMap(row => {
      const doc = parseDocument(row.contentHtml);
      return doc ? [{ revision: doc.revision, status: doc.status, title: doc.payload.title, updatedBy: doc.updatedBy, updatedAt: doc.updatedAt }] : [];
    });
  }),

  rollback: adminProcedure.input(contentKeySchema.extend({ revision: z.number().int().positive(), expectedRevision: z.number().int().min(0) })).mutation(async ({ ctx, input }) => {
    requireOwner(ctx.user);
    requireSurfaceResource(input);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const key = internalSlug(input.surface, input.resourceKey);
    return db.transaction(async tx => {
      const [currentRow] = await tx.select().from(policyPages).where(eq(policyPages.slug, key)).limit(1).for("update");
      const current = currentRow ? parseDocument(currentRow.contentHtml) : null;
      if (!current) throw new TRPCError({ code: "NOT_FOUND", message: "Content record not found." });
      if (current.revision !== input.expectedRevision) throw new TRPCError({ code: "CONFLICT", message: "This content changed elsewhere. Refresh before rolling back." });
      const [snapshotRow] = await tx.select().from(policyPages).where(eq(policyPages.slug, revisionSlug(input.surface, input.resourceKey, input.revision))).limit(1);
      const snapshot = snapshotRow ? parseDocument(snapshotRow.contentHtml) : null;
      if (!snapshot) throw new TRPCError({ code: "NOT_FOUND", message: "Revision not found." });
      const restored: Document = { ...snapshot, revision: current.revision + 1, status: "draft", publishedRevision: current.publishedRevision, updatedBy: ctx.user.email ?? ctx.user.name ?? "owner", updatedAt: new Date().toISOString() };
      const serialized = JSON.stringify(restored);
      await tx.update(policyPages).set({ title: titleFor(restored.surface, restored.resourceKey, restored.payload), contentHtml: serialized, updatedBy: restored.updatedBy, updatedAt: new Date() }).where(eq(policyPages.id, currentRow!.id));
      await tx.insert(policyPages).values({ slug: revisionSlug(restored.surface, restored.resourceKey, restored.revision), title: `[Revision] ${restored.surface}:${restored.resourceKey}`, contentHtml: serialized, updatedBy: restored.updatedBy });
      await tx.insert(adminActionLog).values({ adminId: ctx.user.id, adminEmail: ctx.user.email, action: "content.rolled_back", entity: "content", entityId: key, detail: JSON.stringify({ fromRevision: input.revision, revision: restored.revision }) });
      return restored;
    });
  }),

  publicSurface: publicProcedure.input(contentKeySchema).query(async ({ input }) => {
    requireSurfaceResource(input);
    const db = await getDb();
    if (!db) return null;
    const [row] = await db.select().from(policyPages).where(eq(policyPages.slug, internalSlug(input.surface, input.resourceKey))).limit(1);
    const document = row ? parseDocument(row.contentHtml) : null;
    if (!document || !document.publishedRevision) return null;
    // Content for a product that is not public (Phase 2) is never served.
    if (input.surface === "product" && !(await isPublicProductSlug(input.resourceKey))) return null;
    if (document.status === "published" && document.publishedRevision === document.revision) {
      return { revision: document.publishedRevision, updatedAt: document.updatedAt, ...toPublicPayload(document) };
    }
    // A later draft or review must not take down a previously approved surface.
    const [snapshotRow] = await db.select().from(policyPages).where(eq(policyPages.slug, revisionSlug(input.surface, input.resourceKey, document.publishedRevision))).limit(1);
    const publishedSnapshot = snapshotRow ? parseDocument(snapshotRow.contentHtml) : null;
    if (!publishedSnapshot) return null;
    return { revision: document.publishedRevision, updatedAt: publishedSnapshot.updatedAt, ...toPublicPayload(publishedSnapshot) };
  }),

  uploadAsset: adminProcedure.input(z.object({
    filename: z.string().min(1).max(160),
    contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    dataBase64: z.string().min(1).max(7_000_000),
    visibility: z.enum(["public_campaign", "private_evidence"]),
  })).mutation(async ({ ctx, input }) => {
    const raw = Buffer.from(input.dataBase64, "base64");
    if (!raw.length || raw.length > MAX_IMAGE_BYTES) throw new TRPCError({ code: "BAD_REQUEST", message: "Use an image no larger than 5 MB." });
    const safe = safeImageBuffer(raw, input.contentType);
    const name = input.filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
    const id = randomUUID();
    let publicUrl: string | null = null;
    let privateAssetKey: string | null = null;
    if (input.visibility === "public_campaign") {
      // A public campaign upload does not keep a private original in public
      // storage. Only the metadata-stripped campaign copy is written there.
      const publicStored = await storagePut(`${PUBLIC_ASSET_PREFIX}${id}-${name}`, safe, input.contentType);
      publicUrl = `/manus-storage/${publicStored.key}`;
    } else {
      const privateStored = await storagePut(`${PRIVATE_ASSET_PREFIX}${id}-${name}`, safe, input.contentType);
      privateAssetKey = privateStored.key;
    }
    const db = await getDb();
    if (db) await db.insert(adminActionLog).values({ adminId: ctx.user.id, adminEmail: ctx.user.email, action: "content.asset_uploaded", entity: "content_asset", entityId: id, detail: JSON.stringify({ visibility: input.visibility, filename: name, publicUrl: publicUrl ?? undefined, privateAssetKey: privateAssetKey ?? undefined }) });
    return { id, filename: name, visibility: input.visibility, publicUrl, privateAssetKey };
  }),

  privateAssetUrl: adminProcedure.input(z.object({ privateAssetKey: z.string().regex(/^private-evidence\/[a-zA-Z0-9_./-]+$/).max(300) })).query(async ({ ctx, input }) => {
    requireOwner(ctx.user);
    const { url } = await storageGet(input.privateAssetKey);
    return { url };
  }),
});

export function isReservedContentSlug(slug: string) {
  return isWorkspaceSlug(slug);
}
export function isReservedContentSettingKey(key: string) {
  return key.startsWith(INTERNAL_PREFIX) || key.startsWith(REVISION_PREFIX) || key.startsWith("private-evidence/") || key.startsWith("content-public/");
}
