import {upgradePassword} from "./rehash";
import {queueDeletion,exportAdditionalData} from "../privacyRequests";
import { credentialVersion } from "./credential";
/**
 * Customer authentication & account router (storefront).
 *
 * Security properties:
 * - scrypt password hashing; constant-time verification.
 * - httpOnly + sameSite session cookie (separate from admin).
 * - Login & password-reset are non-enumerating (generic responses).
 * - Single-use, time-limited, hashed password-reset tokens.
 * - Every sensitive event is written to the auth audit log (hashed IP).
 * - Rate limiting applied at the Express layer (see server/_core/index.ts).
 */
import { z } from "zod";
import { createHash, randomBytes } from "crypto";
import { TRPCError } from "@trpc/server";
import { publicProcedure, customerProcedure, router } from "../_core/trpc";
import { getSessionCookieOptions } from "../_core/cookies";
import { ENV } from "../_core/env";
import { deriveRequestContext } from "../analytics/pseudonymise";
import * as db from "../db";
import { getOrdersByCustomer, getOrderWithItems } from "../db";
import { notifyOwner } from "../_core/notification";
import { sendEmail, isEmailConfigured, appOrigin } from "../email";
import { welcomeEmail, passwordResetEmail, emailVerificationEmail } from "../email/templates";
import { hashPassword, verifyPassword, validatePasswordStrength } from "./password";
import {
  signCustomerSession,
  CUSTOMER_COOKIE_NAME,
  CUSTOMER_SESSION_MAX_AGE_MS,
} from "./session";
import * as store from "./store";
import { emit } from "../events/bus";

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const emailSchema = z.string().email().max(254).trim().toLowerCase();

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function publicCustomer(c: {
  id: number;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  address: string | null;
  suburb: string | null;
  state: string | null;
  postcode: string | null;
  acceptsMarketing: boolean | null;
  totalOrders: number;
  totalSpent: string | null;
  emailVerified: boolean;
  createdAt: Date;
}) {
  // Never expose passwordHash or internal-only fields.
  return {
    id: c.id,
    email: c.email,
    firstName: c.firstName,
    lastName: c.lastName,
    phone: c.phone,
    address: c.address,
    suburb: c.suburb,
    state: c.state,
    postcode: c.postcode,
    acceptsMarketing: !!c.acceptsMarketing,
    totalOrders: c.totalOrders,
    totalSpent: c.totalSpent,
    emailVerified: c.emailVerified,
    memberSince: c.createdAt,
  };
}

export const customerAuthRouter = router({
  // Current customer (null when signed out).
  me: publicProcedure.query(({ ctx }) => (ctx.customer ? publicCustomer(ctx.customer) : null)),

  signup: publicProcedure
    .input(
      z.object({
        email: emailSchema,
        password: z.string().min(8).max(200),
        firstName: z.string().max(128).trim().optional(),
        lastName: z.string().max(128).trim().optional(),
        acceptsMarketing: z.boolean().default(false),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const rc = deriveRequestContext(ctx.req);
      const strengthError = validatePasswordStrength(input.password);
      if (strengthError) throw new TRPCError({ code: "BAD_REQUEST", message: strengthError });

      const raw = randomBytes(32).toString("hex");
      const result = await store.stageAccountClaim(input, sha256(raw), new Date(Date.now() + VERIFY_TOKEN_TTL_MS), await hashPassword(input.password));
      if (result) {
        const url = appOrigin() + "/verify-email?token=" + raw;
        const sent = await sendEmail({ to: input.email, ...emailVerificationEmail(url, input.firstName) });
        if (!sent) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Verification email could not be sent. Please try again shortly." });
      }
      return { verificationRequired: true, message: "Check your inbox to verify your email. If you already have an account, sign in or reset your password." } as const;
    }),

  login: publicProcedure
    .input(z.object({ email: emailSchema, password: z.string().min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const rc = deriveRequestContext(ctx.req);
      const customer = await store.getCustomerByEmail(input.email);
      const ok = customer ? await verifyPassword(input.password, customer.passwordHash) : false;

      if (!customer || !ok || !customer.emailVerified) {
        await store.auditAuth({ actorType: "customer", email: input.email, event: "login_fail", success: false, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500) });
        // Generic message - do not reveal whether the email exists.
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Incorrect email or password." });
      }

      customer.passwordHash = await upgradePassword("customer",customer.id,input.password,customer.passwordHash);
      const token = await signCustomerSession({ customerId: customer.id, email: customer.email, credential: credentialVersion(customer.passwordHash) });
      ctx.res.cookie(CUSTOMER_COOKIE_NAME, token, { ...getSessionCookieOptions(ctx.req), maxAge: CUSTOMER_SESSION_MAX_AGE_MS });
      await store.touchLogin(customer.id);
      await store.auditAuth({ actorType: "customer", actorId: String(customer.id), email: customer.email, event: "login_success", success: true, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500) });
      return publicCustomer(customer);
    }),

  logout: publicProcedure.mutation(({ ctx }) => {
    ctx.res.clearCookie(CUSTOMER_COOKIE_NAME, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
    if (ctx.customer) {
      store.auditAuth({ actorType: "customer", actorId: String(ctx.customer.id), email: ctx.customer.email, event: "logout", success: true }).catch(() => {});
    }
    return { success: true } as const;
  }),

  requestPasswordReset: publicProcedure
    .input(z.object({ email: emailSchema }))
    .mutation(async ({ ctx, input }) => {
      const rc = deriveRequestContext(ctx.req);
      const customer = await store.getCustomerByEmail(input.email);
      // Always behave the same way to avoid account enumeration.
      let devToken: string | undefined;
      if (customer && customer.passwordHash) {
        const raw = randomBytes(32).toString("hex");
        await store.createResetToken(customer.id, sha256(raw), new Date(Date.now() + RESET_TOKEN_TTL_MS));
        await store.auditAuth({ actorType: "customer", actorId: String(customer.id), email: input.email, event: "password_reset_request", success: true, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500) });
        const proto = (ctx.req.headers["x-forwarded-proto"] as string | undefined)?.split(",")[0] || "https";
        const resetUrl = `${appOrigin(ctx.req.headers.host, proto)}/reset-password?token=${raw}`;
        const email = passwordResetEmail(resetUrl);
        await sendEmail({ to: customer.email, ...email });
        // If email isn't configured yet, expose the token in non-production so the
        // flow remains testable end to end.
        if (!isEmailConfigured() && !ENV.isProduction) devToken = raw;
      } else {
        await store.auditAuth({ actorType: "anonymous", email: input.email, event: "password_reset_request", success: false, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500), detail: "no account" });
      }
      return { ok: true, devToken } as const;
    }),

  resetPassword: publicProcedure
    .input(z.object({ token: z.string().min(10).max(128), password: z.string().min(8).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const rc = deriveRequestContext(ctx.req);
      const strengthError = validatePasswordStrength(input.password);
      if (strengthError) throw new TRPCError({ code: "BAD_REQUEST", message: strengthError });

      const row = await store.getValidResetToken(sha256(input.token));
      if (!row) {
        await store.auditAuth({ actorType: "anonymous", event: "password_reset", success: false, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500), detail: "invalid/expired token" });
        throw new TRPCError({ code: "BAD_REQUEST", message: "This reset link is invalid or has expired. Please request a new one." });
      }
      const passwordHash = await hashPassword(input.password);
      if (!await store.consumePasswordReset(sha256(input.token), passwordHash)) throw new TRPCError({ code: "BAD_REQUEST", message: "Reset link already used or expired." });
      await store.auditAuth({ actorType: "customer", actorId: String(row.customerId), event: "password_reset", success: true, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500) });
      return { ok: true } as const;
    }),

  updateProfile: customerProcedure
    .input(
      z.object({
        firstName: z.string().max(128).trim().optional(),
        lastName: z.string().max(128).trim().optional(),
        phone: z.string().max(32).trim().optional(),
        address: z.string().max(512).trim().optional(),
        suburb: z.string().max(128).trim().optional(),
        state: z.string().max(16).trim().optional(),
        postcode: z.string().max(8).trim().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await store.updateCustomerProfile(ctx.customer.id, input);
      await store.auditAuth({ actorType: "customer", actorId: String(ctx.customer.id), email: ctx.customer.email, event: "profile_update", success: true });
      const updated = await store.getCustomerById(ctx.customer.id);
      return updated ? publicCustomer(updated) : null;
    }),

  // Marketing consent management (Spam Act / APP 7).
  updateMarketingConsent: customerProcedure
    .input(z.object({ acceptsMarketing: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await store.setMarketingConsent(ctx.customer.id, input.acceptsMarketing);
      await store.auditAuth({ actorType: "customer", actorId: String(ctx.customer.id), email: ctx.customer.email, event: "consent_update", success: true, detail: `acceptsMarketing=${input.acceptsMarketing}` });
      return { ok: true, acceptsMarketing: input.acceptsMarketing };
    }),

  myOrders: customerProcedure.query(async ({ ctx }) => {
    return getOrdersByCustomer(ctx.customer.email);
  }),

  // Single order with line items - ownership-checked against the session.
  orderDetail: customerProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const order = await getOrderWithItems(input.id);
      if (!order || order.customerEmail.toLowerCase() !== ctx.customer.email.toLowerCase()) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Order not found." });
      }
      return order;
    }),

  // ── Data subject rights (APP 12 access / APP 13 correction; deletion req) ──
  exportMyData: customerProcedure.query(async ({ ctx }) => {
    const c = ctx.customer;
    const [orders, securityEvents] = await Promise.all([
      getOrdersByCustomer(c.email),
      store.recentAuthEvents(c.id, 50),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      profile: publicCustomer(c),
      orders,
      additional: await exportAdditionalData(c.id,c.email),
      securityEvents: securityEvents.map(e => ({ event: e.event, success: e.success, at: e.createdAt })),
      note: "This download covers the listed account-linked datasets and recent security events. Other records, processors, backups and pseudonymous sessions may require a separately verified access request. Some commerce records may need justified legal retention; this is not a blanket retention rule.",
    };
  }),

  requestAccountDeletion: customerProcedure
    .input(z.object({ reason: z.string().max(500).optional() }))
    .mutation(async ({ ctx, input }) => {
      const c = ctx.customer;
      const request = await queueDeletion(c.id,c.email,input.reason);
      await store.auditAuth({
        actorType: "customer",
        actorId: String(c.id),
        email: c.email,
        event: "deletion_request",
        success: true,
        detail: input.reason?.slice(0, 200),
      });
      // Notify the team to action the request (some data must be retained for
      // tax/legal reasons; the rest is deleted or de-identified).
      await notifyOwner({
        title: `Account deletion request: ${c.email}`,
        content: `Customer ${c.id} (${c.email}) requested account deletion.\nReason: ${input.reason ?? "n/a"}\nReview the durable request in Admin Launch Readiness; assess retention obligations and reply to the customer.`,
      }).catch(() => {});
      return { ok: true, requestId:request.id, message: `Your request #${request.id} is recorded for review. Our target response date is ${request.dueAt.toISOString().slice(0,10)}. Some records may require justified retention.` };
    }),

  // Change password while signed in (requires current password verification).
  changePassword: customerProcedure
    .input(
      z.object({
        currentPassword: z.string().min(1).max(200),
        newPassword: z.string().min(8).max(200),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const rc = deriveRequestContext(ctx.req);
      const c = ctx.customer;
      const strengthError = validatePasswordStrength(input.newPassword);
      if (strengthError) throw new TRPCError({ code: "BAD_REQUEST", message: strengthError });

      // Re-fetch to get passwordHash (not exposed on ctx.customer).
      const full = await store.getCustomerByEmail(c.email);
      const ok = full ? await verifyPassword(input.currentPassword, full.passwordHash) : false;
      if (!ok) {
        await store.auditAuth({ actorType: "customer", actorId: String(c.id), email: c.email, event: "password_change", success: false, ipHash: rc.ipHash, detail: "wrong current password" });
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Current password is incorrect." });
      }
      const newHash = await hashPassword(input.newPassword);
      await store.setCustomerPassword(c.id, newHash);
      await store.auditAuth({ actorType: "customer", actorId: String(c.id), email: c.email, event: "password_change", success: true, ipHash: rc.ipHash });
      return { ok: true } as const;
    }),

  securityLog: customerProcedure.query(async ({ ctx }) => {
    const events = await store.recentAuthEvents(ctx.customer.id, 10);
    return events.map(e => ({ event: e.event, success: e.success, at: e.createdAt }));
  }),

  // Verify email address using a one-time token from the verification email.
  verifyEmail: publicProcedure
    .input(z.object({ token: z.string().min(10).max(128) }))
    .mutation(async ({ ctx, input }) => {
      const rc = deriveRequestContext(ctx.req);
      const claimed = await store.consumeAccountClaim(sha256(input.token));
      if (claimed) return { ok: true } as const;
      const row = await store.getValidVerificationToken(sha256(input.token));
      if (!row) {
        await store.auditAuth({ actorType: "anonymous", event: "email_verification", success: false, ipHash: rc.ipHash, detail: "invalid/expired token" });
        throw new TRPCError({ code: "BAD_REQUEST", message: "This verification link is invalid or has expired. Please request a new one from your account page." });
      }
      await store.setEmailVerified(row.customerId);
      await store.markVerificationTokenUsed(row.id);
      await store.auditAuth({ actorType: "customer", actorId: String(row.customerId), event: "email_verification", success: true, ipHash: rc.ipHash });
      return { ok: true } as const;
    }),

  // Resend verification email for the currently signed-in customer.
  resendVerification: customerProcedure.mutation(async ({ ctx }) => {
    const c = ctx.customer;
    if (c.emailVerified) return { ok: true, alreadyVerified: true } as const;
    const raw = randomBytes(32).toString("hex");
    const proto = (ctx.req.headers["x-forwarded-proto"] as string | undefined)?.split(",")[0] || "https";
    const verifyUrl = `${appOrigin(ctx.req.headers.host, proto)}/verify-email?token=${raw}`;
    await store.createEmailVerificationToken(c.id, sha256(raw), new Date(Date.now() + VERIFY_TOKEN_TTL_MS));
    await sendEmail({ to: c.email, ...emailVerificationEmail(verifyUrl, c.firstName) });
    await store.auditAuth({ actorType: "customer", actorId: String(c.id), email: c.email, event: "email_verification_resend", success: true });
    return { ok: true, alreadyVerified: false } as const;
  }),

  // ── Saved Addresses ──────────────────────────────────────────────────────────
  listAddresses: customerProcedure.query(async ({ ctx }) => {
    return db.getCustomerAddresses(ctx.customer.id);
  }),

  saveAddress: customerProcedure
    .input(z.object({
      label: z.string().max(64).optional(),
      firstName: z.string().max(128).optional(),
      lastName: z.string().max(128).optional(),
      address: z.string().min(1).max(256),
      suburb: z.string().min(1).max(128),
      state: z.string().min(2).max(8),
      postcode: z.string().min(4).max(10),
      phone: z.string().max(32).optional(),
      isDefault: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      return db.saveCustomerAddress({ ...input, customerId: ctx.customer.id });
    }),

  deleteAddress: customerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await db.deleteCustomerAddress(input.id, ctx.customer.id);
      return { ok: true };
    }),

  setDefaultAddress: customerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await db.setDefaultCustomerAddress(input.id, ctx.customer.id);
      return { ok: true };
    }),

  // ── Quiz / Protocol ──────────────────────────────────────────────────────────
  // Save only Routine Finder recommendation slugs, never the question answers.
  saveQuizResult: customerProcedure
    .input(z.object({ slugs: z.array(z.string().max(128)).min(1).max(6) }))
    .mutation(async ({ ctx, input }) => {
      const dbConn = await db.getDb();
      if (!dbConn) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
      const { customers: customersTable } = await import('../../drizzle/schema');
      const { eq } = await import('drizzle-orm');
      await dbConn.update(customersTable)
        .set({ quizResult: input.slugs as any, updatedAt: new Date() })
        .where(eq(customersTable.id, ctx.customer.id));
      return { ok: true };
    }),

  // Return the stored quiz result (null if not taken).
  getQuizResult: customerProcedure.query(async ({ ctx }) => {
    const full = await store.getCustomerById(ctx.customer.id);
    return { slugs: (full?.quizResult as string[] | null) ?? null };
  }),
});
