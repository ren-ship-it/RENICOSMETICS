import {z} from "zod";
import {getShippingPolicy} from './commerce/shipping';
import {launchEvidence} from "../drizzle/schema";
import { mfaEncryptionConfigured } from "./auth/mfaEncryption";
import { router, adminProcedure } from "./_core/trpc";
import { requireStaffCapability } from "./staffPermissions";
import { getDb } from "./db";
import {
  products,
  users,
  commerceOutbox,
  privacyRequests,
} from "../drizzle/schema";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { protocolSetQuotable } from "../shared/protocolCheckoutReadiness";
import { getDeliveryConfiguration } from "./commerce/deliveryConfiguration";
import { ENV } from "./_core/env";
export const LAUNCH_EVIDENCE_KEYS=['payments','shipping_and_tax','email_delivery','backup_restore','policies_and_claims','host_security','ai_evaluation'] as const;
export const launchReadinessRouter = router({
 evidence:adminProcedure.query(async()=>{const db=await getDb();if(!db)throw Error('Database unavailable');return db.select().from(launchEvidence);}),
 recordEvidence:adminProcedure.input(z.object({key:z.enum(LAUNCH_EVIDENCE_KEYS),note:z.string().trim().min(30).max(2000)})).mutation(async({ctx,input})=>{const db=await getDb();if(!db)throw Error('Database unavailable');await db.insert(launchEvidence).values({...input,verifiedBy:ctx.user.id}).onDuplicateKeyUpdate({set:{note:input.note,verifiedBy:ctx.user.id,verifiedAt:new Date()}});return {ok:true};}),

  status: adminProcedure
    .use(({ ctx, next }) => {
      requireStaffCapability(ctx.user, "manage_staff");
      return next({ ctx });
    })
    .query(async () => {
      const db = await getDb();
      if (!db) throw Error("Database unavailable");
      const [catalogue, staff, outbox, requests] = await Promise.all([
        db
          .select({ count: sql<number>`count(*)` })
          .from(products)
          .where(
            and(
              eq(products.status, "live"),
              eq(products.available, true),
              sql`${products.stockQty}>0`,
              sql`CAST(${products.price} AS DECIMAL(10,2))>0`
            )
          ),
        db
          .select({
            id: users.id,
            mfa: users.mfaEnabled,
            secret: users.mfaSecret,
          })
          .from(users)
          .where(eq(users.role, "admin")),
        db
          .select({ count: sql<number>`count(*)` })
          .from(commerceOutbox)
          .where(
            or(
              eq(commerceOutbox.status, "failed"),
              and(
                eq(commerceOutbox.status, "pending"),
                lt(commerceOutbox.createdAt, new Date(Date.now() - 15 * 60000))
              )
            )
          ),
        db
          .select({ count: sql<number>`count(*)` })
          .from(privacyRequests)
          .where(
            and(
              sql`${privacyRequests.status} IN ('received','in_progress')`,
              lt(privacyRequests.dueAt, new Date())
            )
          ),
      ]);
      const shipping=await getShippingPolicy();
      const delivery=await getDeliveryConfiguration();
      const flagship=protocolSetQuotable(delivery.packaging,delivery.gift);
      const checks = [
        {label:'One complete protocol set can be purchased',passed:flagship.available,detail:flagship.available?'A single four-product set (with the complimentary gift when eligible) receives a shipping quote.':`Checkout currently refuses a single protocol set: "${flagship.message}" The complimentary gift counts as a fifth item against the ${delivery.packaging.capacityMaxItems}-item parcel capacity. Change Settings → Shipping & Packaging (maximum products per parcel, or plan multiple parcels) once the packing approach is confirmed.`},
        {label:'Approved shipping rates saved',passed:shipping.domesticFeeCents===995&&shipping.internationalFeeCents===1995&&shipping.freeDomesticThresholdCents===25000&&shipping.thresholdInclusive,detail:'Australia: A$9.95 below A$250, free from A$250. International: A$19.95 flat rate. Verify destination exclusions and carrier coverage separately.'},
        {label:'Staff MFA enforcement enabled',passed:process.env.REQUIRE_STAFF_MFA==='true',detail:'Set REQUIRE_STAFF_MFA=true in host secrets/settings after enrolment and recovery checks. Enrolled accounts alone do not enforce MFA for all staff.'},
        {label:"Resend delivery webhook configured",passed:!!process.env.RESEND_WEBHOOK_SECRET,detail:"Register /api/email/webhook in Resend and verify signed test delivery, bounce and complaint events. A signing secret alone is not proof of receipt."},
        {
          label: "Canonical HTTPS website address",
          passed: /^https:\/\/[^/]+/.test(ENV.appUrl),
          detail:
            "APP_URL must match the public HTTPS origin. Certificate and redirects need live verification.",
        },
        {
          label: "Stable session secret",
          passed: Buffer.byteLength(ENV.cookieSecret) >= 32,
          detail:
            "Prefer RENI_SESSION_SECRET in secure runtime settings. If it is supplied, it must contain at least 32 bytes and JWT_SECRET is intentionally ignored. Keep the selected secret stable.",
        },
        {
          label: "Live Stripe key present",
          passed: /^(sk|rk)_live_/.test(ENV.stripeSecretKey),
          detail:
            "Prefer RENI_STRIPE_SECRET_KEY in secure runtime settings. If it is supplied, STRIPE_SECRET_KEY is intentionally ignored. Presence only: verify the account, webhooks and hosted Checkout separately.",
        },
        {
          label: "Stripe webhook signing secret present",
          passed: ENV.stripeWebhookSecret.startsWith("whsec_"),
          detail:
            "Confirm the live endpoint and events in Stripe. A secret alone does not prove delivery.",
        },
        {
          label: "Email provider configured",
          passed: !!ENV.resendApiKey,
          detail:
            "Verify sender domain, SPF/DKIM/DMARC, reply inbox, delivery, unsubscribe and bounce handling.",
        },
        {
          label: "Dedicated scheduler secret configured",
          passed: (process.env.HEARTBEAT_SECRET?.length ?? 0) >= 32,
          detail:
            "Schedule commerce_reconcile, data_retention and token_purge. Observe successful runs and alerts; presence is not proof of scheduling.",
        },
        {
          label: "Sellable inventory exists",
          passed: Number(catalogue[0]?.count) > 0,
          detail:
            "Check every live SKU, stock, price, images, shipping weight/rules and GST treatment against the actual business.",
        },
        {
          label: "MFA encryption key and encrypted factors",
          passed:
            mfaEncryptionConfigured() &&
            staff
              .filter(s => s.mfa)
              .every(s => s.secret?.startsWith("enc:v1:")),
          detail:
            "Keep the separate MFA_ENCRYPTION_KEY stable in secret storage and include it in the tested recovery plan. Legacy factors are encrypted after a successful MFA login when the key is configured.",
        },
        {
          label: "MFA enrolled for every staff account",
          passed: staff.length > 0 && staff.every(s => s.mfa),
          detail:
            "Enrol through Admin Security. Test staff recovery and keep the separate encryption key secure.",
        },
        {
          label: "No stale commerce email backlog",
          passed: Number(outbox[0]?.count) === 0,
          detail: `${Number(outbox[0]?.count)} customer emails have failed or been pending over 15 minutes. Review Admin → Messages → Email delivery.`,
        },
        {
          label: "No overdue privacy requests",
          passed: Number(requests[0]?.count) === 0,
          detail: `${Number(requests[0]?.count)} open requests are past the internal target.`,
        },
      ];
      return {
        checkedAt: new Date().toISOString(),
        checks,
        blockedChecks: checks.filter(c => !c.passed).length,
        disclaimer:
          "Configuration checks, not launch certification. Live payment, shipping, email, restore, accessibility, policy and product-claim reviews remain required.",
      };
    }),
});
