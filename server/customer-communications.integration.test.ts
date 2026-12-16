import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Destructive setup is permitted ONLY in this explicitly named loopback database.
const url = process.env.COMMS_TEST_DATABASE_URL;
if (url) {
  const parsed = new URL(url);
  if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || parsed.pathname !== "/reni_comms") {
    throw new Error("Communications integration tests require the isolated local reni_comms database");
  }
  process.env.DATABASE_URL = url;
}
const suite = url ? describe : describe.skip;

// No real email can be sent: the provider is replaced by a recorder.
const sent: Array<{ to: string; subject: string; text: string; idempotencyKey?: string; purpose?: string }> = [];
let providerConfigured = true;
let accept: (to: string) => boolean = () => true;
let crashAfterSend = false;
vi.mock("./email", async original => ({
  ...(await original<typeof import("./email")>()),
  isEmailConfigured: () => providerConfigured,
  sendEmail: vi.fn(async (args: { to: string; subject: string; text: string; idempotencyKey?: string; purpose?: string }) => {
    if (!accept(args.to)) return false;
    sent.push(args);
    // Simulates the process dying after the provider accepted the message but before the row was committed.
    if (crashAfterSend) throw new Error("process terminated after provider acceptance");
    return true;
  }),
}));
vi.mock("./_core/notification", () => ({ notifyOwner: vi.fn(async () => true) }));

suite("customer communications (real database, recorded provider)", () => {
  let worker: typeof import("./commerce/worker");
  let enq: typeof import("./contact/enquiries");
  let settings: typeof import("./content/siteSettingsRouter");
  let registry: typeof import("../shared/siteSettingsRegistry");
  let store: typeof import("./content/siteSettingsStore");
  let db: typeof import("./db");
  let schema: typeof import("../drizzle/schema");
  const conn = async () => (await db.getDb())!;
  const outbox = async () => (await conn()).select().from(schema.commerceOutbox);
  const row = async (id: string) => (await outbox()).find(r => r.id === id)!;

  beforeAll(async () => {
    db = await import("./db");
    schema = await import("../drizzle/schema");
    worker = await import("./commerce/worker");
    enq = await import("./contact/enquiries");
    settings = await import("./content/siteSettingsRouter");
    registry = await import("../shared/siteSettingsRegistry");
    store = await import("./content/siteSettingsStore");
  });
  beforeEach(async () => {
    const c = await conn();
    await c.delete(schema.commerceOutbox);
    await c.delete(schema.contactMessages);
    await c.delete(schema.siteSettings);
    await c.delete(schema.emailSuppressions);
    sent.length = 0;
    providerConfigured = true;
    accept = () => true;
    crashAfterSend = false;
  });
  afterAll(async () => {
    const c = await db.getDb();
    if (c) for (const t of [schema.commerceOutbox, schema.contactMessages, schema.siteSettings, schema.emailSuppressions]) await c.delete(t);
  });

  const ship = (n: number, email = "buyer@example.test") =>
    worker.enqueueCustomerEmail(`shipped:${n}`, "order_shipped", { email, orderNumber: `RC-${n}`, trackingNumber: "TRK1" });

  it("queues each business event once (deterministic id)", async () => {
    expect(await ship(1)).toBe(true);
    expect(await ship(1)).toBe(false);
    expect(await outbox()).toHaveLength(1);
  });

  it("delivers and records state; a second drain does not resend", async () => {
    await ship(2);
    const r = await worker.drainCommerceOutbox();
    expect(r.delivered).toBe(1);
    const saved = await row("shipped:2");
    expect(saved.status).toBe("delivered");
    expect(saved.deliveredAt).toBeTruthy();
    expect(saved.attempts).toBe(1);
    await worker.drainCommerceOutbox();
    expect(sent).toHaveLength(1);
    expect(sent[0].idempotencyKey).toBe("shipped:2");
  });

  it("restart after a crash mid-delivery retries with the same provider idempotency key (no duplicate email)", async () => {
    await ship(20);
    crashAfterSend = true;
    const first = await worker.drainCommerceOutbox();
    expect(first.delivered).toBe(0);
    const afterCrash = await row("shipped:20");
    expect(afterCrash.status).toBe("pending");
    expect(afterCrash.deliveredAt).toBeNull();
    // "Restart": a fresh drain once the row is due again.
    crashAfterSend = false;
    await (await conn()).update(schema.commerceOutbox).set({ nextAttemptAt: null });
    const second = await worker.drainCommerceOutbox();
    expect(second.delivered).toBe(1);
    expect((await row("shipped:20")).status).toBe("delivered");
    // Two provider calls, one key: Resend de-duplicates by Idempotency-Key, so the customer receives one email.
    expect(sent.map(m => m.idempotencyKey)).toEqual(["shipped:20", "shipped:20"]);
  });

  it("rows delivered by pre-0034 code during a rollback window are marked delivered and never re-sent", async () => {
    await ship(21);
    await (await conn()).update(schema.commerceOutbox).set({ deliveredAt: new Date(), status: "pending" });
    const r = await worker.drainCommerceOutbox();
    expect(r.examined).toBe(0);
    expect(sent).toHaveLength(0);
    expect((await row("shipped:21")).status).toBe("delivered");
  });

  it("a provider rejection backs off with the error recorded, then fails after the attempt limit; staff can retry", async () => {
    accept = () => false;
    await ship(3);
    await worker.drainCommerceOutbox();
    let saved = await row("shipped:3");
    expect(saved.status).toBe("pending");
    expect(saved.attempts).toBe(1);
    expect(saved.lastError).toContain("did not accept");
    expect(saved.nextAttemptAt!.getTime()).toBeGreaterThan(Date.now());
    // Not due yet: an immediate drain does not hammer the provider.
    expect((await worker.drainCommerceOutbox()).examined).toBe(0);
    for (let i = 2; i <= worker.OUTBOX_MAX_ATTEMPTS; i++) {
      await (await conn()).update(schema.commerceOutbox).set({ nextAttemptAt: null });
      await worker.drainCommerceOutbox();
    }
    saved = await row("shipped:3");
    expect(saved.status).toBe("failed");
    expect(saved.attempts).toBe(worker.OUTBOX_MAX_ATTEMPTS);
    const overview = await worker.outboxOverview();
    expect(overview.counts.failed).toBe(1);
    expect(overview.attention.map(a => a.id)).toContain("shipped:3");
    accept = () => true;
    expect(await worker.retryOutboxEmail("shipped:3")).toBe(true);
    await worker.drainCommerceOutbox();
    expect((await row("shipped:3")).status).toBe("delivered");
    expect(await worker.retryOutboxEmail("shipped:3")).toBe(false); // delivered rows cannot be re-sent
  });

  it("failing addresses cannot starve newer emails (previous head-of-line blocking)", async () => {
    accept = to => to !== "dead@example.test";
    for (let i = 0; i < worker.OUTBOX_BATCH + 5; i++) await ship(1000 + i, "dead@example.test");
    await new Promise(r => setTimeout(r, 1100)); // distinct createdAt (second precision)
    await ship(9999, "live@example.test");
    await worker.drainCommerceOutbox();
    await worker.drainCommerceOutbox();
    expect((await row("shipped:9999")).status).toBe("delivered");
  });

  it("a suppressed (bounced/complained) recipient is not emailed and is marked blocked", async () => {
    await (await conn()).insert(schema.emailSuppressions).values({ email: "bounced@example.test", reason: "hard_bounce" });
    await ship(4, "bounced@example.test");
    const r = await worker.drainCommerceOutbox();
    expect(r.suppressed).toBe(1);
    expect(sent).toHaveLength(0);
    expect((await row("shipped:4")).status).toBe("suppressed");
  });

  it("with no provider configured, emails wait without using up attempts", async () => {
    providerConfigured = false;
    await ship(5);
    const r = await worker.drainCommerceOutbox();
    expect(r.providerUnavailable).toBe(true);
    const saved = await row("shipped:5");
    expect(saved.status).toBe("pending");
    expect(saved.attempts).toBe(0);
    expect(saved.lastError).toContain("not configured");
  });

  describe("site settings persistence", () => {
    it("saves on an empty (never seeded) table and reads back after reload", async () => {
      await settings.saveSettings([{ key: "footer_tagline", value: "  Considered skincare.  " }, { key: "business_abn", value: "12 345 678 901" }]);
      const stored = await store.readStoredSettings();
      expect(stored.footer_tagline).toBe("Considered skincare.");
      const pub = registry.publicSettings(stored);
      expect(pub.footer_tagline).toBe("Considered skincare.");
      expect(pub.business_abn).toBe("12 345 678 901");
      // Update path (row now exists).
      await settings.saveSettings([{ key: "footer_tagline", value: "Changed." }]);
      expect((await store.readStoredSettings()).footer_tagline).toBe("Changed.");
    });

    it("rejects unknown keys instead of reporting a silent success, and a bulk save is all-or-nothing", async () => {
      await expect(settings.saveSettings([{ key: "footer_tagline", value: "A" }, { key: "not_a_setting", value: "x" }])).rejects.toThrow("Unknown setting");
      expect(await store.readStoredSettings()).toEqual({});
    });

    it("licence numbers are private until the public switch is on; certification records are never public", async () => {
      await settings.saveSettings([
        { key: "licence_numbers", value: "Licence 0001 (synthetic)" },
        { key: "certifications_private", value: "Synthetic private record" },
      ]);
      let pub = registry.publicSettings(await store.readStoredSettings());
      expect(pub.licence_numbers).toBeUndefined();
      expect(pub.certifications_private).toBeUndefined();
      await settings.saveSettings([{ key: "licence_numbers_public", value: "true" }]);
      pub = registry.publicSettings(await store.readStoredSettings());
      expect(pub.licence_numbers).toBe("Licence 0001 (synthetic)");
      expect(pub.certifications_private).toBeUndefined();
    });

    it("a cleared social link stays cleared (hides the icon) rather than reverting to the default", async () => {
      await settings.saveSettings([{ key: "social_instagram", value: "" }]);
      expect(registry.publicSettings(await store.readStoredSettings()).social_instagram).toBe("");
    });
  });

  describe("enquiry acknowledgement (admin switch, default off)", () => {
    const input = { name: "Synthetic Customer", email: "enquirer@example.test", subject: "Routine", message: "Which serum first?" };

    it("is not queued while the switch is off (default)", async () => {
      const r = await enq.submitEnquiry(input, async () => true);
      expect(r.acknowledgement).toBe("disabled");
      expect(await outbox()).toHaveLength(0);
    });

    it("when switched on: queued once per enquiry, carries the reference, and does not claim the enquiry was reviewed", async () => {
      await settings.saveSettings([{ key: "enquiry_ack_email_enabled", value: "true" }]);
      const a = await enq.submitEnquiry({ ...input, requestId: "ack-req-0001" }, async () => true);
      const b = await enq.submitEnquiry({ ...input, requestId: "ack-req-0001" }, async () => true);
      expect(a.acknowledgement).toBe("queued");
      expect(b.duplicate).toBe(true);
      const rows = await outbox();
      expect(rows.map(r => r.id)).toEqual([`enquiry_ack:${a.id}`]);
      // submitEnquiry also starts a background drain; whichever drain claims the row sends it.
      // Wait for delivery, then drain again to prove it is never sent twice.
      await worker.drainCommerceOutbox();
      await vi.waitFor(async () => expect((await row(`enquiry_ack:${a.id}`)).status).toBe("delivered"), { timeout: 5000 });
      await worker.drainCommerceOutbox();
      expect(sent).toHaveLength(1);
      expect(sent[0].subject).toContain(a.reference);
      expect(sent[0].text).toContain(a.reference);
      expect(sent[0].text).toContain("does not mean your enquiry has been reviewed");
      expect(sent[0].text).not.toMatch(/we have reviewed|our team has read/i);
    });

    it("a queue failure never fails the saved enquiry", async () => {
      await settings.saveSettings([{ key: "enquiry_ack_email_enabled", value: "true" }]);
      const { sql } = await import("drizzle-orm");
      // Real failure: the queue table is unavailable while the enquiry is submitted.
      await (await conn()).execute(sql`RENAME TABLE commerceOutbox TO commerceOutbox_offline`);
      let r;
      try {
        r = await enq.submitEnquiry(input, async () => true);
      } finally {
        await (await conn()).execute(sql`RENAME TABLE commerceOutbox_offline TO commerceOutbox`);
      }
      expect(r.acknowledgement).toBe("failed");
      expect(r.reference).toMatch(/^RC-ENQ-/);
      expect((await (await conn()).select().from(schema.contactMessages))).toHaveLength(1);
    });
  });

  describe("retention emails", () => {
    const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);
    beforeEach(async () => {
      const c = await conn();
      await c.delete(schema.orderItems);
      await c.delete(schema.orders);
      await c.delete(schema.customers);
      await c.delete(schema.abandonedCarts);
    });

    it("sends one reorder reminder per order, not one per daily run across the 60–75 day window", async () => {
      const heartbeat = await import("./heartbeat");
      const c = await conn();
      await c.insert(schema.customers).values({ email: "repeat@example.test", firstName: "Synthetic", acceptsMarketing: true } as any);
      const [o] = await c.insert(schema.orders).values({ orderNumber: "RC-RE-1", customerEmail: "repeat@example.test", subtotal: "295.00", total: "295.00", paymentStatus: "paid", createdAt: daysAgo(61) } as any).$returningId();
      await c.insert(schema.orderItems).values({ orderId: o.id, productName: "RECEPTORLIFT", productSlug: "receptorlift", quantity: 1, price: "295.00", lineTotal: "295.00" } as any);
      const day1 = await heartbeat.runReorderReminders();
      const day2 = await heartbeat.runReorderReminders();
      const day3 = await heartbeat.runReorderReminders();
      expect([day1.sent, day2.sent, day3.sent]).toEqual([1, 0, 0]);
      const reminders = sent.filter(m => m.to === "repeat@example.test");
      expect(reminders).toHaveLength(1);
      expect(reminders[0].purpose).toBe("marketing");
      expect(reminders[0].idempotencyKey).toBe(`reorder-${o.id}`);
    });

    it("asks for a review only on a paid, shipped order, never on one refunded since dispatch", async () => {
      const heartbeat = await import("./heartbeat");
      const c = await conn();
      for (const [orderNumber, email, paymentStatus] of [["RC-RV-1", "kept@example.test", "paid"], ["RC-RV-2", "refunded@example.test", "refunded"]] as const) {
        await c.insert(schema.customers).values({ email, firstName: "Synthetic", acceptsMarketing: true } as any);
        const [o] = await c.insert(schema.orders).values({ orderNumber, customerEmail: email, subtotal: "295.00", total: "295.00", paymentStatus, status: paymentStatus === "paid" ? "shipped" : "refunded", trackingNumber: "SYN" + orderNumber, dispatchedAt: daysAgo(22) } as any).$returningId();
        await c.insert(schema.orderItems).values({ orderId: o.id, productName: "RECEPTORLIFT", productSlug: "receptorlift", quantity: 1, price: "295.00", lineTotal: "295.00" } as any);
      }
      await heartbeat.runReviewPromptEmails();
      expect(sent.filter(m => m.to === "kept@example.test")).toHaveLength(1);
      expect(sent.filter(m => m.to === "refunded@example.test")).toHaveLength(0);
    });

    it("abandoned-cart stage reminders go through the marketing path (suppression check and unsubscribe link)", async () => {
      const cart = await import("./cart/router");
      const c = await conn();
      await c.insert(schema.abandonedCarts).values({ email: "cart@example.test", items: [{ name: "DERMASHIELD", qty: 1 }], acceptsMarketing: true, remindersSent: 0, recovered: false, createdAt: daysAgo(1) } as any);
      const r = await cart.sendCartReminders(1);
      expect(r.sent).toBe(1);
      const m = sent.find(x => x.to === "cart@example.test")!;
      expect(m.purpose).toBe("marketing");
      expect(m.idempotencyKey).toMatch(/^cart-stage-\d+-1$/);
      expect(await cart.sendCartReminders(1)).toMatchObject({ sent: 0 });
    });
  });
});
