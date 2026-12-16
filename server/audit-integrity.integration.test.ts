import express from "express";
import {createServer} from "node:http";
import {registerResendWebhook} from "./email/webhook";
import {adminCredentialVersion} from "./auth/credential";
import {ingestDeliveryEvent,deliverySuppressed} from "./email/webhook";
import {STAFF_ACTIONS,staffActionAllowed} from "./staffPolicy";
import {emailDeliveryEvents,emailSuppressions,launchEvidence,siteSettings,stockAdjustments} from "../drizzle/schema";
import {
  setMarketingPreference,
  maySendOptionalEmail,
  unsubscribeToken,
} from "./marketing";
import {
  marketingPreferences,
  marketingConsentLog,
  privacyRequests,
  customerAddresses,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import { scryptSync } from "node:crypto";
import {
  analyticsEvents,
  consentRecords,
  waitlist,
  subscribers,
  aiDecisionLog,
  aiProposals,
  adminActionLog,
} from "../drizzle/schema";
import { CONSENT_COOKIE } from "./analytics/consentGate";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID, createHmac } from "crypto";
import { eq, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { COMPLIMENTARY_GIFT_SLUG } from "../shared/bundle";
import { DEFAULT_COMPLIMENTARY_GIFT_POLICY } from "../shared/deliveryConfiguration";
import { storedJson } from "./commerce/rules";

// Destructive test setup is permitted ONLY in this explicitly named local database.
const url = process.env.AUDIT_TEST_DATABASE_URL;
if (url) {
  const parsed = new URL(url);
  if (
    !["localhost", "127.0.0.1"].includes(parsed.hostname) ||
    parsed.pathname !== "/reni_audit"
  )
    throw new Error(
      "Integration tests require the isolated local reni_audit database"
    );
  process.env.DATABASE_URL = url;
}
vi.hoisted(() => {
  process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  process.env.BUILT_IN_FORGE_API_KEY = "synthetic-forge-key-not-real";
  // Keep the launch-readiness assertion independent from any configured host key.
  process.env.RENI_STRIPE_SECRET_KEY = "sk_test_synthetic_not_real";
});
const fake = vi.hoisted(() => ({
  llm: vi.fn(),
  sessions: new Map<string, any>(),
  refunds: new Map<string, any>(),
  emails: [] as any[],
  create: vi.fn(),
  refund: vi.fn(),
}));
vi.mock("./_core/llm", () => ({ invokeLLM: fake.llm }));
vi.mock("./_core/stripe", () => ({
  getStripe: () => ({
    checkout: {
      sessions: {
        create: fake.create,
        retrieve: async (id: string) => fake.sessions.get(id),
        list: () => ({
          async *[Symbol.asyncIterator]() {
            yield* fake.sessions.values();
          },
        }),
      },
    },
    refunds: {
      create: fake.refund,
      retrieve: async (id: string) =>
        Array.from(fake.refunds.values()).find((r: any) => r.id === id),
      list: () => ({
        async *[Symbol.asyncIterator]() {
          yield* fake.refunds.values();
        },
      }),
    },
  }),
  isStripeConfigured: () => true,
}));
vi.mock("./email", () => ({
  sendEmail: vi.fn(async (args: any) => {
    fake.emails.push(args);
    return true;
  }),
  appOrigin: () => "https://shop.example.test",
  isEmailConfigured: () => true,
}));
import {
  database,
  createCheckout,
  settleCheckout,
  releaseCheckout,
  type Snapshot,
} from "./commerce/checkout";
import { processRefund } from "./commerce/refunds";
import { appRouter } from "./routers";
import {
  orders,
  orderItems,
  products,
  customers,
  giftCards,
  storeCredit,
  checkoutAttempts,
  refundOperations,
  commerceOutbox,
  returnRequests,
  users,
  subscriptions,
  loyaltyTransactions,
  referralCodes,
  operationsAlerts,
  orderTimelineEvents,
} from "../drizzle/schema";
import { createContext } from "./_core/context";
import { credentialVersion } from "./auth/credential";
import { signCustomerSession, CUSTOMER_COOKIE_NAME } from "./auth/session";
import { signAdminSession, ADMIN_COOKIE_NAME } from "./auth/adminSession";
import type { TrpcContext } from "./_core/context";
import { verifyPassword, hashPassword } from "./auth/password";
import { provisionLocalAdmin, getDashboardStats, getRevenueByDay } from "./db";

const input = () => ({
  checkoutKey: randomUUID(),
  items: [
    {
      name: "untrusted client name",
      priceAud: 1,
      productSlug: "neurovectrix-core",
      quantity: 1,
    },
  ],
  customerEmail: "buyer@example.test",
  customerName: "Test Buyer",
  shippingAddress: {
    country: "AU",
    address: "1 Test Street",
    suburb: "Test",
    state: "VIC" as const,
    postcode: "3000",
  },
  acceptsMarketing: false,
  useStoreCredit: false,
});
const ctx = (customer: any = null, user: any = null) =>
  ({
    customer,
    user,
    adminAuthenticatedAt: Date.now(),
    req: { headers: {} },
    res: { cookie: vi.fn(), clearCookie: vi.fn() },
  }) as unknown as TrpcContext;
const owner = {
  id: 1,
  role: "admin",
  staffRole: "owner",
  email: "owner@example.test",
} as any;
async function seedCustomer(email = "buyer@example.test", verified = true) {
  const db = await database();
  const [r] = await db
    .insert(customers)
    .values({ email, emailVerified: verified });
  return (
    await db
      .select()
      .from(customers)
      .where(eq(customers.id, Number(r.insertId)))
  )[0];
}
async function paidOrder() {
  const result = await createCheckout(input(), ctx());
  const session = fake.sessions.get(result.sessionId);
  session.payment_status = "paid";
  session.status = "complete";
  await settleCheckout(session, "event:" + session.id);
  const [order] = await (await database()).select().from(orders);
  return { order, session };
}


/**
 * Make every INSERT into `table` fail, to prove that a transaction rolls back. MariaDB and MySQL use a
 * BEFORE INSERT trigger. TiDB has no triggers, so the table is renamed for the duration instead. Both make
 * the write inside the transaction fail; the assertions that follow are identical on every engine.
 */
async function isTidb(db: any): Promise<boolean> {
  const [rows] = await db.execute(sql.raw("SELECT VERSION() AS v")) as any;
  return /TiDB/i.test(String((Array.isArray(rows) ? rows[0] : rows)?.v ?? ""));
}
async function failInsertsInto(db: any, table: string, trigger: string, message: string): Promise<() => Promise<void>> {
  if (await isTidb(db)) {
    await db.execute(sql.raw(`RENAME TABLE \`${table}\` TO \`${table}__fault\``));
    return async () => { await db.execute(sql.raw(`RENAME TABLE \`${table}__fault\` TO \`${table}\``)); };
  }
  await db.execute(sql.raw(`CREATE TRIGGER ${trigger} BEFORE INSERT ON ${table} FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '${message}'`));
  return async () => { await db.execute(sql.raw(`DROP TRIGGER ${trigger}`)); };
}
async function clearFaultInjection(db: any) {
  if (await isTidb(db)) {
    for (const table of ["orderItems", "journalPosts"]) {
      const [rows] = await db.execute(sql.raw(`SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = '${table}__fault'`)) as any;
      if (Number((Array.isArray(rows) ? rows[0] : rows)?.n ?? 0) > 0) await db.execute(sql.raw(`RENAME TABLE \`${table}__fault\` TO \`${table}\``));
    }
    return;
  }
  await db.execute(sql.raw("DROP TRIGGER IF EXISTS audit_item_failure"));
}

describe.skipIf(!url)(
  "Audit integrity — real transactional database, simulated payment provider",
  () => {
    beforeEach(async () => {
      const db = await database();
      await clearFaultInjection(db);
      for (const name of [
        "privacyRequests",
        "marketingConsentLog",
        "marketingPreferences",
        "aiProposals",
        "emailDeliveryEvents",
        "emailSuppressions",
        "launchEvidence",
        "siteSettings",
        "adminActionLog",
        "productPriceHistory",
        "aiDecisionLog",
        "analyticsEvents",
        "consentRecords",
        "waitlist",
        "subscribers",
        "refundOperations",
        "refundApprovalRequests",
        "commerceOutbox",
        "processedWebhookEvents",
        "checkoutAttempts",
        "orderTimelineEvents",
        "operationsAlerts",
        "orderItems",
        "orders",
        "accountClaims",
        "emailVerificationTokens",
        "passwordResetTokens",
        "authAuditLog",
        "stockAdjustments",
        "storeCredit",
        "giftCards",
        "loyaltyTransactions",
        "subscriptions",
        "returnRequests",
        "referralCodes",
        "abandonedCarts",
        "customers",
        "products",
        "users",
      ])
        await db.execute(sql.raw(`DELETE FROM \`${name}\``));
      await db.insert(products).values({
        slug: "neurovectrix-core",
        name: "Canonical Core",
        price: "295.00",
        stockQty: 10,
        status: "live",
        available: true,
        phase: 1,
      });
      fake.sessions.clear();
      fake.refunds.clear();
      fake.emails = [];
      fake.llm.mockReset();
      fake.create.mockReset();
      fake.refund.mockReset();
      fake.create.mockImplementation(async (params: any, opts: any) => {
        const prior = Array.from(fake.sessions.values()).find(
          s => s.key === opts.idempotencyKey
        );
        if (prior) return prior;
        const id = "cs_test_" + params.metadata.attempt_id.replaceAll("-", "");
        const session = {
          id,
          url: "https://example.test/checkout",
          key: opts.idempotencyKey,
          metadata: params.metadata,
          currency: "aud",
          amount_total: params.line_items[0].price_data.unit_amount,
          payment_status: "unpaid",
          status: "open",
          payment_intent: "pi_" + id,
          params,
        };
        fake.sessions.set(id, session);
        return session;
      });
      fake.refund.mockImplementation(async (params: any, opts: any) => {
        if (fake.refunds.has(opts.idempotencyKey))
          return fake.refunds.get(opts.idempotencyKey);
        const refund = {
          id: "re_" + params.metadata.operation_id,
          status: "succeeded",
          amount: params.amount,
          metadata: params.metadata,
        };
        fake.refunds.set(opts.idempotencyKey, refund);
        return refund;
      });
    });

    it("central suppression overrides all old opt-ins and public resubscription", async () => {
      const customer = await seedCustomer();
      const db = await database();
      await db
        .insert(subscribers)
        .values({ email: customer.email, active: true });
      await setMarketingPreference(customer.email, false, "unsubscribe_test");
      expect(await maySendOptionalEmail(customer.email)).toBe(false);
      expect(await maySendOptionalEmail(customer.email, true)).toBe(false);
      await appRouter
        .createCaller(ctx())
        .subscribers.add({ email: customer.email, source: "footer" });
      expect(await maySendOptionalEmail(customer.email)).toBe(false);
      expect((await db.select().from(subscribers))[0].active).toBe(false);
      await appRouter
        .createCaller(ctx(customer))
        .customerAuth.updateMarketingConsent({ acceptsMarketing: true });
      expect(await maySendOptionalEmail(customer.email)).toBe(true);
      expect(
        (await db.select().from(marketingConsentLog)).length
      ).toBeGreaterThanOrEqual(2);
    });
    it("checks suppression at actual delivery and inserts a working no-login unsubscribe link", async () => {
      const actual = await vi.importActual<typeof import("./email")>("./email"),
        email = "optional@example.test";
      const original = ENV.resendApiKey;
      ENV.resendApiKey = "test-provider-only";
      const provider = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue({ ok: true } as Response);
      try {
        await setMarketingPreference(email, true, "explicit_test");
        expect(
          await actual.sendEmail({
            to: email,
            purpose: "marketing",
            subject: "Test",
            html: "<p>Test</p>",
            text: "Test",
          })
        ).toBe(true);
        const payload = JSON.parse(String(provider.mock.calls[0][1]?.body));
        expect(payload.headers["List-Unsubscribe"]).toContain(
          "/unsubscribe?token="
        );
        const link = payload.headers["List-Unsubscribe"].slice(1, -1);
        const token = new URL(link).searchParams.get("token")!;
        await appRouter.createCaller(ctx()).marketing.unsubscribe({ token });
        provider.mockClear();
        expect(
          await actual.sendEmail({
            to: email,
            purpose: "marketing",
            subject: "Test",
            html: "Test",
            text: "Test",
          })
        ).toBe(false);
        expect(provider).not.toHaveBeenCalled();
        expect(
          await actual.sendEmail({
            to: email,
            subject: "Order receipt",
            html: "Receipt",
            text: "Receipt",
          })
        ).toBe(true);
      } finally {
        provider.mockRestore();
        ENV.resendApiKey = original;
      }
    });

    it("verifies Resend signatures over raw HTTP bodies before recording delivery",async()=>{
      const secret='whsec_'+Buffer.alloc(24,4).toString('base64'),old=process.env.RESEND_WEBHOOK_SECRET;process.env.RESEND_WEBHOOK_SECRET=secret;
      const app=express();registerResendWebhook(app);app.use(express.json());const server=createServer(app);await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
      try{const raw=JSON.stringify({type:'email.delivered',created_at:new Date().toISOString(),data:{email_id:'http-message',to:['http@example.test']}}),id='http-event',timestamp=String(Math.floor(Date.now()/1000));const url='http://127.0.0.1:'+(server.address() as any).port+'/api/email/webhook';
        const signature='v1,'+createHmac('sha256',Buffer.alloc(24,4)).update(id+'.'+timestamp+'.'+raw).digest('base64');
        const bad=await fetch(url,{method:'POST',headers:{'content-type':'application/json','svix-id':id,'svix-timestamp':timestamp,'svix-signature':'invalid'},body:raw});expect(bad.status).toBe(400);
        for(let n=0;n<2;n++){const good=await fetch(url,{method:'POST',headers:{'content-type':'application/json','svix-id':id,'svix-timestamp':timestamp,'svix-signature':signature},body:raw});expect(good.status).toBe(200);}
        expect(await (await database()).select().from(emailDeliveryEvents)).toHaveLength(1);
      }finally{if(old===undefined)delete process.env.RESEND_WEBHOOK_SECRET;else process.env.RESEND_WEBHOOK_SECRET=old;await new Promise<void>(resolve=>server.close(()=>resolve()));}
    });
    it("rejects changed reviewed totals and rolls back stock reservation",async()=>{
      const before=(await (await database()).select().from(products))[0].stockQty;
      await expect(createCheckout({...input(),expectedTotalCents:1},ctx())).rejects.toThrow('order total changed');
      expect((await (await database()).select().from(products))[0].stockQty).toBe(before);
    });
    it("requires MFA when enabled by the host while allowing enrolment status",async()=>{
      const old=process.env.REQUIRE_STAFF_MFA;process.env.REQUIRE_STAFF_MFA='true';try{const caller=appRouter.createCaller(ctx(null,{...owner,mfaEnabled:false}));await expect(caller.products.list({})).rejects.toThrow('Enrol two-factor');expect(await caller.adminAuth.mfaStatus()).toEqual({enabled:false});}finally{if(old===undefined)delete process.env.REQUIRE_STAFF_MFA;else process.env.REQUIRE_STAFF_MFA=old;}
    });
    it("invalidates staff cookies when the MFA factor changes",async()=>{
      const admin=await provisionLocalAdmin("mfa-session@example.test",await hashPassword("SessionFixture123!"));
      const token=await signAdminSession(admin.user.id,adminCredentialVersion(admin.user));
      const options={req:{headers:{cookie:ADMIN_COOKIE_NAME+"="+token}},res:{}} as any;
      expect((await createContext(options)).user?.id).toBe(admin.user.id);
      await (await database()).update(users).set({mfaEnabled:true,mfaSecret:"changed-factor"}).where(eq(users.id,admin.user.id));
      expect((await createContext(options)).user).toBeNull();
    });
    it("records delivery events idempotently and does not let resubscription undo a hard bounce",async()=>{
      const payload={type:"email.bounced",created_at:new Date().toISOString(),data:{email_id:"email_test",to:["bounce@example.test"]}};
      await ingestDeliveryEvent("event_test",payload);await ingestDeliveryEvent("event_test",payload);
      expect(await (await database()).select().from(emailDeliveryEvents)).toHaveLength(1);
      expect(await deliverySuppressed("bounce@example.test")).toBe(true);
      await setMarketingPreference("bounce@example.test",true,"verified_account",true);
      expect(await deliverySuppressed("bounce@example.test")).toBe(true);
      const actual=await vi.importActual<typeof import("./email")>("./email");const provider=vi.spyOn(globalThis,"fetch");try{expect(await actual.sendEmail({to:"bounce@example.test",subject:"Test",html:"Test",text:"Test"})).toBe(false);expect(provider).not.toHaveBeenCalled();}finally{provider.mockRestore();}
    });
    it("keeps delayed or delivered email events from undoing complaint suppression",async()=>{
      const base={created_at:new Date().toISOString(),data:{email_id:"email_test",to:["complaint@example.test"]}};
      await ingestDeliveryEvent("complaint",{...base,type:"email.complained"});await ingestDeliveryEvent("delivered",{...base,type:"email.delivered"});
      expect(await deliverySuppressed("complaint@example.test")).toBe(true);
      expect(await ingestDeliveryEvent("opened",{...base,type:"email.opened"})).toEqual({ignored:true});
    });
    it("quotes international shipping on the server and rejects changed or unconfirmed charges",async()=>{
      const caller=appRouter.createCaller(ctx(null,owner));await caller.shipping.configure({domesticFeeCents:1200,internationalFeeCents:3500,freeDomesticThresholdCents:25000,thresholdInclusive:false,excludedCountries:[]});
      const overseas={...input(),shippingAddress:{...input().shippingAddress,country:"US",state:"CA",postcode:"90210"},expectedShippingCents:3500};
      const result=await createCheckout(overseas,ctx());const session=fake.sessions.get(result.sessionId);session.payment_status="paid";session.status="complete";await settleCheckout(session,"international-paid");const [order]=await (await database()).select().from(orders);expect(Number(order.shippingCost)).toBe(35);expect(Number(order.total)).toBe(330);
      await expect(createCheckout({...overseas,checkoutKey:randomUUID(),expectedShippingCents:0},ctx())).rejects.toThrow("Shipping changed");
    });
    it("requires fresh authentication for a settings change and records owner evidence",async()=>{
      await expect(appRouter.createCaller({...ctx(null,owner),adminAuthenticatedAt:Date.now()-16*60000}).shipping.configure({domesticFeeCents:1000,internationalFeeCents:3000,freeDomesticThresholdCents:25000,thresholdInclusive:true,excludedCountries:[]})).rejects.toThrow("Verify your password");
      await appRouter.createCaller(ctx(null,owner)).launchReadiness.recordEvidence({key:"backup_restore",note:"Synthetic isolated restore drill verified; production restore remains unverified."});expect(await (await database()).select().from(launchEvidence)).toHaveLength(1);
      await expect(appRouter.createCaller(ctx(null,{...owner,staffRole:"fulfilment"})).launchReadiness.evidence()).rejects.toThrow("permission");
    });
    it("enforces the role policy on every marked admin procedure before business work",async()=>{
      const entries=Object.entries(appRouter._def.procedures).filter(([,p])=>p._def.meta?.staffOnly);expect(entries.length).toBeGreaterThan(100);
      for(const role of ["fulfilment","customer_care","content_editor","operations_manager"]){const user={...owner,staffRole:role};const caller:any=appRouter.createCaller(ctx(null,user));for(const [path]of entries){if(staffActionAllowed(user,path))continue;const fn=path.split('.').reduce((o,k)=>o[k],caller);await expect(fn()).rejects.toMatchObject({code:"FORBIDDEN"});}}
    });

    it("pauses new referral issuance without calling Stripe", async () => {
      await expect(
        appRouter
          .createCaller(ctx())
          .referral.requestLink({ email: "referral@example.test" })
      ).rejects.toThrow("temporarily unavailable");
      expect(
        await (await database()).select().from(referralCodes)
      ).toHaveLength(0);
    });
    it("rejects forged unsubscribe tokens without changing preferences", async () => {
      await setMarketingPreference("valid@example.test", true, "test");
      const token = await unsubscribeToken("valid@example.test");
      await expect(
        appRouter
          .createCaller(ctx())
          .marketing.unsubscribe({ token: token.slice(0, -8) + "tampered" })
      ).rejects.toThrow("invalid or expired");
      expect(await maySendOptionalEmail("valid@example.test")).toBe(true);
    });
    it("keeps failed waitlist notifications pending and does not claim campaign delivery", async () => {
      const db = await database();
      await db
        .insert(waitlist)
        .values({
          email: "wait@example.test",
          productSlug: "neurovectrix-core",
        });
      const sender = vi.mocked((await import("./email")).sendEmail);
      sender.mockResolvedValueOnce(false);
      const caller = appRouter.createCaller(ctx(null, owner));
      expect(
        await caller.waitlist.notifyProduct({
          productSlug: "neurovectrix-core",
        })
      ).toMatchObject({ sent: 0 });
      expect((await db.select().from(waitlist))[0].notified).toBe(false);
      await db
        .insert(subscribers)
        .values({ email: "campaign@example.test", active: true });
      sender.mockResolvedValueOnce(false);
      expect(
        await caller.campaigns.send({
          subject: "Test campaign",
          headline: "Test headline",
          body: "This is a test campaign body.",
        })
      ).toMatchObject({ sent: 0, failed: 1 });
      await expect(
        appRouter
          .createCaller(ctx(null, { ...owner, staffRole: "fulfilment" }))
          .campaigns.send({
            subject: "Test campaign",
            headline: "Test headline",
            body: "This is a test campaign body.",
          })
      ).rejects.toThrow("permission");
    });
    it("records deletion durably, deduplicates open requests and requires documented owner closure", async () => {
      const customer = await seedCustomer(),
        caller = appRouter.createCaller(ctx(customer));
      const a = await caller.customerAuth.requestAccountDeletion({
          reason: "Please review my data",
        }),
        b = await caller.customerAuth.requestAccountDeletion({});
      expect(a.requestId).toBe(b.requestId);
      expect(
        await (await database()).select().from(privacyRequests)
      ).toHaveLength(1);
      const staff = appRouter.createCaller(ctx(null, owner));
      expect(await staff.privacyRequests.list()).toHaveLength(1);
      await expect(
        appRouter
          .createCaller(
            ctx(null, { ...owner, staffRole: "operations_manager" })
          )
          .privacyRequests.list()
      ).rejects.toThrow("permission");
      await expect(
        staff.privacyRequests.update({ id: a.requestId, status: "completed" })
      ).rejects.toThrow("Document");
      await staff.privacyRequests.update({
        id: a.requestId,
        status: "in_progress",
      });
      expect((await caller.privacyRequests.mine())[0].status).toBe(
        "in_progress"
      );
    });
    it("exports additional account-linked data without other customers or authentication secrets", async () => {
      const a = await seedCustomer("export-a@example.test"),
        b = await seedCustomer("export-b@example.test"),
        db = await database();
      await db.insert(customerAddresses).values([
        {
          customerId: a.id,
          address: "Address A",
          suburb: "Melbourne",
          state: "VIC",
          postcode: "3000",
        },
        {
          customerId: b.id,
          address: "Private Address B",
          suburb: "Melbourne",
          state: "VIC",
          postcode: "3000",
        },
      ]);
      const data = await appRouter
        .createCaller(ctx(a))
        .customerAuth.exportMyData();
      expect(
        data.additional.addresses.some(v => v.address === "Address A")
      ).toBe(true);
      expect(JSON.stringify(data)).not.toContain("Private Address B");
      expect(JSON.stringify(data)).not.toContain("passwordHash");
    });
    it("upgrades a verified legacy admin password without resetting it", async () => {
      const salt = Buffer.alloc(16, 2),
        password = "LegacyPassword123",
        legacy =
          "scrypt$16384$" +
          salt.toString("hex") +
          "$" +
          scryptSync(password, salt, 64).toString("hex");
      const account = await provisionLocalAdmin("legacy@example.test", legacy);
      await appRouter
        .createCaller(ctx())
        .adminAuth.login({ email: "legacy@example.test", password });
      const [saved] = await (
        await database()
      )
        .select()
        .from(users)
        .where(eq(users.id, account.user.id));
      expect(saved.passwordHash?.startsWith("scrypt$131072$")).toBe(true);
      expect(await verifyPassword(password, saved.passwordHash)).toBe(true);
    });
    it("review photo upload: customers only, recent pending review only, verified image bytes, at most four", async () => {
      const { reviews, reviewPhotos } = await import("../drizzle/schema");
      const db = await database();
      await db.delete(reviewPhotos);
      await db.delete(reviews);
      const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64").toString("base64");
      await db.insert(reviews).values({ productSlug: "neurovectrix-core", customerName: "Synthetic", rating: 5, body: "Synthetic review", status: "pending" } as any);
      const [fresh] = await db.select().from(reviews);
      // Anonymous callers are refused (previously a public procedure).
      await expect(appRouter.createCaller(ctx()).photoReviews.upload({ reviewId: fresh.id, base64: png, mimeType: "image/png" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      const caller = appRouter.createCaller(ctx(await seedCustomer()));
      // While the feature is switched off (default), even a signed-in customer is refused.
      await expect(caller.photoReviews.upload({ reviewId: fresh.id, base64: png, mimeType: "image/png" })).rejects.toMatchObject({ code: "FORBIDDEN" });
      // Photos are public only once their review is approved.
      await db.insert(reviewPhotos).values({ reviewId: fresh.id, url: "https://example.test/pending.png" });
      expect(await appRouter.createCaller(ctx()).photoReviews.getByReview({ reviewId: fresh.id })).toEqual([]);
      await db.delete(reviewPhotos);
      // The remaining checks apply if the owner switches the feature on.
      process.env.REVIEW_PHOTOS_ENABLED = "true";
      try {
      // Bytes that are not the declared image type are refused before storage.
      await expect(caller.photoReviews.upload({ reviewId: fresh.id, base64: Buffer.from("<svg onload=alert(1)>").toString("base64"), mimeType: "image/png" })).rejects.toThrow("valid PNG");
      // Old or moderated reviews cannot take photos.
      await db.update(reviews).set({ createdAt: new Date(Date.now() - 31 * 60_000) } as any).where(eq(reviews.id, fresh.id));
      await expect(caller.photoReviews.upload({ reviewId: fresh.id, base64: png, mimeType: "image/png" })).rejects.toThrow("straight after");
      await db.update(reviews).set({ createdAt: new Date(), status: "approved" } as any).where(eq(reviews.id, fresh.id));
      await expect(caller.photoReviews.upload({ reviewId: fresh.id, base64: png, mimeType: "image/png" })).rejects.toThrow("straight after");
      // A review already holding four photos cannot take a fifth.
      await db.update(reviews).set({ status: "pending" } as any).where(eq(reviews.id, fresh.id));
      await db.insert(reviewPhotos).values([1, 2, 3, 4].map(i => ({ reviewId: fresh.id, url: `https://example.test/${i}.png` })));
      await expect(caller.photoReviews.upload({ reviewId: fresh.id, base64: png, mimeType: "image/png" })).rejects.toThrow("up to 4");
      } finally {
        delete process.env.REVIEW_PHOTOS_ENABLED;
      }
      await db.delete(reviewPhotos);
      await db.delete(reviews);
    });
    it("rejects customer photo URLs until private storage is supported", async () => {
      const customer = await seedCustomer();
      await expect(
        appRouter
          .createCaller(ctx(customer))
          .protocolTracker.addEntry({
            productSlug: "neurovectrix-core",
            productName: "Core",
            weekNumber: 1,
            photoUrl: "https://outside.example/photo",
          } as any)
      ).rejects.toThrow();
    });
    it("reports configuration limitations without exposing production secrets", async () => {
      const report = await appRouter
        .createCaller(ctx(null, owner))
        .launchReadiness.status();
      expect(report.disclaimer).toContain("not launch certification");
      expect(
        report.checks.find(c => c.label === "Live Stripe key present")?.passed
      ).toBe(false);
      expect(JSON.stringify(report)).not.toContain(ENV.cookieSecret);
      await expect(
        appRouter.createCaller(ctx()).launchReadiness.status()
      ).rejects.toThrow();
    });
    it("provides read-only operational evidence without customer details", async () => {
      await paidOrder();
      const db = await database();
      const before = await db.select().from(orders);
      const r = await appRouter
        .createCaller(ctx(null, owner))
        .copilot.orderReview();
      expect(r.reviewed).toBe(1);
      expect(JSON.stringify(r)).not.toContain("buyer@example.test");
      expect(JSON.stringify(r)).not.toContain("1 Test Street");
      expect(await db.select().from(orders)).toEqual(before);
      await expect(
        appRouter.createCaller(ctx()).copilot.orderReview()
      ).rejects.toThrow();
    });
    it("requires exact approval, extra confirmation and rejects replay", async () => {
      const caller = appRouter.createCaller(ctx(null, owner));
      const draft = await caller.aiEdits.prepare({
        proposal: {
          type: "product_update",
          slug: "neurovectrix-core",
          fields: { price: "299.00" },
          summary: "Explicit price test",
        },
        reason: "Human test instruction",
      });
      const review = await caller.aiEdits.review({ ids: [draft.id] });
      expect(review.changes[0].before.price).toBe("295.00");
      expect(review.changes[0].after.price).toBe("299.00");
      await expect(
        caller.aiEdits.approve({ ids: [draft.id], reviewToken: review.token })
      ).rejects.toThrow("additional");
      expect((await (await database()).select().from(products))[0].price).toBe(
        "295.00"
      );
      await caller.aiEdits.approve({
        ids: [draft.id],
        reviewToken: review.token,
        confirmHighRisk: true,
      });
      expect((await (await database()).select().from(products))[0].price).toBe(
        "299.00"
      );
      await expect(
        caller.aiEdits.approve({
          ids: [draft.id],
          reviewToken: review.token,
          confirmHighRisk: true,
        })
      ).rejects.toThrow("pending");
      const logs = await (
        await database()
      )
        .select()
        .from(adminActionLog)
        .where(eq(adminActionLog.action, "sidekick.apply"));
      expect(logs).toHaveLength(1);
      expect(logs[0].adminEmail).toBe(owner.email);
      expect(logs[0].detail).toContain('"verified":true');
    });
    it("invalidates changed values, edited drafts, different actors and overbroad batches", async () => {
      const db = await database(),
        caller = appRouter.createCaller(ctx(null, owner));
      const draft = await caller.aiEdits.prepare({
        proposal: {
          type: "product_update",
          slug: "neurovectrix-core",
          fields: { tagline: "New tagline" },
          summary: "Tagline",
        },
        reason: "Test",
      });
      const review = await caller.aiEdits.review({ ids: [draft.id] });
      await expect(
        appRouter
          .createCaller(ctx(null, { ...owner, id: 2 }))
          .aiEdits.approve({ ids: [draft.id], reviewToken: review.token })
      ).rejects.toThrow("Approval");
      await expect(
        appRouter
          .createCaller(
            ctx(null, { ...owner, staffRole: "operations_manager" })
          )
          .aiEdits.approve({ ids: [draft.id], reviewToken: review.token })
      ).rejects.toThrow("permission");
      await db
        .update(products)
        .set({ tagline: "Changed elsewhere" })
        .where(eq(products.slug, "neurovectrix-core"));
      await expect(
        caller.aiEdits.approve({ ids: [draft.id], reviewToken: review.token })
      ).rejects.toThrow("Approval");
      const latest = await caller.aiEdits.review({ ids: [draft.id] });
      await caller.aiEdits.editDraft({
        id: draft.id,
        proposal: {
          type: "product_update",
          slug: "neurovectrix-core",
          fields: { tagline: "Edited draft" },
          summary: "Edited",
        },
      });
      await expect(
        caller.aiEdits.approve({ ids: [draft.id], reviewToken: latest.token })
      ).rejects.toThrow("Approval");
      expect((await db.select().from(products))[0].tagline).toBe(
        "Changed elsewhere"
      );
    });
    it("rolls back the whole exact batch when a later write fails", async () => {
      const db = await database(),
        caller = appRouter.createCaller(ctx(null, owner));
      const a = await caller.aiEdits.prepare({
        proposal: {
          type: "product_update",
          slug: "neurovectrix-core",
          fields: { tagline: "Must roll back" },
          summary: "Tagline",
        },
        reason: "Test",
      });
      const b = await caller.aiEdits.prepare({
        proposal: {
          type: "journal_upsert",
          slug: "approval-fixture",
          title: "Fixture",
          summary: "Create draft",
        },
        reason: "Test",
      });
      const review = await caller.aiEdits.review({ ids: [a.id, b.id] });
      const restoreJournal = await failInsertsInto(db, "journalPosts", "audit_journal_failure", "isolated failure");
      try {
        await expect(
          caller.aiEdits.approve({
            ids: [a.id, b.id],
            reviewToken: review.token,
          })
        ).rejects.toThrow("No batch changes");
      } finally {
        await restoreJournal();
      }
      expect((await db.select().from(products))[0].tagline).not.toBe(
        "Must roll back"
      );
      expect(
        (await db.select().from(aiProposals)).every(p => p.status === "pending")
      ).toBe(true);
    });
    it("gates individual sessions on separate current research consent and strips private data", async () => {
      const context = ctx(),
        caller = appRouter.createCaller(context),
        visitorId = "journey-visitor";
      const event = {
        eventKey: "event-one",
        pageKey: "page-one",
        sessionId: "session-one",
        kind: "page" as const,
        path: "/products/neurovectrix-core?email=private",
        productSlug: "neurovectrix-core",
        clientAt: Date.now(),
        elapsedMs: 1,
        sequence: 1,
        email: "private@example.test",
      };
      await caller.analytics.recordConsent({
        visitorId,
        analytics: true,
        marketing: false,
        personalisation: false,
      });
      context.req.headers.cookie =
        CONSENT_COOKIE +
        "=" +
        (context.res.cookie as any).mock.calls.find(
          (c: any) => c[0] === CONSENT_COOKIE
        )[1];
      expect(
        await caller.analytics.recordJourney({ visitorId, events: [event] })
      ).toMatchObject({ stored: 0 });
      await caller.analytics.recordConsent({
        visitorId,
        analytics: false,
        journeys: true,
        marketing: false,
        personalisation: false,
      });
      expect(
        await caller.analytics.recordJourney({ visitorId, events: [event] })
      ).toMatchObject({ stored: 1 });
      const rows = await (await database()).select().from(analyticsEvents);
      expect(rows[0].path).toBe("/products/:slug");
      expect(JSON.stringify(rows)).not.toContain("private");
      const staff = appRouter.createCaller(ctx(null, owner));
      const overview = await staff.copilot.journeys({ days: 7 });
      expect(overview.total).toBe(1);
      expect(JSON.stringify(overview)).not.toContain(visitorId);
      await expect(caller.copilot.journeys({ days: 7 })).rejects.toThrow();
      const detail = await staff.copilot.journey({
        sessionId: overview.sessions[0].sessionId,
      });
      expect(detail.observations).toHaveLength(1);
      await caller.analytics.recordConsent({
        visitorId,
        analytics: false,
        journeys: false,
        marketing: false,
        personalisation: false,
      });
      expect(
        await caller.analytics.recordJourney({ visitorId, events: [event] })
      ).toMatchObject({ stored: 0 });
      expect((await staff.copilot.journeys({ days: 7 })).total).toBe(0);
      await expect(
        staff.copilot.journey({ sessionId: overview.sessions[0].sessionId })
      ).rejects.toThrow("withdrawn");
    });
    it("does not count a paid receipt until payment is verified and deduplicates receipt returns", async () => {
      const context = ctx(),
        caller = appRouter.createCaller(context),
        visitorId = "receipt-visitor";
      await caller.analytics.recordConsent({
        visitorId,
        analytics: false,
        journeys: true,
        marketing: false,
        personalisation: false,
      });
      context.req.headers.cookie =
        CONSENT_COOKIE +
        "=" +
        (context.res.cookie as any).mock.calls.find(
          (c: any) => c[0] === CONSENT_COOKIE
        )[1];
      expect(
        await caller.analytics.confirmJourneyPurchase({
          visitorId,
          sessionId: "session-receipt",
          stripeSessionId: "cs_unknown",
        })
      ).toMatchObject({ accepted: false });
      const { session } = await paidOrder();
      const payload = {
        visitorId,
        sessionId: "session-receipt",
        stripeSessionId: session.id,
      };
      await caller.analytics.confirmJourneyPurchase(payload);
      await caller.analytics.confirmJourneyPurchase(payload);
      expect(
        await (
          await database()
        )
          .select()
          .from(analyticsEvents)
          .where(eq(analyticsEvents.eventType, "journey_purchase"))
      ).toHaveLength(1);
    });

    it("records one verified purchase exactly once under concurrent returns (two tabs, two browsers, retries)", async () => {
      const { session } = await paidOrder();
      const callFor = async (visitorId: string) => {
        const context = ctx(), caller = appRouter.createCaller(context);
        await caller.analytics.recordConsent({ visitorId, analytics: false, journeys: true, marketing: false, personalisation: false });
        context.req.headers.cookie = CONSENT_COOKIE + "=" + (context.res.cookie as any).mock.calls.find((c: any) => c[0] === CONSENT_COOKIE)[1];
        return caller;
      };
      const callers = [await callFor("concurrent-a"), await callFor("concurrent-a"), await callFor("concurrent-b")];
      const results = await Promise.all(
        Array.from({ length: 9 }, (_, i) =>
          callers[i % 3].analytics.confirmJourneyPurchase({
            visitorId: i % 3 === 2 ? "concurrent-b" : "concurrent-a",
            sessionId: `session-concurrent-${i % 3}`,
            stripeSessionId: session.id,
          })
        )
      );
      expect(results.every(r => r.accepted)).toBe(true);
      expect(
        await (await database()).select().from(analyticsEvents).where(eq(analyticsEvents.eventType, "journey_purchase"))
      ).toHaveLength(1);
    });
    it("saves a validated private AI report and reuses it across reloads and cost-guarded refresh", async () => {
      await paidOrder();
      const interpretation = {
        headline: "Review checkout progression",
        summary: "Review the evidence before changing the offer.",
        suggestions: [
          {
            title: "Measure the checkout journey",
            evidenceIds: ["orders", "coverage"],
            meaning: "The measured sample may be incomplete.",
            nextStep: "Review the mobile checkout and compare a single change.",
            measureSuccess:
              "Compare consented checkout completion over equal periods.",
            confidence: "limited",
            priority: "medium",
          },
        ],
        unknowns: ["Advertising spend is not connected."],
      };
      fake.llm.mockResolvedValue({
        choices: [{ message: { content: JSON.stringify(interpretation) } }],
      });
      const caller = appRouter.createCaller(ctx(null, owner));
      const first = await caller.copilot.generateBrief({ days: 7 });
      expect(first.interpretation.headline).toBe(interpretation.headline);
      const again = await caller.copilot.generateBrief({
        days: 7,
        refresh: true,
      });
      expect(again.id).toBe(first.id);
      expect(fake.llm).toHaveBeenCalledTimes(1);
      const saved = await caller.copilot.briefing({ days: 7 });
      expect(saved.history[0].id).toBe(first.id);
      const modelInput = JSON.stringify(fake.llm.mock.calls[0][0]);
      expect(modelInput).not.toContain("buyer@example.test");
      expect(modelInput).not.toContain("customerEmail");
      expect(
        await (
          await database()
        )
          .select()
          .from(aiDecisionLog)
          .where(eq(aiDecisionLog.decisionType, "sidekick_business_brief"))
      ).toHaveLength(1);
    });
    it("fails closed on invented AI evidence instead of saving a misleading report", async () => {
      fake.llm.mockResolvedValue({
        choices: [
          {
            message: {
              content: JSON.stringify({
                headline: "Made up",
                summary: "Unsupported",
                suggestions: [
                  {
                    title: "Invented",
                    evidenceIds: ["nonexistent_profit"],
                    meaning: "Unsupported",
                    nextStep: "Change everything",
                    measureSuccess: "Profit",
                    confidence: "directional",
                    priority: "high",
                  },
                ],
                unknowns: [],
              }),
            },
          },
        ],
      });
      await expect(
        appRouter
          .createCaller(ctx(null, owner))
          .copilot.generateBrief({ days: 90 })
      ).rejects.toThrow("validated report");
      expect(
        await (
          await database()
        )
          .select()
          .from(aiDecisionLog)
          .where(eq(aiDecisionLog.decisionType, "sidekick_business_brief"))
      ).toHaveLength(0);
    });
    it("grounds reactive business questions in aggregate evidence and excludes raw questions from logs", async () => {
      await paidOrder();
      fake.llm.mockResolvedValue({
        choices: [
          {
            message: {
              content:
                "FACT: review the supplied order count. INTERPRETATION: gather more journey data.",
            },
          },
        ],
      });
      const r = await appRouter
        .createCaller(ctx(null, owner))
        .copilot.ask({
          mode: "intelligence",
          message: "Explain conversion for me private@example.test",
          windowDays: 30,
        });
      expect(r.reply).toContain("FACT");
      const sent = JSON.stringify(fake.llm.mock.calls[0][0]);
      expect(sent).toContain("Ordered journey");
      expect(sent).not.toContain("private@example.test");
      expect(sent).not.toContain("buyer@example.test");
      const logs = await (await database()).select().from(aiDecisionLog);
      expect(JSON.stringify(logs)).not.toContain("private@example.test");
    });
    it("emails only canonical quiz products without subscribing the recipient", async () => {
      await appRouter
        .createCaller(ctx())
        .subscribers.sendQuizProtocol({
          email: "quiz@example.test",
          origin: "https://untrusted.example.test",
          products: [
            {
              slug: "neurovectrix-core",
              name: "Injected sender text",
              reason: "Injected recommendation",
            },
          ],
        });
      expect(await (await database()).select().from(subscribers)).toHaveLength(
        0
      );
      expect(fake.emails.at(-1).html).toContain("Canonical Core");
      expect(fake.emails.at(-1).html).not.toContain("untrusted.example.test");
      expect(fake.emails.at(-1).html).not.toContain("Injected");
    });
    it("does not serialize customer passwords and denies inappropriate staff access", async () => {
      const c = await seedCustomer();
      await (
        await database()
      )
        .update(customers)
        .set({ passwordHash: await hashPassword("OnlyFixture123!") })
        .where(eq(customers.id, c.id));
      const caller = appRouter.createCaller(ctx(null, owner));
      const list = await caller.customers.list({});
      const detail = await caller.customers.byId({ id: c.id });
      expect(list[0]).not.toHaveProperty("passwordHash");
      expect(detail).not.toHaveProperty("passwordHash");
      await expect(
        appRouter
          .createCaller(ctx(null, { ...owner, staffRole: "content_editor" }))
          .customers.list({})
      ).rejects.toThrow("permission");
    });
    it("requires recorded signed consent, strips private payloads and honours withdrawal", async () => {
      const context = ctx(),
        caller = appRouter.createCaller(context),
        visitorId = "audit-visitor";
      const payload = {
        eventType: "page_view",
        visitorId,
        sessionId: "audit-session",
        path: "/shop?q=private",
        referrer: "https://example.test/?private=1",
        searchQuery: "private words",
        metadata: { email: "private@example.test", channel: "email" },
        consent: { analytics: true, marketing: true, personalisation: true },
      };
      expect(await caller.analytics.track(payload)).toEqual({
        accepted: false,
        reason: "no_consent",
      });
      await caller.analytics.recordConsent({
        visitorId,
        analytics: true,
        marketing: false,
        personalisation: false,
      });
      const token = (context.res.cookie as any).mock.calls.find(
        (c: any) => c[0] === CONSENT_COOKIE
      )[1];
      context.req.headers.cookie = CONSENT_COOKIE + "=" + token;
      expect(await caller.analytics.track(payload)).toEqual({ accepted: true });
      const [row] = await (await database()).select().from(analyticsEvents);
      expect(row.searchQuery).toBeNull();
      expect(row.referrer).toBeNull();
      expect(row.path).toBe("/shop");
      expect(row.ipHash).toBeNull();
      expect(row.consentMarketing).toBe(false);
      expect(JSON.stringify(row.metadata)).not.toContain("private");
      await caller.analytics.recordConsent({
        visitorId,
        analytics: false,
        marketing: false,
        personalisation: false,
      });
      // Replay the previously issued cookie: the latest ledger decision still blocks it.
      expect(await caller.analytics.track(payload)).toEqual({
        accepted: false,
        reason: "no_consent",
      });
      expect(
        await caller.merchandising.trackRecommendation({
          eventType: "view",
          blockType: "test",
          recommendedProductSlug: "core",
        })
      ).toMatchObject({ ok: false });
    });
    it("builds business reports from real paid order rows without identifiers", async () => {
      const { order } = await paidOrder();
      const report = await appRouter
        .createCaller(ctx(null, owner))
        .analytics.businessReport({ days: 7 });
      expect(report.metrics.orders).toBe(1);
      expect(report.metrics.sales).toBe(Number(order.total));
      expect(
        report.products.find(p => p.slug === "neurovectrix-core")?.units
      ).toBe(1);
      expect(JSON.stringify(report)).not.toContain("buyer@example.test");
    });
    it("does not claim or expose an existing guest until the email token is consumed", async () => {
      const guest = await seedCustomer("guest@example.test", false);
      const context = ctx();
      const caller = appRouter.createCaller(context);
      const checkout = await createCheckout(
        { ...input(), checkoutKey: randomUUID(), customerEmail: guest.email },
        ctx()
      );
      const session = fake.sessions.get(checkout.sessionId);
      session.payment_status = "paid";
      session.status = "complete";
      await settleCheckout(session, "guest-order:" + session.id);
      await expect(
        appRouter.createCaller(ctx(guest)).customerAuth.myOrders()
      ).rejects.toThrow();
      const result = await caller.customerAuth.signup({
        email: guest.email,
        password: "Newpassword123",
        acceptsMarketing: false,
      });
      expect(result).toHaveProperty("verificationRequired", true);
      expect(result).not.toHaveProperty("address");
      expect(context.res.cookie).not.toHaveBeenCalled();
      let [record] = await (
        await database()
      )
        .select()
        .from(customers)
        .where(eq(customers.id, guest.id));
      expect(record.passwordHash).toBeNull();
      const token = fake.emails[0].text.match(/token=([a-f0-9]+)/)[1];
      await caller.customerAuth.verifyEmail({ token });
      [record] = await (
        await database()
      )
        .select()
        .from(customers)
        .where(eq(customers.id, guest.id));
      expect(record.emailVerified).toBe(true);
      expect(await verifyPassword("Newpassword123", record.passwordHash)).toBe(
        true
      );
      const claimedOrders = await appRouter
        .createCaller(ctx(record))
        .customerAuth.myOrders();
      expect(claimedOrders).toHaveLength(1);
      expect(claimedOrders[0]?.customerEmail).toBe(guest.email);
      await expect(
        caller.customerAuth.verifyEmail({ token })
      ).rejects.toThrow();
    });
    it("requires a verified session for balances and subscriptions", async () => {
      const caller = appRouter.createCaller(ctx());
      await expect(
        caller.subscriptions.listByEmail({ email: "victim@example.test" })
      ).rejects.toThrow();
      await expect(
        caller.storeCredit.getBalance()
      ).rejects.toThrow();
      await expect(
        caller.loyalty.getBalance()
      ).rejects.toThrow();
      const unverified = await seedCustomer("pending@example.test", false);
      await expect(
        appRouter.createCaller(ctx(unverified)).customerAuth.myOrders()
      ).rejects.toThrow();
    });
    it("keeps Alice and Bob financial entitlements bound to their own verified sessions", async () => {
      const alice = await seedCustomer("alice@example.test"),
        bob = await seedCustomer("bob@example.test");
      const db = await database();
      await db
        .insert(storeCredit)
        .values([{ customerId: alice.id, amount: "15.00" }, { customerId: bob.id, amount: "100.00" }]);
      await db
        .insert(loyaltyTransactions)
        .values([{ customerId: alice.id, type: "admin_adjust", points: 15 }, { customerId: bob.id, type: "admin_adjust", points: 100 }]);
      const aliceCaller = appRouter.createCaller(ctx(alice));
      const bobCaller = appRouter.createCaller(ctx(bob));
      await expect(aliceCaller.storeCredit.getBalance()).resolves.toMatchObject({ balance: 15 });
      await expect(aliceCaller.loyalty.getBalance()).resolves.toMatchObject({ balance: 15 });
      await expect(bobCaller.storeCredit.getBalance()).resolves.toMatchObject({ balance: 100 });
      await expect(bobCaller.loyalty.getBalance()).resolves.toMatchObject({ balance: 100 });
    });
    it("excludes password and MFA fields from the admin DTO", async () => {
      const result = await appRouter
        .createCaller(
          ctx(null, {
            ...owner,
            passwordHash: "secret",
            mfaSecret: "secret",
            mfaPendingSecret: "secret",
          })
        )
        .auth.me();
      expect(result).not.toHaveProperty("passwordHash");
      expect(result).not.toHaveProperty("mfaSecret");
      expect(result).not.toHaveProperty("mfaPendingSecret");
    });
    it("prevents restricted staff from issuing financial value", async () => {
      for (const staffRole of [
        "content_editor",
        "fulfilment",
        "customer_care",
        "operations_manager",
      ]) {
        const caller = appRouter.createCaller(
          ctx(null, { ...owner, email: "staff@example.test", staffRole })
        );
        await expect(
          caller.giftCards.adminIssue({ amount: 100 })
        ).rejects.toThrow();
        await expect(
          caller.storeCredit.adminIssue({ customerId: 1, amount: 100 })
        ).rejects.toThrow();
      }
    });
    it("leaves an active MFA factor intact when enrollment is requested", async () => {
      const db = await database();
      const [r] = await db.insert(users).values({
        openId: "test",
        role: "admin",
        mfaEnabled: true,
        mfaSecret: "ORIGINAL",
      });
      await expect(
        appRouter
          .createCaller(ctx(null, { ...owner, id: Number(r.insertId) }))
          .adminAuth.mfaBeginEnroll()
      ).rejects.toThrow();
      const [user] = await db.select().from(users);
      expect(user.mfaSecret).toBe("ORIGINAL");
      expect(user.mfaEnabled).toBe(true);
    });
    it("rejects quantities beyond stock and rolls back the reservation", async () => {
      const db = await database();
      await db.update(products).set({ stockQty: 1 });
      const request = input();
      request.items[0].quantity = 10;
      await expect(createCheckout(request, ctx())).rejects.toThrow(/stock/);
      expect(await db.select().from(checkoutAttempts)).toHaveLength(0);
      expect(fake.create).not.toHaveBeenCalled();
    });
    it("allows only one concurrent checkout for the last unit", async () => {
      const db = await database();
      await db.update(products).set({ stockQty: 1 });
      const results = await Promise.allSettled([
        createCheckout(input(), ctx()),
        createCheckout(input(), ctx()),
      ]);
      expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
      expect((await db.select().from(products))[0].stockQty).toBe(0);
    });
    it("rejects unknown and unpublished products instead of using static prices", async () => {
      const db = await database();
      for (const status of ["coming_soon", "out_of_stock"] as const) {
        await db.update(products).set({ status });
        await expect(createCheckout(input(), ctx())).rejects.toThrow(
          /unavailable/
        );
      }
    });
    it("drops a stale client gift below the current server-owned threshold", async () => {
      const db = await database();
      await db.insert(siteSettings).values({
        key: "complimentary_gift_policy",
        group: "commerce_delivery",
        label: "Complimentary gift policy",
        value: JSON.stringify({ ...DEFAULT_COMPLIMENTARY_GIFT_POLICY, thresholdCents: 30_000 }),
      });
      const request = input();
      request.items.push({
        name: "Stale client gift",
        priceAud: 0,
        productSlug: COMPLIMENTARY_GIFT_SLUG,
        quantity: 1,
      });
      await createCheckout(request, ctx());
      const [attempt] = await db.select().from(checkoutAttempts);
      const snapshot = storedJson<Snapshot>(attempt.snapshot);
      expect(snapshot.items.map(item => item.slug)).toEqual(["neurovectrix-core"]);
      expect(snapshot.subtotal).toBe(29500);
    });
    it("rejects a duplicate-quantity or nonzero client gift before reserving stock", async () => {
      const quantityEscalation = input();
      quantityEscalation.items.push({ name: "Client gift", priceAud: 0, productSlug: COMPLIMENTARY_GIFT_SLUG, quantity: 4 });
      await expect(createCheckout(quantityEscalation, ctx())).rejects.toThrow(/only one zero-price complimentary gift/i);

      const priceEscalation = input();
      priceEscalation.items.push({ name: "Client gift", priceAud: 1, productSlug: COMPLIMENTARY_GIFT_SLUG, quantity: 1 });
      await expect(createCheckout(priceEscalation, ctx())).rejects.toThrow(/complimentary gift must have a zero price/i);
      expect(await (await database()).select().from(checkoutAttempts)).toHaveLength(0);
    });
    it("blocks suspended destinations before reserving stock or creating a Stripe session", async () => {
      const db = await database();
      const before = (await db.select().from(products))[0].stockQty;
      const request = input();
      request.shippingAddress = { ...request.shippingAddress, country: "SD", state: "", postcode: "11111" };
      await expect(createCheckout(request, ctx())).rejects.toThrow(/shipping is unavailable.*contact reni/i);
      expect(await db.select().from(checkoutAttempts)).toHaveLength(0);
      expect((await db.select().from(products))[0].stockQty).toBe(before);
      expect(fake.create).not.toHaveBeenCalled();
    });
    it("reserves gift credit only once and sends nonnegative Stripe prices", async () => {
      const db = await database();
      await db.insert(giftCards).values({
        code: "TEST-GIFT",
        initialBalance: "50.00",
        currentBalance: "50.00",
      });
      const request = { ...input(), giftCardCode: "TEST-GIFT" };
      const result = await createCheckout(request, ctx());
      expect(fake.sessions.get(result.sessionId).amount_total).toBe(24500);
      await createCheckout(request, ctx());
      expect(fake.create).toHaveBeenCalledTimes(1);
      await expect(
        createCheckout({ ...input(), giftCardCode: "TEST-GIFT" }, ctx())
      ).rejects.toThrow();
      expect((await db.select().from(giftCards))[0].currentBalance).toBe(
        "0.00"
      );
    });
    it("keeps Phase 2 records out of public product APIs and refuses therapeutic claims in public product copy", async () => {
      const db = await database();
      await db.insert(products).values({ slug: "phase-two-synthetic", name: "Phase Two Synthetic", price: "295.00", stockQty: 10, status: "live", available: false, phase: 2, tagline: "Adipose modulation concentrate", heroActives: [{ name: "Synthetic complex", benefit: "Inhibits adipogenesis" }] as any });
      const publicCaller = appRouter.createCaller(ctx());
      expect(await publicCaller.products.bySlug({ slug: "phase-two-synthetic" })).toBeNull();
      expect(await publicCaller.products.bySlug({ slug: "neurovectrix-core" })).toMatchObject({ slug: "neurovectrix-core" });
      expect((await publicCaller.products.listPublic()).map((p: any) => p.slug)).not.toContain("phase-two-synthetic");
      // No waitlist sign-up (and so no back-in-stock "Shop now" email) for an unpublished product.
      await expect(publicCaller.waitlist.add({ email: "synthetic.waitlist@example.test", productSlug: "phase-two-synthetic" })).rejects.toThrow("not available");
      await publicCaller.waitlist.add({ email: "synthetic.waitlist@example.test", productSlug: "neurovectrix-core" });
      const staff = appRouter.createCaller(ctx(null, owner));
      const [core] = await db.select().from(products).where(eq(products.slug, "neurovectrix-core"));
      const [phaseTwo] = await db.select().from(products).where(eq(products.slug, "phase-two-synthetic"));
      await expect(staff.products.update({ id: core.id, tagline: "A Botox alternative without injections" })).rejects.toThrow(/cannot include/);
      await expect(staff.products.update({ id: core.id, heroActives: [{ name: "Complex", benefit: "Reduces fat accumulation in the jawline" }] })).rejects.toThrow(/cannot include/);
      await expect(staff.products.update({ id: core.id, metaDescription: "Clinically proven to lift" })).rejects.toThrow(/cannot include/);
      await staff.products.update({ id: core.id, tagline: "Daily cosmetic serum for the look of firmer skin" });
      expect((await db.select().from(products).where(eq(products.id, core.id)))[0].tagline).toBe("Daily cosmetic serum for the look of firmer skin");
      // An unpublished record may hold draft wording, but it cannot be moved into the public range with it.
      await staff.products.update({ id: phaseTwo.id, description: "Draft held for owner claims review." });
      await expect(staff.products.update({ id: phaseTwo.id, phase: 1 })).rejects.toThrow(/cannot include/);
      expect((await db.select().from(products).where(eq(products.id, phaseTwo.id)))[0].phase).toBe(2);
      await expect(staff.products.create({ slug: "synthetic-new", name: "Synthetic New", price: "100.00", phase: 1, tagline: "Treats rosacea" })).rejects.toThrow(/cannot include/);
      expect(await db.select().from(products).where(eq(products.slug, "synthetic-new"))).toHaveLength(0);
      // Bulk import and AI drafts are public write paths too.
      const imported = await staff.products.bulkImport({ rows: [{ slug: "synthetic-import", name: "Synthetic Import", price: "90.00", badge: "Botox alternative" }] });
      expect(imported.created).toBe(0);
      expect(imported.errors.join(" ")).toMatch(/cannot include/);
      expect(await db.select().from(products).where(eq(products.slug, "synthetic-import"))).toHaveLength(0);
      await db.execute(sql`DELETE FROM aiProposals`);
      const [draft] = await db.execute(sql`INSERT INTO aiProposals (type, summary, payload, status) VALUES ('product_update', 'synthetic', ${JSON.stringify({ type: "product_update", slug: "neurovectrix-core", fields: { tagline: "A Botox alternative" }, summary: "synthetic" })}, 'pending')`) as any;
      await expect(staff.aiEdits.review({ ids: [Number(draft.insertId)] })).rejects.toThrow(/cannot include/);
      expect((await db.select().from(products).where(eq(products.id, core.id)))[0].tagline).toBe("Daily cosmetic serum for the look of firmer skin");
    });
    it("FINDING: default packaging refuses a single protocol set once the gift is added; launch readiness reports it", async () => {
      const db = await database();
      for (const slug of ["receptorlift", "stressdefense", "dermashield"])
        await db.insert(products).values({ slug, name: slug, price: "295.00", stockQty: 10, status: "live", available: true, phase: 1 });
      const oneSet = () => ({ ...input(), items: ["neurovectrix-core", "receptorlift", "stressdefense", "dermashield"].map(productSlug => ({ name: productSlug, priceAud: 1, productSlug, quantity: 1 })) });
      // Documented current behaviour under default settings (not changed without owner approval).
      await expect(createCheckout(oneSet(), ctx())).rejects.toThrow("multi-parcel packing assessment");
      const { protocolSetQuotable } = await import("../shared/protocolCheckoutReadiness");
      const { DEFAULT_PACKAGING_POLICY, DEFAULT_COMPLIMENTARY_GIFT_POLICY } = await import("../shared/deliveryConfiguration");
      expect(protocolSetQuotable(DEFAULT_PACKAGING_POLICY, DEFAULT_COMPLIMENTARY_GIFT_POLICY)).toMatchObject({ available: false, giftIncluded: true });
      // Either owner option makes the flagship set purchasable.
      expect(protocolSetQuotable({ ...DEFAULT_PACKAGING_POLICY, capacityMaxItems: 5 }, DEFAULT_COMPLIMENTARY_GIFT_POLICY).available).toBe(true);
      expect(protocolSetQuotable({ ...DEFAULT_PACKAGING_POLICY, overCapacityHandling: "multiple_parcels" }, DEFAULT_COMPLIMENTARY_GIFT_POLICY).available).toBe(true);
      await db.insert(siteSettings).values({ key: "packaging_policy", group: "commerce_delivery", label: "Packaging", value: JSON.stringify({ ...DEFAULT_PACKAGING_POLICY, capacityMaxItems: 5 }) });
      const result = await createCheckout(oneSet(), ctx());
      expect(fake.sessions.get(result.sessionId).amount_total).toBe(4 * 29500 - 9000);
    });
    it("applies the server-side bundle rule from the owner setting, with gift-card credit, and never from the client", async () => {
      const db = await database();
      for (const slug of ["receptorlift", "stressdefense", "dermashield"])
        await db.insert(products).values({ slug, name: slug, price: "295.00", stockQty: 10, status: "live", available: true, phase: 1 });
      // Default packaging holds baskets over 4 items for a packing assessment; this
      // test plans multiple parcels so an 8-item, two-set basket can be quoted.
      const { DEFAULT_PACKAGING_POLICY } = await import("../shared/deliveryConfiguration");
      await db.insert(siteSettings).values({ key: "packaging_policy", group: "commerce_delivery", label: "Packaging", value: JSON.stringify({ ...DEFAULT_PACKAGING_POLICY, overCapacityHandling: "multiple_parcels" }) });
      const twoSets = () => ({
        ...input(),
        items: ["neurovectrix-core", "receptorlift", "stressdefense", "dermashield"].map(productSlug => ({ name: productSlug, priceAud: 1, productSlug, quantity: 2 })),
      });
      // Released rule (no setting saved): two sets earn nothing.
      let result = await createCheckout(twoSets(), ctx());
      expect(fake.sessions.get(result.sessionId).amount_total).toBe(236000);
      // Owner switches to the proposed rule: A$90 per complete set, server-side.
      const { setBundlePolicy, getActiveBundlePolicy } = await import("./commerce/bundlePolicy");
      await setBundlePolicy("per-complete-set", { id: 1, email: "owner@example.test" });
      expect(await getActiveBundlePolicy()).toBe("per-complete-set");
      result = await createCheckout(twoSets(), ctx());
      expect(fake.sessions.get(result.sessionId).amount_total).toBe(236000 - 18000);
      // Gift-card credit applies after the bundle saving.
      await db.insert(giftCards).values({ code: "BUNDLE-GIFT", initialBalance: "50.00", currentBalance: "50.00" });
      result = await createCheckout({ ...twoSets(), giftCardCode: "BUNDLE-GIFT" }, ctx());
      expect(fake.sessions.get(result.sessionId).amount_total).toBe(236000 - 18000 - 5000);
      const audit = await db.select().from(adminActionLog).where(eq(adminActionLog.action, "pricing.bundle_policy_changed"));
      expect(JSON.parse(audit[0].detail!)).toEqual({ from: "exact-one-set", to: "per-complete-set" });
    });
    it("denies anonymous credit and uses only the verified customer's ledger", async () => {
      await expect(
        createCheckout({ ...input(), useStoreCredit: true }, ctx())
      ).rejects.toThrow();
      const customer = await seedCustomer();
      await (
        await database()
      )
        .insert(storeCredit)
        .values({ customerId: customer.id, amount: "50.00" });
      const result = await createCheckout(
        { ...input(), useStoreCredit: true },
        ctx(customer)
      );
      expect(result.storeCreditDiscount).toBe(50);
    });
    it("does not fulfill completed checkouts with unpaid funds", async () => {
      const result = await createCheckout(input(), ctx());
      await settleCheckout(fake.sessions.get(result.sessionId), "event-unpaid");
      expect(await (await database()).select().from(orders)).toHaveLength(0);
    });
    it("settles duplicate and concurrent events exactly once", async () => {
      const result = await createCheckout(input(), ctx()),
        session = fake.sessions.get(result.sessionId);
      session.payment_status = "paid";
      await Promise.all([
        settleCheckout(session, "evt-1"),
        settleCheckout(session, "evt-2"),
      ]);
      const db = await database();
      expect(await db.select().from(orders)).toHaveLength(1);
      const settledItems = await db.select().from(orderItems);
      expect(settledItems.filter(item => item.productSlug === "neurovectrix-core")).toHaveLength(1);
      expect(settledItems.filter(item => item.productSlug === COMPLIMENTARY_GIFT_SLUG)).toHaveLength(1);
      expect(settledItems).toHaveLength(2);
      expect((await db.select().from(customers))[0].totalOrders).toBe(1);
      expect((await db.select().from(products))[0].stockQty).toBe(9);
    });
    it("rolls back a failed item write and successfully replays the event", async () => {
      const result = await createCheckout(input(), ctx()),
        session = fake.sessions.get(result.sessionId);
      session.payment_status = "paid";
      const db = await database();
      const restoreItems = await failInsertsInto(db, "orderItems", "audit_item_failure", "simulated failure");
      try {
        await expect(settleCheckout(session, "evt-fault")).rejects.toThrow();
      } finally {
        await restoreItems();
      }
      expect(await db.select().from(orders)).toHaveLength(0);
      await settleCheckout(session, "evt-fault");
      const replayedItems = await db.select().from(orderItems);
      expect(replayedItems.filter(item => item.productSlug === "neurovectrix-core")).toHaveLength(1);
      expect(replayedItems.filter(item => item.productSlug === COMPLIMENTARY_GIFT_SLUG)).toHaveLength(1);
      expect(replayedItems).toHaveLength(2);
    });
    it("releases stock and credit exactly once after expiration", async () => {
      const db = await database();
      await db.insert(giftCards).values({
        code: "TEST-GIFT",
        initialBalance: "50",
        currentBalance: "50",
      });
      const result = await createCheckout(
        { ...input(), giftCardCode: "TEST-GIFT" },
        ctx()
      );
      const session = fake.sessions.get(result.sessionId);
      session.status = "expired";
      await releaseCheckout(session);
      await releaseCheckout(session);
      expect((await db.select().from(products))[0].stockQty).toBe(10);
      // The movement ledger records the reservation and its single release, so it sums to on-hand stock.
      const moves = (await db.select().from(stockAdjustments)).filter(m => m.orderNumber === result.orderNumber);
      expect(moves.map(m => [m.reason, m.delta]).sort()).toEqual([["checkout_reservation", -1], ["checkout_reservation_released", 1]]);
      expect((await db.select().from(giftCards))[0].currentBalance).toBe(
        "50.00"
      );
    });
    it("delayed confirmation: an unpaid completed checkout holds stock and gift credit until the provider confirms success or failure", async () => {
      const { processStripeEvent } = await import("./stripeWebhook");
      const db = await database();
      await db.insert(giftCards).values({ code: "TEST-DELAY", initialBalance: "50", currentBalance: "50" });
      const event = (type: string, session: any, id = randomUUID()) => ({ id: "evt_" + id, type, data: { object: session } }) as any;
      // Bank-transfer style: completed but not yet paid.
      const a = fake.sessions.get((await createCheckout({ ...input(), giftCardCode: "TEST-DELAY" }, ctx())).sessionId);
      a.status = "complete"; a.payment_status = "unpaid";
      await processStripeEvent(event("checkout.session.completed", a));
      expect(await db.select().from(orders)).toHaveLength(0);
      expect((await db.select().from(products))[0].stockQty).toBe(9);
      expect((await db.select().from(giftCards))[0].currentBalance).toBe("0.00");
      // The reconciler leaves it reserved while the provider has not decided.
      const { reconcileCommerce } = await import("./commerce/worker");
      await db.update(checkoutAttempts).set({ expiresAt: new Date(Date.now() - 60_000) });
      await reconcileCommerce();
      expect((await db.select().from(products))[0].stockQty).toBe(9);
      // Funds arrive: one order, even when the event is delivered twice.
      a.payment_status = "paid";
      const success = event("checkout.session.async_payment_succeeded", a);
      await processStripeEvent(success);
      await processStripeEvent(success);
      const placed = await db.select().from(orders);
      expect(placed).toHaveLength(1);
      expect(placed[0]).toMatchObject({ paymentStatus: "paid", giftCardDiscount: "50.00" });
      // A second checkout whose funds fail returns its stock (the gift card is already spent above).
      const b = fake.sessions.get((await createCheckout(input(), ctx())).sessionId);
      b.status = "complete"; b.payment_status = "unpaid";
      await processStripeEvent(event("checkout.session.completed", b));
      expect((await db.select().from(products))[0].stockQty).toBe(8);
      const failed = event("checkout.session.async_payment_failed", b);
      await processStripeEvent(failed);
      await processStripeEvent(failed);
      expect((await db.select().from(products))[0].stockQty).toBe(9);
      expect(await db.select().from(orders)).toHaveLength(1);
      // A contradictory late success for the released checkout is refused for manual reconciliation
      // (the webhook answers 503 so the provider keeps it visible); no order is created on released stock.
      b.payment_status = "paid";
      await expect(processStripeEvent(event("checkout.session.async_payment_succeeded", b))).rejects.toThrow("manual reconciliation required");
      expect(await db.select().from(orders)).toHaveLength(1);
      expect((await db.select().from(products))[0].stockQty).toBe(9);
    });
    it("order status cannot claim a refund that did not happen; cancelling a paid order reports that a refund is still required", async () => {
      const { order } = await paidOrder();
      const staff = appRouter.createCaller(ctx(null, owner));
      await expect(staff.orders.updateStatus({ id: order.id, status: "refunded" })).rejects.toThrow("Use Refund");
      const result = await staff.orders.updateStatus({ id: order.id, status: "cancelled" });
      expect(result).toMatchObject({ success: true, refundStillRequired: true });
      const [cancelled] = await (await database()).select().from(orders);
      expect(cancelled).toMatchObject({ status: "cancelled", paymentStatus: "paid", refundedAmount: "0.00" });
      await processRefund({ orderId: order.id, method: "stripe", restock: false, requestKey: randomUUID() }, owner);
      expect((await (await database()).select().from(orders))[0]).toMatchObject({ status: "refunded", paymentStatus: "refunded" });
      // A refunded order is closed: it cannot be shipped or reopened, one at a time or in bulk.
      await expect(staff.orders.updateStatus({ id: order.id, status: "shipped" })).rejects.toThrow("fully refunded");
      await expect(staff.orders.updateStatus({ id: order.id, status: "processing" })).rejects.toThrow("fully refunded");
      const bulk = await staff.orders.bulkMarkShipped({ ids: [order.id] });
      expect(bulk).toMatchObject({ succeeded: 0, failed: 1 });
      expect((await (await database()).select().from(orders))[0].status).toBe("refunded");
      // An unpaid order cannot enter fulfilment.
      await (await database()).update(orders).set({ status: "pending", paymentStatus: "pending" });
      await expect(staff.orders.updateStatus({ id: order.id, status: "ready_to_pick" })).rejects.toThrow("Only a paid order");
      expect((await staff.orders.bulkMarkShipped({ ids: [order.id] })).succeeded).toBe(0);
    });
    it("supports fully credit-funded orders and compact metadata", async () => {
      const db = await database();
      await db
        .insert(giftCards)
        .values({ code: "FULL", initialBalance: "295", currentBalance: "295" });
      const result = await createCheckout(
          { ...input(), giftCardCode: "FULL" },
          ctx()
        ),
        session = fake.sessions.get(result.sessionId);
      expect(session.amount_total).toBe(0);
      expect(JSON.stringify(session.metadata).length).toBeLessThan(500);
      session.payment_status = "no_payment_required";
      await settleCheckout(session, "evt-free");
      expect((await db.select().from(orders))[0].paymentStatus).toBe("paid");
    });
    it("keeps partial refunds partial and idempotent, then refunds only the remainder", async () => {
      const { order } = await paidOrder(),
        db = await database();
      const request = {
        orderId: order.id,
        amount: 10,
        method: "stripe" as const,
        restock: false,
        requestKey: randomUUID(),
      };
      await processRefund(request, owner);
      await processRefund(request, owner);
      const [partial] = await db.select().from(orders);
      expect(partial.paymentStatus).toBe("paid");
      expect(partial.refundedAmount).toBe("10.00");
      expect((await db.select().from(products))[0].stockQty).toBe(9);
      const outbox = await db
        .select()
        .from(commerceOutbox)
        .where(eq(commerceOutbox.kind, "refund"));
      expect(
        (typeof outbox[0].payload === "string"
          ? JSON.parse(outbox[0].payload)
          : (outbox[0].payload as any)
        ).amount
      ).toBe(10);
      expect(fake.refund).toHaveBeenCalledTimes(1);
      const full = {
        orderId: order.id,
        method: "stripe" as const,
        restock: true,
        requestKey: randomUUID(),
      };
      await processRefund(full, owner);
      await processRefund(full, owner);
      expect((await db.select().from(orders))[0].refundedAmount).toBe("295.00");
      expect((await db.select().from(products))[0].stockQty).toBe(10);
      // The restock is recorded once in the movement ledger, matching the on-hand change.
      const restocks = (await db.select().from(stockAdjustments)).filter(m => m.reason === "refund_restock");
      expect(restocks.map(m => [m.delta, m.qtyBefore, m.qtyAfter])).toEqual([[1, 9, 10]]);
    });
    it("a refund the provider declines is recorded as failed, releases its reserved value and is not retried", async () => {
      const { order } = await paidOrder(),
        db = await database();
      fake.refund.mockImplementationOnce(async (params: any, opts: any) => {
        const refund = { id: "re_declined_" + params.metadata.operation_id, status: "failed", amount: params.amount, metadata: params.metadata };
        fake.refunds.set(opts.idempotencyKey, refund);
        return refund;
      });
      const declined = { orderId: order.id, amount: 100, method: "stripe" as const, restock: false, requestKey: randomUUID() };
      await expect(processRefund(declined, owner)).rejects.toThrow("declined");
      const [op] = await db.select().from(refundOperations).where(eq(refundOperations.requestKey, declined.requestKey));
      expect(op).toMatchObject({ status: "failed", stripeRefundId: expect.stringContaining("re_declined_") });
      expect((await db.select().from(orders))[0]).toMatchObject({ refundedAmount: "0.00", paymentStatus: "paid" });
      // Repeating the same request reports the failure without calling the provider again.
      await expect(processRefund(declined, owner)).rejects.toThrow("declined");
      expect(fake.refund).toHaveBeenCalledTimes(1);
      // The reconciler no longer retries it.
      const { reconcileCommerce } = await import("./commerce/worker");
      await reconcileCommerce();
      expect(fake.refund).toHaveBeenCalledTimes(1);
      // The full amount is refundable again with a new request.
      await processRefund({ orderId: order.id, method: "stripe", restock: false, requestKey: randomUUID() }, owner);
      expect((await db.select().from(orders))[0]).toMatchObject({ refundedAmount: "295.00", paymentStatus: "refunded" });
      // The financial report counts only the refund that succeeded.
      const { getFinancialReport } = await import("./analytics/financialReport");
      const r = await getFinancialReport({ from: new Date(Date.now() - 86_400_000), to: new Date(Date.now() + 86_400_000) });
      expect(r.refunds.cardRefunds).toBe(295);
      expect(r.integrity.ordersWhereRefundTotalDiffersFromRefundRecords).toBe(0);
    });
    it("a declined card refund for a return is reported to staff and the return can be refunded again", async () => {
      const { order } = await paidOrder(),
        db = await database();
      const [ret] = await db.insert(returnRequests).values({
        orderNumber: order.orderNumber,
        customerEmail: order.customerEmail,
        reason: "damaged",
        resolution: "refund",
        status: "approved",
      });
      const returnId = Number(ret.insertId);
      fake.refund.mockImplementationOnce(async (params: any, opts: any) => {
        const refund = { id: "re_declined_" + params.metadata.operation_id, status: "failed", amount: params.amount, metadata: params.metadata };
        fake.refunds.set(opts.idempotencyKey, refund);
        return refund;
      });
      const caller = appRouter.createCaller(ctx(null, owner));
      await expect(caller.returns.adminRefund({ id: returnId, refundAmount: 50, refundMethod: "stripe" })).rejects.toThrow("declined");
      // Staff are told on the order and in the alerts list, not only by a generic job failure.
      const events = await db.select().from(orderTimelineEvents).where(eq(orderTimelineEvents.orderId, order.id));
      expect(events.map(e => e.message).join(" ")).toContain("was declined by the provider");
      const alerts = await db.select().from(operationsAlerts);
      expect(alerts.some(a => a.title.includes(order.orderNumber) && a.status === "open")).toBe(true);
      // A new attempt for the same return goes through (store credit here), and completes the return.
      await caller.returns.adminRefund({ id: returnId, refundAmount: 50, refundMethod: "store_credit" });
      const [done] = await db.select().from(returnRequests).where(eq(returnRequests.id, returnId));
      expect(done).toMatchObject({ status: "completed", refundAmount: "50.00" });
      // Repeating the completed request is idempotent.
      await caller.returns.adminRefund({ id: returnId, refundAmount: 50, refundMethod: "store_credit" });
      expect((await db.select().from(storeCredit)).length).toBe(1);
    });
    it("a refund Stripe later reports as failed raises one critical alert and an order note", async () => {
      const { order } = await paidOrder(),
        db = await database();
      const requestKey = randomUUID();
      await processRefund({ orderId: order.id, amount: 20, method: "stripe", restock: false, requestKey }, owner);
      const [op] = await db.select().from(refundOperations).where(eq(refundOperations.requestKey, requestKey));
      expect(op.status).toBe("succeeded");
      const { processStripeEvent } = await import("./stripeWebhook");
      const failed = { id: "evt_" + randomUUID(), type: "refund.updated", data: { object: { id: op.stripeRefundId, status: "failed", amount: 2000 } } } as any;
      await processStripeEvent(failed);
      await processStripeEvent({ ...failed, id: "evt_" + randomUUID() });
      const alerts = (await db.select().from(operationsAlerts)).filter(a => a.fingerprint === `refund-reversed-${op.id}`);
      expect(alerts).toHaveLength(1);
      expect(alerts[0]).toMatchObject({ severity: "critical", status: "open" });
      const notes = (await db.select().from(orderTimelineEvents).where(eq(orderTimelineEvents.orderId, order.id))).filter(e => e.message.includes("has failed"));
      expect(notes).toHaveLength(1);
    });
    it("does not duplicate credit for an already settled return", async () => {
      const { order } = await paidOrder(),
        db = await database();
      const [ret] = await db.insert(returnRequests).values({
        orderNumber: order.orderNumber,
        customerEmail: order.customerEmail,
        reason: "damaged",
        resolution: "store_credit",
        status: "approved",
      });
      const request = {
        orderId: order.id,
        returnId: Number(ret.insertId),
        amount: 20,
        method: "store_credit" as const,
        restock: false,
        requestKey: "return:" + ret.insertId,
      };
      await processRefund(request, owner);
      await processRefund(request, owner);
      expect(await db.select().from(storeCredit)).toHaveLength(1);
      expect(await db.select().from(refundOperations)).toHaveLength(1);
    });
    it("caps concurrent refund intents to the refundable balance", async () => {
      const { order } = await paidOrder();
      const results = await Promise.allSettled(
        [1, 2].map(() =>
          processRefund(
            {
              orderId: order.id,
              amount: 200,
              method: "stripe",
              restock: false,
              requestKey: randomUUID(),
            },
            owner
          )
        )
      );
      expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
      expect(fake.refund).toHaveBeenCalledTimes(1);
    });
    it("revokes customer and admin sessions after their password hashes change", async () => {
      const db = await database(),
        customer = await seedCustomer();
      await db
        .update(customers)
        .set({ passwordHash: "old-hash" })
        .where(eq(customers.id, customer.id));
      const [admin] = await db.insert(users).values({
        openId: "password-admin",
        role: "admin",
        passwordHash: "old-admin-hash",
      });
      const customerToken = await signCustomerSession({
        customerId: customer.id,
        email: customer.email,
        credential: credentialVersion("old-hash"),
      });
      const adminToken = await signAdminSession(
        Number(admin.insertId),
        adminCredentialVersion({passwordHash:"old-admin-hash"})
      );
      const options = {
        req: {
          headers: {
            cookie: `${CUSTOMER_COOKIE_NAME}=${customerToken}; ${ADMIN_COOKIE_NAME}=${adminToken}`,
          },
        },
        res: {},
      } as any;
      expect((await createContext(options)).customer?.id).toBe(customer.id);
      expect((await createContext(options)).user?.id).toBe(
        Number(admin.insertId)
      );
      await db.update(customers).set({ passwordHash: "changed" });
      await db.update(users).set({ passwordHash: "changed" });
      const invalid = await createContext(options);
      expect(invalid.customer).toBeNull();
      expect(invalid.user).toBeNull();
    });
    it("does not modify another customer's subscription using their ID and email", async () => {
      const customer = await seedCustomer(),
        db = await database();
      const [created] = await db.insert(subscriptions).values({
        customerEmail: "victim@example.test",
        productId: "core",
        productName: "Core",
        priceAud: 29500,
      });
      const caller = appRouter.createCaller(ctx(customer));
      await caller.subscriptions.pause({
        id: Number(created.insertId),
        email: "victim@example.test",
      });
      await caller.subscriptions.cancel({
        id: Number(created.insertId),
        email: "victim@example.test",
      });
      expect((await db.select().from(subscriptions))[0].status).toBe("active");
    });
    it("calculates loyalty balance across the entire ledger while returning only 20 recent entries", async () => {
      const customer = await seedCustomer();
      await (await database()).insert(loyaltyTransactions).values(
        Array.from({ length: 25 }, () => ({
          customerId: customer.id,
          type: "admin_adjust" as const,
          points: 10,
        }))
      );
      const result = await appRouter
        .createCaller(ctx(customer))
        .loyalty.getBalance();
      expect(result.balance).toBe(250);
      expect(result.transactions).toHaveLength(20);
    });
    it("does not disclose internal provider errors and retries the same reservation", async () => {
      const request = input(),
        caller = appRouter.createCaller(ctx());
      fake.create.mockRejectedValueOnce(new Error("internal-provider-secret"));
      await expect(caller.checkout.createSession(request)).rejects.toThrow(
        "We couldn’t open secure checkout"
      );
      await caller.checkout.createSession(request);
      expect(
        (await (await database()).select().from(products))[0].stockQty
      ).toBe(9);
      expect(
        await (await database()).select().from(checkoutAttempts)
      ).toHaveLength(1);
    });
    it("does not issue referral value to a self-referring customer", async () => {
      const customer = await seedCustomer(),
        db = await database();
      await db
        .insert(referralCodes)
        .values({ referrerEmail: customer.email, code: "SELF" });
      const result = await createCheckout(
          { ...input(), referralCode: "SELF" },
          ctx()
        ),
        session = fake.sessions.get(result.sessionId);
      session.payment_status = "paid";
      await settleCheckout(session, "self-referral");
      expect(await db.select().from(storeCredit)).toHaveLength(0);
    });
    it("returns mixed-tender value without exceeding the original Stripe charge", async () => {
      const db = await database();
      await db
        .insert(giftCards)
        .values({ code: "MIXED", initialBalance: "50", currentBalance: "50" });
      const checkout = await createCheckout(
        { ...input(), giftCardCode: "MIXED" },
        ctx()
      );
      const session = fake.sessions.get(checkout.sessionId);
      session.payment_status = "paid";
      await settleCheckout(session, "mixed-paid");
      const [order] = await db.select().from(orders);
      await processRefund(
        {
          orderId: order.id,
          amount: 50,
          method: "store_credit",
          restock: false,
          requestKey: randomUUID(),
        },
        owner
      );
      await processRefund(
        {
          orderId: order.id,
          method: "stripe",
          restock: true,
          requestKey: randomUUID(),
        },
        owner
      );
      expect(fake.refund.mock.calls[0][0].amount).toBe(24500);
      expect((await db.select().from(orders))[0].refundedAmount).toBe("295.00");
      expect((await db.select().from(products))[0].stockQty).toBe(10);
    });
    it("preserves an admin's password, MFA and session when setup is rerun", async () => {
      const password = "FixtureOnlyPass123!",
        hash = await hashPassword(password);
      const original = await provisionLocalAdmin(
        "stable@example.test",
        hash,
        "Stable Admin"
      );
      const customerContext = ctx();
      await appRouter
        .createCaller(customerContext)
        .adminAuth.login({ email: " STABLE@EXAMPLE.TEST ", password });
      let token = (customerContext.res.cookie as any).mock.calls[0][1];
      await (
        await database()
      )
        .update(users)
        .set({ mfaEnabled: true, mfaSecret: "EXISTING" })
        .where(eq(users.id, original.user.id));
      token = await signAdminSession(original.user.id,adminCredentialVersion({...original.user,mfaEnabled:true,mfaSecret:"EXISTING"}));
      const again = await provisionLocalAdmin(
        "stable@example.test",
        await hashPassword("DifferentFixture123!"),
        "Different name"
      );
      expect(again.passwordChanged).toBe(false);
      expect(again.user.passwordHash).toBe(hash);
      expect(again.user.mfaSecret).toBe("EXISTING");
      expect(again.user.mfaEnabled).toBe(true);
      expect(again.user.name).toBe("Stable Admin");
      const restored = await createContext({
        req: { headers: { cookie: `${ADMIN_COOKIE_NAME}=${token}` } },
        res: {},
      } as any);
      expect(restored.user?.id).toBe(original.user.id);
    });
    it("only changes an existing admin password through an explicit reset", async () => {
      const first = await provisionLocalAdmin(
        "reset-admin@example.test",
        await hashPassword("OriginalFixture123!")
      );
      const token = await signAdminSession(
        first.user.id,
        adminCredentialVersion(first.user)
      );
      await provisionLocalAdmin(
        "reset-admin@example.test",
        await hashPassword("ReplacementFixture123!"),
        undefined,
        true
      );
      await expect(
        appRouter
          .createCaller(ctx())
          .adminAuth.login({
            email: "reset-admin@example.test",
            password: "OriginalFixture123!",
          })
      ).rejects.toThrow("Incorrect email or password");
      await expect(
        appRouter
          .createCaller(ctx())
          .adminAuth.login({
            email: "reset-admin@example.test",
            password: "ReplacementFixture123!",
          })
      ).resolves.toEqual({ success: true });
      expect(
        (
          await createContext({
            req: { headers: { cookie: `${ADMIN_COOKIE_NAME}=${token}` } },
            res: {},
          } as any)
        ).user
      ).toBeNull();
    });
    it("confirms the pending MFA secret and enforces it on subsequent logins", async () => {
      const provisioned = await provisionLocalAdmin(
        "mfa@example.test",
        await hashPassword("FixtureOnlyPass123!")
      );
      const caller = appRouter.createCaller(ctx(null, provisioned.user));
      await caller.adminAuth.mfaBeginEnroll();
      const db = await database();
      await db
        .update(users)
        .set({ mfaPendingSecret: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ" })
        .where(eq(users.id, provisioned.user.id));
      const counter = Buffer.alloc(8);
      counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
      const hmac = createHmac("sha1", "12345678901234567890")
        .update(counter)
        .digest();
      const offset = hmac[hmac.length - 1] & 15;
      const code = String(
        (hmac.readUInt32BE(offset) & 0x7fffffff) % 1000000
      ).padStart(6, "0");
      await caller.adminAuth.mfaConfirm({ code });
      const [stored] = await db.select().from(users);
      expect(stored.mfaEnabled).toBe(true);
      expect(stored.mfaPendingSecret).toBeNull();
      await expect(
        appRouter
          .createCaller(ctx())
          .adminAuth.login({
            email: "mfa@example.test",
            password: "FixtureOnlyPass123!",
          })
      ).rejects.toThrow("MFA_REQUIRED");
      await expect(
        appRouter
          .createCaller(ctx())
          .adminAuth.login({
            email: "mfa@example.test",
            password: "FixtureOnlyPass123!",
            code,
          })
      ).resolves.toEqual({ success: true });
    });
    it("rejects expired pending MFA enrollment", async () => {
      const provisioned = await provisionLocalAdmin(
        "expired-mfa@example.test",
        await hashPassword("FixtureOnlyPass123!")
      );
      const caller = appRouter.createCaller(ctx(null, provisioned.user));
      await caller.adminAuth.mfaBeginEnroll();
      await (
        await database()
      )
        .update(users)
        .set({ mfaPendingExpiresAt: new Date(Date.now() - 60000) });
      await expect(
        caller.adminAuth.mfaConfirm({ code: "123456" })
      ).rejects.toThrow("Start enrollment first");
      expect(
        (await (await database()).select().from(users))[0].mfaEnabled
      ).toBe(false);
    });
    it("groups sales by calendar day, includes credit and subtracts refunds", async () => {
      const db = await database();
      const now = new Date();
      now.setUTCHours(10, 0, 0, 0);
      const later = new Date(now.getTime() + 3600000);
      await db.insert(orders).values([
        {
          orderNumber: "METRIC-1",
          customerEmail: "a@example.test",
          subtotal: "100",
          shippingCost: "0",
          total: "80",
          giftCardDiscount: "20",
          refundedAmount: "10",
          paymentStatus: "paid",
          status: "processing",
          createdAt: now,
        },
        {
          orderNumber: "METRIC-2",
          customerEmail: "b@example.test",
          subtotal: "50",
          shippingCost: "0",
          total: "50",
          paymentStatus: "paid",
          status: "packed",
          createdAt: later,
        },
        {
          orderNumber: "METRIC-3",
          customerEmail: "c@example.test",
          subtotal: "500",
          shippingCost: "0",
          total: "500",
          paymentStatus: "pending",
          status: "pending",
          createdAt: now,
        },
      ]);
      const stats = await getDashboardStats();
      expect(stats.totalRevenue).toBe(140);
      expect(stats.pendingOrders).toBe(2);
      const series = await getRevenueByDay(7);
      expect(series).toHaveLength(7);
      const today = series.find(
        day => day.date === now.toISOString().slice(0, 10)
      );
      expect(Number(today?.revenue)).toBe(140);
      expect(today?.orderCount).toBe(2);
      expect(series.filter(day => Number(day.revenue) === 0)).toHaveLength(6);
    });
    it("does not refund a return attached to another customer's email", async () => {
      const { order } = await paidOrder(),
        db = await database();
      const [ret] = await db.insert(returnRequests).values({
        orderNumber: order.orderNumber,
        customerEmail: "victim@example.test",
        reason: "damaged",
        resolution: "store_credit",
        status: "approved",
      });
      await expect(
        processRefund(
          {
            orderId: order.id,
            returnId: Number(ret.insertId),
            amount: 20,
            method: "store_credit",
            restock: false,
            requestKey: randomUUID(),
          },
          owner
        )
      ).rejects.toThrow("Return does not belong");
      expect(await db.select().from(storeCredit)).toHaveLength(0);
    });
  }
);
