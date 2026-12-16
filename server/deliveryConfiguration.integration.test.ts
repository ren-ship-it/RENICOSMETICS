import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { adminActionLog, siteSettings } from "../drizzle/schema";

const testUrl = process.env.DELIVERY_TEST_DATABASE_URL;
if (testUrl) process.env.DATABASE_URL = testUrl;
const integration = testUrl ? describe : describe.skip;

integration("delivery configuration persistence and access boundaries", async () => {
  const [{ getDb }, { appRouter }, { siteSettingsRouter }] = await Promise.all([
    import("./db"),
    import("./routers"),
    import("./content/siteSettingsRouter"),
  ]);
  const owner = { id: 8101, email: "owner.delivery-test@example.invalid", name: "Delivery owner", role: "admin", staffRole: "owner", mfaEnabled: false } as any;
  const operationsManager = { ...owner, id: 8102, email: "operations.delivery-test@example.invalid", staffRole: "operations_manager" } as any;
  const ownerContext = { user: owner, adminAuthenticatedAt: Date.now() } as any;
  const operationsContext = { user: operationsManager, adminAuthenticatedAt: Date.now() } as any;
  const publicContext = {} as any;

  beforeEach(async () => {
    const db = await getDb();
    if (!db) throw new Error("Isolated delivery database unavailable");
    await db.delete(adminActionLog);
    await db.delete(siteSettings);
  });

  it("persists a validated owner change, reloads it publicly, logs it, and blocks legacy overwrite paths", async () => {
    const ownerCaller = appRouter.createCaller(ownerContext).deliveryConfiguration;
    const publicCaller = appRouter.createCaller(publicContext).deliveryConfiguration;
    const baseline = await ownerCaller.adminGet();
    const saved = await ownerCaller.update({
      ...baseline,
      shipping: { ...baseline.shipping, freeDomesticThresholdCents: 25_000, domesticFeeCents: 995, internationalFeeCents: 1995, thresholdInclusive: true },
      support: { ...baseline.support, dispatchBusinessDays: 1, dispatchPostcode: "3076", domesticTransitEstimate: "Estimated carrier transit: 2–6 business days." },
      packaging: { ...baseline.packaging, capacityMaxItems: 4, overCapacityHandling: "unavailable_quote" },
      gift: { ...baseline.gift, enabled: true, thresholdCents: 25_000, quantityCap: 1 },
    });
    expect(saved.shipping.freeDomesticThresholdCents).toBe(25_000);
    expect((await ownerCaller.adminGet()).gift.thresholdCents).toBe(25_000);
    const publicConfig = await publicCaller.publicConfig();
    expect(publicConfig).toMatchObject({ shipping: { domesticFeeCents: 995, internationalFeeCents: 1995, freeDomesticThresholdCents: 25_000 }, gift: { enabled: true, thresholdCents: 25_000, quantityCap: 1 } });
    expect((publicConfig as any).packaging).toBeUndefined();
    // Only the parcel item limit is public (checkout warns before details); weights and box details are not.
    expect(publicConfig.parcelLimit).toEqual({ maxItems: saved.packaging.capacityMaxItems, overCapacity: saved.packaging.overCapacityHandling });
    expect(JSON.stringify(publicConfig)).not.toMatch(/grams|boxTare|productWeights/i);
    const db = await getDb();
    expect((await db!.select().from(adminActionLog)).some(entry => entry.action === "delivery.configuration_updated")).toBe(true);
    await expect(siteSettingsRouter.createCaller(ownerContext).set({ key: "complimentary_gift_policy", value: "{}" })).rejects.toThrow(/Shipping & Packaging/i);
  });

  it("rejects non-owner writes while permitting scoped operations read access", async () => {
    const ownerCaller = appRouter.createCaller(ownerContext).deliveryConfiguration;
    const operationsCaller = appRouter.createCaller(operationsContext).deliveryConfiguration;
    const baseline = await ownerCaller.adminGet();
    await expect(operationsCaller.adminGet()).resolves.toMatchObject({ shipping: { freeDomesticThresholdCents: 25_000 } });
    await expect(operationsCaller.update(baseline)).rejects.toThrow(/permission/i);
  });

  afterAll(async () => {
    const db = await getDb();
    if (db) { await db.delete(adminActionLog); await db.delete(siteSettings); }
  });
});
