import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Destructive setup is permitted ONLY in this explicitly named loopback database.
const url = process.env.ENQUIRY_TEST_DATABASE_URL;
if (url) {
  const parsed = new URL(url);
  if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || parsed.pathname !== "/reni_contact_enquiries") {
    throw new Error("Enquiry integration tests require the isolated local reni_contact_enquiries database");
  }
  process.env.DATABASE_URL = url;
}
const suite = url ? describe : describe.skip;

suite("customer enquiries: saved is separate from notified (real database)", () => {
  let enq: typeof import("./contact/enquiries");
  let db: typeof import("./db");
  let schema: typeof import("../drizzle/schema");
  const input = { name: "Test Customer", email: "customer@example.test", subject: "Order", message: "Where is my order?" };
  const rows = async () => (await (await db.getDb())!.select().from(schema.contactMessages));

  beforeAll(async () => {
    enq = await import("./contact/enquiries");
    db = await import("./db");
    schema = await import("../drizzle/schema");
  });
  beforeEach(async () => { await (await db.getDb())!.delete(schema.contactMessages); });
  afterAll(async () => { await (await db.getDb())?.delete(schema.contactMessages); });

  it("a notification outage does NOT fail the enquiry; status is failed with the error recorded", async () => {
    const notify = vi.fn().mockRejectedValue(new Error("Notification service URL is not configured."));
    const r = await enq.submitEnquiry(input, notify);
    expect(r.reference).toMatch(/^RC-ENQ-\d{6}$/);
    expect(r.notification).toBe("failed");
    const [row] = await rows();
    expect(row.notificationStatus).toBe("failed");
    expect(row.notificationAttempts).toBe(1);
    expect(row.notificationError).toContain("not configured");
  });

  it("a channel that declines (false) is recorded as failed, not sent", async () => {
    const r = await enq.submitEnquiry(input, async () => false);
    expect(r.notification).toBe("failed");
  });

  it("success is recorded as sent with a timestamp", async () => {
    const r = await enq.submitEnquiry(input, async () => true);
    expect(r.notification).toBe("sent");
    const [row] = await rows();
    expect(row.notificationStatus).toBe("sent");
    expect(row.notifiedAt).toBeTruthy();
  });

  it("the same requestId returns the same enquiry and does not notify again (lost response / retry)", async () => {
    const notify = vi.fn().mockResolvedValue(true);
    const a = await enq.submitEnquiry({ ...input, requestId: "req-abcdef123456" }, notify);
    const b = await enq.submitEnquiry({ ...input, requestId: "req-abcdef123456" }, notify);
    expect(b.duplicate).toBe(true);
    expect(b.id).toBe(a.id);
    expect(await rows()).toHaveLength(1);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it("concurrent submissions with one requestId create exactly one row", async () => {
    const notify = vi.fn().mockResolvedValue(true);
    const results = await Promise.all(Array.from({ length: 8 }, () => enq.submitEnquiry({ ...input, requestId: "req-concurrent-000001" }, notify)));
    expect(new Set(results.map(r => r.id)).size).toBe(1);
    expect(await rows()).toHaveLength(1);
  });

  it("different requestIds are different enquiries; a malformed requestId is ignored, not trusted", async () => {
    await enq.submitEnquiry({ ...input, requestId: "req-one-00000001" }, async () => true);
    await enq.submitEnquiry({ ...input, requestId: "req-two-00000002" }, async () => true);
    await enq.submitEnquiry({ ...input, requestId: "bad id!" }, async () => true);
    await enq.submitEnquiry({ ...input, requestId: "bad id!" }, async () => true);
    expect(await rows()).toHaveLength(4);
  });

  it("retry job re-notifies failed enquiries within the attempt limit and skips legacy 'unknown' rows", async () => {
    const conn = (await db.getDb())!;
    await enq.submitEnquiry(input, async () => { throw new Error("offline"); });
    await conn.insert(schema.contactMessages).values({ name: "Old", email: "old@example.test", message: "historic", notificationStatus: "unknown" });
    await conn.update(schema.contactMessages).set({ createdAt: new Date(Date.now() - 3_600_000) });
    const notify = vi.fn().mockResolvedValue(true);
    const summary = await enq.retryPendingEnquiryNotifications(notify, 0);
    expect(summary).toEqual({ examined: 1, sent: 1, failed: 0 });
    expect(notify).toHaveBeenCalledTimes(1);
    const all = await rows();
    expect(all.find(r => r.email === "old@example.test")!.notificationStatus).toBe("unknown");
    expect(all.find(r => r.email === "customer@example.test")!.notificationStatus).toBe("sent");
  });

  it("stops retrying after the maximum attempts", async () => {
    const conn = (await db.getDb())!;
    await enq.submitEnquiry(input, async () => false);
    await conn.update(schema.contactMessages).set({ notificationAttempts: enq.MAX_NOTIFICATION_ATTEMPTS, createdAt: new Date(Date.now() - 3_600_000) });
    const summary = await enq.retryPendingEnquiryNotifications(async () => true, 0);
    expect(summary.examined).toBe(0);
  });
});
