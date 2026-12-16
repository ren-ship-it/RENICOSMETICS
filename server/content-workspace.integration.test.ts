import { afterAll, beforeEach, describe, expect, it } from "vitest";
import express from "express";
import { adminActionLog, policyPages, siteSettings } from "../drizzle/schema";

const testUrl = process.env.CONTENT_TEST_DATABASE_URL;
if (testUrl) process.env.DATABASE_URL = testUrl;

const integration = testUrl ? describe : describe.skip;

integration("content workspace durable workflow", async () => {
  const [{ getDb }, { appRouter }, { contentRouter }, { siteSettingsRouter }, { registerStorageProxy }, { staffActionAllowed }] = await Promise.all([
    import("./db"),
    import("./routers"),
    import("./content/router"),
    import("./content/siteSettingsRouter"),
    import("./_core/storageProxy"),
    import("./staffPolicy"),
  ]);

  const owner = {
    id: 7001,
    email: "owner.content-test@example.invalid",
    name: "Content test owner",
    role: "admin",
    staffRole: "owner",
    mfaEnabled: false,
  } as any;
  const editor = { ...owner, id: 7002, email: "editor.content-test@example.invalid", staffRole: "content_editor" } as any;
  const ownerContext = { user: owner, adminAuthenticatedAt: Date.now() } as any;
  const editorContext = { user: editor, adminAuthenticatedAt: Date.now() } as any;
  const publicContext = {} as any;

  beforeEach(async () => {
    const db = await getDb();
    if (!db) throw new Error("Isolated content database unavailable");
    await db.delete(adminActionLog);
    await db.delete(policyPages);
    await db.delete(siteSettings);
  });

  it("loads current homepage content, edits one existing hero slot, and publishes only the safe projection", async () => {
    const admin = appRouter.createCaller(editorContext).contentWorkspace;
    const ownerCaller = appRouter.createCaller(ownerContext).contentWorkspace;
    const publicCaller = appRouter.createCaller(publicContext).contentWorkspace;

    expect(staffActionAllowed(editor, "contentWorkspace.get")).toBe(true);
    const baseline = await admin.get({ surface: "home", resourceKey: "global" });
    expect(baseline?.payload.hero?.headline).toBe("A more considered kind of care.");
    expect(baseline?.payload.hero?.supportingText).toContain("Targeted cosmetic skincare");

    const saved = await admin.saveDraft({
      surface: "home",
      resourceKey: "global",
      expectedRevision: 0,
      payload: {
        ...baseline!.payload,
        hero: { ...baseline!.payload.hero, supportingText: "A revised in-place campaign caption." },
        evidence: [{ label: "Internal study note", source: "controlled document", privateAssetKey: "private-evidence/never-public.webp" }],
      },
    });
    expect(saved.revision).toBe(1);
    expect(await publicCaller.publicSurface({ surface: "home", resourceKey: "global" })).toBeNull();

    await admin.requestReview({ surface: "home", resourceKey: "global", expectedRevision: 1 });
    await ownerCaller.publish({ surface: "home", resourceKey: "global", expectedRevision: 1 });
    const published = await publicCaller.publicSurface({ surface: "home", resourceKey: "global" });
    expect(published?.hero?.supportingText).toBe("A revised in-place campaign caption.");
    expect(published?.evidence).toEqual([{ label: "Internal study note", source: "controlled document", note: null }]);
    expect(JSON.stringify(published)).not.toContain("private-evidence/");

    const laterDraft = await ownerCaller.saveDraft({
      surface: "home", resourceKey: "global", expectedRevision: 1,
      payload: { ...saved.payload, hero: { ...saved.payload.hero, supportingText: "Unpublished replacement caption." } },
    });
    expect(laterDraft.status).toBe("draft");
    const stillPublished = await publicCaller.publicSurface({ surface: "home", resourceKey: "global" });
    expect(stillPublished?.revision).toBe(1);
    expect(stillPublished?.hero?.supportingText).toBe("A revised in-place campaign caption.");
  });

  it("enforces optimistic locking and keeps durable revision snapshots", async () => {
    const caller = appRouter.createCaller(ownerContext).contentWorkspace;
    const baseline = await caller.get({ surface: "home", resourceKey: "global" });
    await caller.saveDraft({ surface: "home", resourceKey: "global", expectedRevision: 0, payload: baseline!.payload });
    await expect(caller.saveDraft({ surface: "home", resourceKey: "global", expectedRevision: 0, payload: baseline!.payload })).rejects.toMatchObject({ code: "CONFLICT" });
    const versions = await caller.revisions({ surface: "home", resourceKey: "global" });
    expect(versions).toHaveLength(1);
    expect(versions[0]?.revision).toBe(1);
  });

  it("persists and reloads a full product edit, then publishes only approved public evidence", async () => {
    const editorCaller = appRouter.createCaller(editorContext).contentWorkspace;
    const ownerCaller = appRouter.createCaller(ownerContext).contentWorkspace;
    const publicCaller = appRouter.createCaller(publicContext).contentWorkspace;
    const baseline = await editorCaller.get({ surface: "product", resourceKey: "neurovectrix-core" });
    expect(baseline?.payload.product?.gallery[0]?.url).toMatch(/^\/manus-storage\//);
    expect(baseline?.payload.product?.directions.length).toBeGreaterThan(0);
    expect(baseline?.payload.product?.ingredients).toBeTruthy();
    expect(baseline?.payload.product?.faqs.length).toBeGreaterThan(0);
    const draftProduct = {
      ...baseline!.payload.product!,
      gallery: [{ url: "/manus-storage/content-public/core-gallery.webp", alt: "Persisted Core airless pump", caption: "Persisted gallery caption" }],
      directions: ["Persisted direction one.", "Persisted direction two."],
      ingredients: "Aqua, Glycerin, Betaine",
      suitability: "Persisted suitability guidance.",
      durationEstimate: "Approximately six weeks when used as directed.",
      faqs: [{ question: "Persisted product FAQ?", answer: "Persisted FAQ answer." }],
      evidence: [{ id: "beta-01", scope: "customer-beta" as const, beforeImageUrl: "/manus-storage/content-public/before.webp", afterImageUrl: "/manus-storage/content-public/after.webp", beforeAlt: "Persisted before image", afterAlt: "Persisted after image", caption: "Persisted approved evidence caption.", source: "Internal consented beta record", timeframe: "14 days", reviewStatus: "draft" as const, privateEvidenceKey: "private-evidence/original.webp" }],
    };
    const saved = await editorCaller.saveDraft({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: 0, payload: { ...baseline!.payload, product: draftProduct } });
    await expect(ownerCaller.publish({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: saved.revision })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(editorCaller.saveDraft({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: saved.revision, payload: { ...saved.payload, product: { ...draftProduct, evidence: [{ ...draftProduct.evidence[0], reviewStatus: "approved" }] } } })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const approved = await ownerCaller.saveDraft({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: saved.revision, payload: { ...saved.payload, product: { ...draftProduct, evidence: [{ ...draftProduct.evidence[0], reviewStatus: "approved" }] } } });
    const reloaded = await ownerCaller.get({ surface: "product", resourceKey: "neurovectrix-core" });
    expect(reloaded?.payload.product).toMatchObject({
      gallery: [{ alt: "Persisted Core airless pump", caption: "Persisted gallery caption" }],
      directions: ["Persisted direction one.", "Persisted direction two."],
      ingredients: "Aqua, Glycerin, Betaine",
      suitability: "Persisted suitability guidance.",
      durationEstimate: "Approximately six weeks when used as directed.",
      faqs: [{ question: "Persisted product FAQ?", answer: "Persisted FAQ answer." }],
      evidence: [{ caption: "Persisted approved evidence caption.", beforeAlt: "Persisted before image", afterAlt: "Persisted after image" }],
    });
    // Approved customer imagery cannot be published until alteration and consent are declared.
    await expect(ownerCaller.publish({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: approved.revision })).rejects.toThrow(/Declare whether/);
    const declaredRetouched = await ownerCaller.saveDraft({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: approved.revision, payload: { ...approved.payload, product: { ...approved.payload.product!, evidence: [{ ...approved.payload.product!.evidence[0], imageAlteration: "retouched", consentConfirmed: true }] } } });
    await expect(ownerCaller.publish({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: declaredRetouched.revision })).rejects.toThrow(/must be unretouched/);
    const declaredNoConsent = await ownerCaller.saveDraft({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: declaredRetouched.revision, payload: { ...declaredRetouched.payload, product: { ...declaredRetouched.payload.product!, evidence: [{ ...declaredRetouched.payload.product!.evidence[0], imageAlteration: "unretouched", consentConfirmed: false }] } } });
    await expect(ownerCaller.publish({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: declaredNoConsent.revision })).rejects.toThrow(/written consent/);
    const declared = await ownerCaller.saveDraft({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: declaredNoConsent.revision, payload: { ...declaredNoConsent.payload, product: { ...declaredNoConsent.payload.product!, evidence: [{ ...declaredNoConsent.payload.product!.evidence[0], imageAlteration: "unretouched", consentConfirmed: true }] } } });
    await ownerCaller.publish({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: declared.revision });
    const published = await publicCaller.publicSurface({ surface: "product", resourceKey: "neurovectrix-core" });
    expect(published?.product).toMatchObject({
      gallery: [{ alt: "Persisted Core airless pump", caption: "Persisted gallery caption" }],
      directions: ["Persisted direction one.", "Persisted direction two."],
      ingredients: "Aqua, Glycerin, Betaine",
      suitability: "Persisted suitability guidance.",
      durationEstimate: "Approximately six weeks when used as directed.",
      faqs: [{ question: "Persisted product FAQ?", answer: "Persisted FAQ answer." }],
      evidence: [{ caption: "Persisted approved evidence caption.", beforeAlt: "Persisted before image", afterAlt: "Persisted after image" }],
    });
    expect(published?.product?.evidence).toHaveLength(1);
    expect(JSON.stringify(published?.product?.evidence)).not.toContain("private-evidence/");

    // R4-4: replacing an approved image returns the entry to review, even for the owner, and it cannot be
    // published until approved again; the public surface keeps the previously published images meanwhile.
    const current = await ownerCaller.get({ surface: "product", resourceKey: "neurovectrix-core" });
    const replacedEntry = { ...current!.payload.product!.evidence[0], afterImageUrl: "/manus-storage/content-public/after-replacement.webp", reviewStatus: "approved" as const };
    const replaced = await ownerCaller.saveDraft({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: current!.revision, payload: { ...current!.payload, product: { ...current!.payload.product!, evidence: [replacedEntry] } } });
    expect(replaced.payload.product!.evidence[0].reviewStatus).toBe("review");
    await expect(ownerCaller.publish({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: replaced.revision })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const stillPublic = await publicCaller.publicSurface({ surface: "product", resourceKey: "neurovectrix-core" });
    expect(JSON.stringify(stillPublic?.product?.evidence)).not.toContain("after-replacement");
    const reapproved = await ownerCaller.saveDraft({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: replaced.revision, payload: { ...replaced.payload, product: { ...replaced.payload.product!, evidence: [{ ...replaced.payload.product!.evidence[0], reviewStatus: "approved" }] } } });
    expect(reapproved.payload.product!.evidence[0].reviewStatus).toBe("approved");
    await ownerCaller.publish({ surface: "product", resourceKey: "neurovectrix-core", expectedRevision: reapproved.revision });
    expect(JSON.stringify((await publicCaller.publicSurface({ surface: "product", resourceKey: "neurovectrix-core" }))?.product?.evidence)).toContain("after-replacement");
  });

  it("blocks workspace records from generic public, policy, and site-settings paths", async () => {
    const caller = appRouter.createCaller(ownerContext).contentWorkspace;
    const baseline = await caller.get({ surface: "home", resourceKey: "global" });
    await caller.saveDraft({ surface: "home", resourceKey: "global", expectedRevision: 0, payload: baseline!.payload });

    const publicPolicy = contentRouter.createCaller(publicContext);
    const genericAdminPolicy = contentRouter.createCaller(ownerContext);
    const genericSettings = siteSettingsRouter.createCaller(ownerContext);
    expect(await publicPolicy.policyBySlug({ slug: "cw_home_global" })).toBeNull();
    expect((await genericAdminPolicy.policyAdminList()).map(row => row.slug)).not.toContain("cw_home_global");
    await expect(genericAdminPolicy.policySave({ slug: "cw_home_global", title: "blocked", contentHtml: "<p>blocked</p>" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(genericSettings.set({ key: "cw_home_global", value: "blocked" })).rejects.toThrow(/Reserved content workspace keys/i);
    // Public settings expose only registered public keys (with defaults), never workspace records.
    const publicSettings = await siteSettingsRouter.createCaller(publicContext).getAll();
    expect(publicSettings).not.toHaveProperty("cw_home_global");
    const { SITE_SETTINGS } = await import("../shared/siteSettingsRegistry");
    const allowed = new Set(SITE_SETTINGS.filter(s => s.public).map(s => s.key));
    expect(Object.keys(publicSettings).every(k => allowed.has(k))).toBe(true);
  });

  it("loads the current returns wording as a policy baseline and publishes one replacement body", async () => {
    const ownerCaller = appRouter.createCaller(ownerContext).contentWorkspace;
    const publicCaller = appRouter.createCaller(publicContext).contentWorkspace;
    const baseline = await ownerCaller.get({ surface: "policy", resourceKey: "returns" });
    expect(baseline?.payload.title).toBe("Returns & Refund Policy");
    expect(baseline?.payload.bodyHtml).toContain("Australian Consumer Law");
    const saved = await ownerCaller.saveDraft({ surface: "policy", resourceKey: "returns", expectedRevision: 0, payload: { ...baseline!.payload, bodyHtml: "<h2>Returns &amp; Refund Policy</h2><p>Updated policy fixture body.</p>" } });
    await ownerCaller.publish({ surface: "policy", resourceKey: "returns", expectedRevision: saved.revision });
    const publicBody = await publicCaller.publicSurface({ surface: "policy", resourceKey: "returns" });
    expect(publicBody?.bodyHtml).toContain("Updated policy fixture body.");
  });

  it("refuses prohibited claims anywhere on a marketing surface, and never publishes or serves Phase 2 product content", async () => {
    const ownerCaller = appRouter.createCaller(ownerContext).contentWorkspace;
    const publicCaller = appRouter.createCaller(publicContext).contentWorkspace;
    const home = await ownerCaller.get({ surface: "home", resourceKey: "global" });
    const claim = await ownerCaller.saveDraft({ surface: "home", resourceKey: "global", expectedRevision: 0, payload: { ...home!.payload, hero: { ...home!.payload.hero!, headline: "The Botox alternative in a bottle" } } });
    await expect(ownerCaller.publish({ surface: "home", resourceKey: "global", expectedRevision: claim.revision })).rejects.toThrow(/cannot include/);
    const body = await ownerCaller.saveDraft({ surface: "home", resourceKey: "global", expectedRevision: claim.revision, payload: { ...home!.payload, bodyHtml: "<p>Clinically proven results.</p>" } });
    await expect(ownerCaller.publish({ surface: "home", resourceKey: "global", expectedRevision: body.revision })).rejects.toThrow(/cannot include/);
    expect(await publicCaller.publicSurface({ surface: "home", resourceKey: "global" })).toBeNull();

    const db = await getDb();
    const { products } = await import("../drizzle/schema");
    const { eq } = await import("drizzle-orm");
    await db!.delete(products).where(eq(products.slug, "phase-two-content-fixture"));
    await db!.insert(products).values({ slug: "phase-two-content-fixture", name: "Phase Two Fixture", price: "100.00", stockQty: 1, status: "live", available: false, phase: 2, description: "Synthetic unpublished description." });
    try {
      const draft = await ownerCaller.get({ surface: "product", resourceKey: "phase-two-content-fixture" });
      const saved = await ownerCaller.saveDraft({ surface: "product", resourceKey: "phase-two-content-fixture", expectedRevision: 0, payload: draft!.payload });
      await expect(ownerCaller.publish({ surface: "product", resourceKey: "phase-two-content-fixture", expectedRevision: saved.revision })).rejects.toThrow(/not published on the storefront/);
      expect(await publicCaller.publicSurface({ surface: "product", resourceKey: "phase-two-content-fixture" })).toBeNull();
    } finally {
      await db!.delete(products).where(eq(products.slug, "phase-two-content-fixture"));
    }
  });

  it("denies the private evidence prefix before any storage-provider request", async () => {
    const app = express();
    registerStorageProxy(app);
    const server = await new Promise<ReturnType<typeof app.listen>>(resolve => {
      const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
    });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Test server did not bind a port");
    try {
      const response = await fetch(`http://127.0.0.1:${address.port}/manus-storage/private-evidence/original.webp`);
      expect(response.status).toBe(404);
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });

  afterAll(async () => {
    const db = await getDb();
    if (db) {
      await db.delete(adminActionLog);
      await db.delete(policyPages);
      await db.delete(siteSettings);
    }
  });
});
