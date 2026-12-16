/**
 * Shared AI Brand Context System
 * ─────────────────────────────────────────────────────────────────────────────
 * Single source of truth for all AI features across admin and customer-facing
 * surfaces. Every AI procedure must call buildAiSystemPrompt() to get a
 * consistent, up-to-date system prompt that reflects the current brand context.
 */

import { getDb } from "../db";
import {
  brandContext,
  contextVersions,
  contextSyncLog,
  products,
  faqs,
} from "../../drizzle/schema";
import type { BrandContext } from "../../drizzle/schema";
import { and, eq, desc } from "drizzle-orm";

// ─── Types ────────────────────────────────────────────────────────────────────

export type AiTask =
  | "product_description"
  | "product_tagline"
  | "product_how_to_use"
  | "product_meta_title"
  | "product_meta_description"
  | "product_bundle_description"
  | "journal_title"
  | "journal_excerpt"
  | "journal_content"
  | "faq_answer"
  | "campaign_subject"
  | "campaign_preview_text"
  | "campaign_headline"
  | "campaign_body"
  | "order_note"
  | "customer_note"
  | "inbox_reply"
  | "analytics_summary"
  | "general";

export type ContextSourcesUsed = {
  brandIdentity: boolean;
  toneAndLanguage: boolean;
  audience: boolean;
  products: boolean;
  faqs: boolean;
  policies: boolean;
  approvedClaims: boolean;
  restrictedLanguage: boolean;
};

export type AiPromptResult = {
  systemPrompt: string;
  sourcesUsed: ContextSourcesUsed;
  missingFields: string[];
  warnings: string[];
};

// ─── Core: Get Brand Context ──────────────────────────────────────────────────

export async function getBrandContext(): Promise<BrandContext | null> {
  const db = await getDb();
  if (!db) return null;

  const rows = await db
    .select()
    .from(brandContext)
    .where(eq(brandContext.id, 1))
    .limit(1);

  if (rows.length > 0) return rows[0];

  // Seed default row on first call
  await db.insert(brandContext).values({
    id: 1,
    brandName: "Reni Cosmetics",
    toneOfVoice: "clinical",
    primaryLanguage: "Australian English",
    syncStatus: "pending",
  });

  const seeded = await db
    .select()
    .from(brandContext)
    .where(eq(brandContext.id, 1))
    .limit(1);

  return seeded[0] ?? null;
}

// ─── Core: Build AI System Prompt ────────────────────────────────────────────

export async function buildAiSystemPrompt(
  task: AiTask,
  localContext?: Record<string, string | number | boolean | null | undefined>
): Promise<AiPromptResult> {
  const ctx = await getBrandContext();

  const sourcesUsed: ContextSourcesUsed = {
    brandIdentity: false,
    toneAndLanguage: false,
    audience: false,
    products: false,
    faqs: false,
    policies: false,
    approvedClaims: false,
    restrictedLanguage: false,
  };

  const missingFields: string[] = [];
  const warnings: string[] = [];
  const sections: string[] = [];

  const brandName = ctx?.brandName ?? "Reni Cosmetics";

  // 1. Brand Identity
  sections.push(
    `You are an AI assistant for ${brandName}, a clinical anti-ageing skincare brand.`
  );
  sourcesUsed.brandIdentity = true;

  if (ctx?.brandTagline) sections.push(`Brand tagline: "${ctx.brandTagline}"`);
  if (ctx?.brandMission) sections.push(`Brand mission: ${ctx.brandMission}`);

  // 2. Tone & Language
  const toneMap: Record<string, string> = {
    clinical:
      "precise, evidence-based, and authoritative — like a dermatologist explaining a treatment",
    luxury: "elevated, aspirational, and sensory — like a luxury editorial",
    approachable:
      "warm, clear, and accessible — like a knowledgeable friend",
    editorial:
      "confident, editorial, and opinionated — like a premium beauty magazine",
  };
  const tone = toneMap[ctx?.toneOfVoice ?? "clinical"] ?? toneMap.clinical;
  sections.push(`\nTone of voice: ${tone}.`);
  sections.push(
    `Language: ${ctx?.primaryLanguage ?? "Australian English"}. Use Australian spelling (e.g., "colour", "moisturiser", "centre"). Never use em-dashes.`
  );
  sourcesUsed.toneAndLanguage = true;

  if (ctx?.brandVoiceNotes)
    sections.push(`Additional brand voice guidance: ${ctx.brandVoiceNotes}`);

  // 3. Audience
  if (ctx?.primaryAudience) {
    sections.push(`\nTarget audience: ${ctx.primaryAudience}`);
    if (ctx.audienceAgeRange) sections.push(`Age range: ${ctx.audienceAgeRange}`);
    sourcesUsed.audience = true;
  } else {
    missingFields.push("Target audience (Admin > AI Settings > Audience)");
  }

  // 4. Products snapshot
  const productTasks: AiTask[] = [
    "product_description",
    "product_tagline",
    "product_how_to_use",
    "product_meta_title",
    "product_meta_description",
    "product_bundle_description",
    "journal_content",
    "campaign_body",
    "faq_answer",
    "inbox_reply",
  ];

  if (productTasks.includes(task) && ctx?.productSnapshot) {
    const snap = ctx.productSnapshot as Array<{
      name: string;
      tagline?: string;
      pathway?: string;
    }>;
    if (snap.length > 0) {
      const productList = snap
        .slice(0, 10)
        .map(
          (p) =>
            `- ${p.name}${p.tagline ? ` (${p.tagline})` : ""}${
              p.pathway ? ` — ${p.pathway} pathway` : ""
            }`
        )
        .join("\n");
      sections.push(`\nCurrent product range:\n${productList}`);
      sourcesUsed.products = true;

      if (ctx.productSnapshotUpdatedAt) {
        const ageMs =
          Date.now() - new Date(ctx.productSnapshotUpdatedAt).getTime();
        if (ageMs > 24 * 60 * 60 * 1000) {
          warnings.push(
            "Product snapshot is more than 24 hours old. Consider refreshing AI context."
          );
        }
      }
    }
  } else if (productTasks.includes(task) && !ctx?.productSnapshot) {
    missingFields.push(
      "Product data (sync products in Admin > AI Settings > Sync)"
    );
  }

  // 5. FAQ snapshot
  const faqTasks: AiTask[] = ["faq_answer", "inbox_reply"];
  if (faqTasks.includes(task) && ctx?.faqSnapshot) {
    sourcesUsed.faqs = true;
  }

  // 6. Policy snapshot
  const policyTasks: AiTask[] = ["inbox_reply", "order_note"];
  if (policyTasks.includes(task) && ctx?.policySnapshot) {
    const policies = ctx.policySnapshot as Record<string, string>;
    const policyLines = Object.entries(policies)
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n");
    if (policyLines) {
      sections.push(`\nCurrent policies:\n${policyLines}`);
      sourcesUsed.policies = true;
    }
  }

  // 7. Approved claims
  if (ctx?.approvedClaims) {
    sections.push(
      `\nApproved benefit claims you MAY use:\n${ctx.approvedClaims}`
    );
    sourcesUsed.approvedClaims = true;
  } else {
    missingFields.push(
      "Approved claims (Admin > AI Settings > Compliance)"
    );
  }

  // 8. Restricted language
  if (ctx?.restrictedLanguage) {
    sections.push(
      `\nRestricted language — NEVER use these words or phrases:\n${ctx.restrictedLanguage}`
    );
    sourcesUsed.restrictedLanguage = true;
  }

  // 9. Key ingredients
  if (ctx?.keyIngredients) {
    sections.push(`\nKey hero ingredients: ${ctx.keyIngredients}`);
  }

  // 10. Task-specific instructions
  const taskInstructions: Partial<Record<AiTask, string>> = {
    product_description:
      "\nWrite a compelling product description. Lead with the primary skin concern it addresses, then explain the mechanism, then the key actives. 2-3 paragraphs. No bullet points.",
    product_tagline:
      "\nWrite a single-line product tagline. Maximum 12 words. Benefit-focused. No punctuation at the end.",
    product_how_to_use:
      "\nWrite clear, numbered how-to-use instructions. Maximum 4 steps. Start each step with a verb.",
    product_meta_title:
      "\nWrite an SEO meta title. Maximum 60 characters. Include the product name and primary benefit.",
    product_meta_description:
      "\nWrite an SEO meta description. Maximum 155 characters. Include the primary benefit and a soft call to action.",
    product_bundle_description:
      "\nWrite a short bundle description. 1-2 sentences. Explain what the bundle achieves together.",
    journal_title:
      "\nWrite a journal article title. Authoritative, educational tone. 6-10 words. No clickbait.",
    journal_excerpt:
      "\nWrite a 2-sentence journal excerpt. Informative, draws the reader in.",
    journal_content:
      "\nWrite a full journal article. Use H2 subheadings. Evidence-based. 400-600 words.",
    faq_answer:
      "\nWrite a clear, direct FAQ answer. 2-4 sentences. Address the question fully.",
    campaign_subject:
      "\nWrite an email subject line. Maximum 50 characters. No emojis.",
    campaign_preview_text:
      "\nWrite email preview text. Maximum 90 characters. Complements the subject line.",
    campaign_headline:
      "\nWrite an email headline. 5-8 words. Bold and benefit-focused.",
    campaign_body:
      "\nWrite an email body. 3-4 short paragraphs. Clear CTA at the end.",
    order_note:
      "\nWrite a professional internal order note. Factual, concise. 1-2 sentences.",
    inbox_reply:
      "\nWrite a customer service reply. Empathetic, professional, and solution-focused.",
    analytics_summary:
      "\nWrite a concise analytics summary. Factual, data-driven. Highlight key trends.",
  };

  if (task !== "general" && taskInstructions[task]) {
    sections.push(taskInstructions[task]!);
  }

  // 11. Local context injection
  if (localContext && Object.keys(localContext).length > 0) {
    const contextLines = Object.entries(localContext)
      .filter(([, v]) => v !== null && v !== undefined && v !== "")
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n");
    if (contextLines) {
      sections.push(`\nContext for this specific request:\n${contextLines}`);
    }
  }

  // 12. Final instruction
  sections.push(
    "\nReturn only the requested content. Do not include preamble, explanation, or meta-commentary. Do not invent facts not provided in the context above."
  );

  return {
    systemPrompt: sections.join("\n"),
    sourcesUsed,
    missingFields,
    warnings,
  };
}

// ─── Auto-Sync: Products ──────────────────────────────────────────────────────

export async function syncProductSnapshot(
  triggeredBy: "admin" | "product_update" = "product_update",
  adminEmail?: string
): Promise<void> {
  const start = Date.now();
  let status: "success" | "error" = "success";
  let errorMessage: string | undefined;

  try {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const liveProducts = await db
      .select({
        id: products.id,
        slug: products.slug,
        name: products.name,
        tagline: products.tagline,
        description: products.description,
        pathway: products.pathway,
        status: products.status,
        price: products.price,
        howToUse: products.howToUse,
        heroActives: products.heroActives,
      })
      .from(products)
      // Phase 1 only: Phase 2 rows carry unapproved claims that the copilot must never reuse (R4-4).
      .where(and(eq(products.status, "live"), eq(products.phase, 1)));

    const current = await getBrandContext();
    await db.insert(contextVersions).values({
      brandContextId: 1,
      changedFields: ["productSnapshot", "productSnapshotUpdatedAt"],
      snapshot: (current ?? {}) as Record<string, unknown>,
      triggeredBy: "product_update",
      adminEmail,
    });

    await db
      .update(brandContext)
      .set({
        productSnapshot: liveProducts as unknown as Record<string, unknown>[],
        productSnapshotUpdatedAt: new Date(),
        syncStatus: "synced",
        syncError: null,
      })
      .where(eq(brandContext.id, 1));
  } catch (err) {
    status = "error";
    errorMessage = err instanceof Error ? err.message : String(err);

    const db2 = await getDb();
    if (db2) {
      await db2
        .update(brandContext)
        .set({ syncStatus: "error", syncError: errorMessage })
        .where(eq(brandContext.id, 1));
    }
  }

  const db3 = await getDb();
  if (db3) {
    await db3.insert(contextSyncLog).values({
      source: "products",
      status,
      recordsUpdated: status === "success" ? 1 : 0,
      conflictsDetected: 0,
      errorMessage,
      durationMs: Date.now() - start,
      triggeredBy,
      adminEmail,
    });
  }
}

// ─── Auto-Sync: FAQs ──────────────────────────────────────────────────────────

export async function syncFaqSnapshot(
  triggeredBy: "admin" | "faq_update" = "faq_update",
  adminEmail?: string
): Promise<void> {
  const start = Date.now();
  let status: "success" | "error" = "success";
  let errorMessage: string | undefined;

  try {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const liveFaqs = await db
      .select({
        id: faqs.id,
        question: faqs.question,
        answer: faqs.answer,
        category: faqs.category,
      })
      .from(faqs)
      .where(eq(faqs.active, true));

    const current = await getBrandContext();
    await db.insert(contextVersions).values({
      brandContextId: 1,
      changedFields: ["faqSnapshot", "faqSnapshotUpdatedAt"],
      snapshot: (current ?? {}) as Record<string, unknown>,
      triggeredBy: "faq_update",
      adminEmail,
    });

    await db
      .update(brandContext)
      .set({
        faqSnapshot: liveFaqs as unknown as Record<string, unknown>[],
        faqSnapshotUpdatedAt: new Date(),
      })
      .where(eq(brandContext.id, 1));
  } catch (err) {
    status = "error";
    errorMessage = err instanceof Error ? err.message : String(err);
  }

  const db3 = await getDb();
  if (db3) {
    await db3.insert(contextSyncLog).values({
      source: "faqs",
      status,
      recordsUpdated: status === "success" ? 1 : 0,
      conflictsDetected: 0,
      errorMessage,
      durationMs: Date.now() - start,
      triggeredBy,
      adminEmail,
    });
  }
}

// ─── Manual Full Sync ─────────────────────────────────────────────────────────

export async function syncFullContext(
  adminEmail?: string
): Promise<{ success: boolean; errors: string[] }> {
  const errors: string[] = [];

  try {
    await syncProductSnapshot("admin", adminEmail);
  } catch (e) {
    errors.push(`Products: ${e instanceof Error ? e.message : String(e)}`);
  }

  try {
    await syncFaqSnapshot("admin", adminEmail);
  } catch (e) {
    errors.push(`FAQs: ${e instanceof Error ? e.message : String(e)}`);
  }

  const db = await getDb();
  if (db) {
    await db
      .update(brandContext)
      .set({
        lastFullSyncAt: new Date(),
        syncStatus: errors.length === 0 ? "synced" : "partial",
        syncError: errors.length > 0 ? errors.join("; ") : null,
      })
      .where(eq(brandContext.id, 1));
  }

  return { success: errors.length === 0, errors };
}

// ─── Version History & Sync Log ───────────────────────────────────────────────

export async function getContextVersions(limit = 20) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(contextVersions)
    .where(eq(contextVersions.brandContextId, 1))
    .orderBy(desc(contextVersions.createdAt))
    .limit(limit);
}

export async function getContextSyncLog(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(contextSyncLog)
    .orderBy(desc(contextSyncLog.createdAt))
    .limit(limit);
}

// ─── Update Brand Context (with version snapshot) ────────────────────────────

export async function updateBrandContext(
  updates: Partial<Omit<BrandContext, "id" | "createdAt" | "updatedAt">>,
  adminEmail?: string
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  const current = await getBrandContext();

  const changedFields = Object.keys(updates).filter(
    (k) =>
      (current as Record<string, unknown> | null)?.[k] !==
      (updates as Record<string, unknown>)[k]
  );

  if (changedFields.length === 0) return;

  await db.insert(contextVersions).values({
    brandContextId: 1,
    changedFields,
    snapshot: (current ?? {}) as Record<string, unknown>,
    triggeredBy: "admin",
    adminEmail,
  });

  await db.update(brandContext).set(updates).where(eq(brandContext.id, 1));
}
