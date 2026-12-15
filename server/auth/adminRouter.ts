import {encryptMfaSecret,decryptMfaSecret,mfaEncryptionConfigured} from "./mfaEncryption";
import {upgradePassword} from "./rehash";
import { adminCredentialVersion } from "./credential";
import { getDb } from "../db";
import { users } from "../../drizzle/schema";
import { and, eq } from "drizzle-orm";
/**
 * First-party admin authentication router (parallel to Manus OAuth).
 *
 * Brand-owned email + password login for the admin panel. On success it issues
 * a short-lived admin session cookie; the tRPC context resolves it into
 * `ctx.user`, so the rest of the admin surface is unchanged. Hardened with
 * non-enumerating responses, audit logging and rate limiting (Express layer).
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, adminProcedure, router } from "../_core/trpc";
import { getSessionCookieOptions } from "../_core/cookies";
import { deriveRequestContext } from "../analytics/pseudonymise";
import { consumeAdminPasswordReset, getPasswordAdminByEmail, getUserById, setUserMfa } from "../db";
import { hashPassword, validatePasswordStrength, verifyPassword } from "./password";
import { signAdminSession, ADMIN_COOKIE_NAME, ADMIN_SESSION_MAX_AGE_MS } from "./adminSession";
import { auditAuth } from "./store";
import { generateBase32Secret, verifyTotp, otpauthUri } from "./totp";
import { createAdminPasswordResetToken, adminPasswordResetUrl, verifyAdminPasswordResetToken } from "./adminPasswordReset";
import { sendEmail } from "../email";
import { adminPasswordResetEmail } from "../email/templates";

const adminEmailSchema = z.string().trim().toLowerCase().email().max(254);

export const adminAuthRouter = router({
  login: publicProcedure
    .input(z.object({ email: adminEmailSchema, password: z.string().min(1).max(200), code: z.string().max(10).optional() }))
    .mutation(async ({ ctx, input }) => {
      const rc = deriveRequestContext(ctx.req);
      const user = await getPasswordAdminByEmail(input.email);
      const ok = user && user.role === "admin" ? await verifyPassword(input.password, user.passwordHash) : false;

      if (!user || user.role !== "admin" || !ok) {
        await auditAuth({ actorType: "admin", email: input.email, event: "login_fail", success: false, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500) });
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Incorrect email or password." });
      }

      // Enforce MFA when enabled. The UI prompts for a code on MFA_REQUIRED.
      if (user.mfaEnabled) {
        if (!input.code) throw new TRPCError({ code: "UNAUTHORIZED", message: "MFA_REQUIRED" });
        if (!verifyTotp(decryptMfaSecret(user.mfaSecret), input.code)) {
          await auditAuth({ actorType: "admin", actorId: String(user.id), email: user.email, event: "login_fail", success: false, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500), detail: "bad mfa code" });
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid authentication code." });
        }
      }

      if(user.mfaEnabled && user.mfaSecret && !user.mfaSecret.startsWith("enc:") && mfaEncryptionConfigured()){const encrypted=encryptMfaSecret(user.mfaSecret);const conn=await getDb();if(conn)await conn.update(users).set({mfaSecret:encrypted}).where(and(eq(users.id,user.id),eq(users.mfaSecret,user.mfaSecret),eq(users.mfaEnabled,true)));user.mfaSecret=encrypted;}
      user.passwordHash = await upgradePassword("admin",user.id,input.password,user.passwordHash);
      const token = await signAdminSession(user.id, adminCredentialVersion(user));
      ctx.res.cookie(ADMIN_COOKIE_NAME, token, { ...getSessionCookieOptions(ctx.req), maxAge: ADMIN_SESSION_MAX_AGE_MS });
      await auditAuth({ actorType: "admin", actorId: String(user.id), email: user.email, event: "login_success", success: true, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500) });
      return { success: true } as const;
    }),

  /**
   * Deliberately non-enumerating privileged recovery request. The raw token is
   * only delivered to the admin's existing email inbox, never returned to the
   * caller or persisted in application storage.
   */
  requestPasswordReset: publicProcedure
    .input(z.object({ email: adminEmailSchema }))
    .mutation(async ({ ctx, input }) => {
      const rc = deriveRequestContext(ctx.req);
      const user = await getPasswordAdminByEmail(input.email);
      if (user?.role === "admin" && user.passwordHash) {
        const token = await createAdminPasswordResetToken(user);
        const accepted = await sendEmail({
          to: user.email!,
          purpose: "transactional",
          adminPasswordRecovery: true,
          idempotencyKey: `admin-password-reset:${user.id}:${adminCredentialVersion(user)}`,
          ...adminPasswordResetEmail(adminPasswordResetUrl(token)),
        });
        await auditAuth({
          actorType: "admin",
          actorId: String(user.id),
          email: user.email,
          event: "admin_password_reset_request",
          success: accepted,
          ipHash: rc.ipHash,
          userAgent: rc.userAgent?.slice(0, 500),
          detail: accepted ? "provider_accepted" : "delivery_unavailable",
        });
      } else {
        await auditAuth({
          actorType: "anonymous",
          email: input.email,
          event: "admin_password_reset_request",
          success: false,
          ipHash: rc.ipHash,
          userAgent: rc.userAgent?.slice(0, 500),
          detail: "no_eligible_admin",
        });
      }
      return { ok: true } as const;
    }),

  /**
   * Changes only the password after a valid, one-hour, purpose-bound reset
   * token is presented. The conditional database update enforces single use
   * across concurrent submissions and invalidates existing admin sessions by
   * changing the credential version. It never changes role or MFA state.
   */
  resetPassword: publicProcedure
    .input(z.object({ token: z.string().min(10).max(4096), password: z.string().min(8).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const rc = deriveRequestContext(ctx.req);
      const claims = await verifyAdminPasswordResetToken(input.token);
      if (!claims) {
        await auditAuth({ actorType: "anonymous", event: "admin_password_reset", success: false, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500), detail: "invalid_token" });
        throw new TRPCError({ code: "BAD_REQUEST", message: "This reset link is invalid, expired or has already been used." });
      }
      const strengthError = validatePasswordStrength(input.password);
      if (strengthError) throw new TRPCError({ code: "BAD_REQUEST", message: strengthError });

      const nextPasswordHash = await hashPassword(input.password);
      const consumed = await consumeAdminPasswordReset(claims.userId, claims.credential, nextPasswordHash);
      if (!consumed) {
        await auditAuth({ actorType: "admin", actorId: String(claims.userId), event: "admin_password_reset", success: false, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500), detail: "stale_or_replayed" });
        throw new TRPCError({ code: "BAD_REQUEST", message: "This reset link is invalid, expired or has already been used." });
      }

      // Do not create a replacement session. The password-hash change makes
      // every earlier first-party admin session fail credential validation.
      ctx.res.clearCookie(ADMIN_COOKIE_NAME, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
      await auditAuth({ actorType: "admin", actorId: String(claims.userId), event: "admin_password_reset", success: true, ipHash: rc.ipHash, userAgent: rc.userAgent?.slice(0, 500) });
      return { ok: true } as const;
    }),

  logout: publicProcedure.mutation(({ ctx }) => {
    ctx.res.clearCookie(ADMIN_COOKIE_NAME, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
    if (ctx.user) {
      auditAuth({ actorType: "admin", actorId: String(ctx.user.id), email: ctx.user.email, event: "logout", success: true }).catch(() => {});
    }
    return { success: true } as const;
  }),

  // ── MFA enrollment (requires an authenticated admin session) ─────────────
  mfaStatus: adminProcedure.query(({ ctx }) => ({ enabled: !!ctx.user.mfaEnabled })),

  // Generate a pending secret + otpauth URI to add to an authenticator app.
  mfaBeginEnroll: adminProcedure.mutation(async ({ ctx }) => {
    const current = await getUserById(ctx.user.id);
    if (current?.mfaEnabled) throw new TRPCError({ code: "BAD_REQUEST", message: "Disable your existing factor with its current code before enrolling a replacement." });
    if(!mfaEncryptionConfigured())throw new TRPCError({code:"PRECONDITION_FAILED",message:"Configure the server MFA encryption key before enrolling."});
    const secret = generateBase32Secret();
    // Store as pending (enabled stays false until a code is confirmed).
    const conn = await getDb();
    if (!conn) throw new Error("Database unavailable");
    await conn.update(users).set({ mfaPendingSecret: encryptMfaSecret(secret), mfaPendingExpiresAt: new Date(Date.now() + 10 * 60_000) }).where(eq(users.id, ctx.user.id));
    return { secret, otpauthUri: otpauthUri(secret, ctx.user.email ?? "admin") };
  }),

  // Confirm the first code to switch MFA on.
  mfaConfirm: adminProcedure
    .input(z.object({ code: z.string().min(6).max(6) }))
    .mutation(async ({ ctx, input }) => {
      const user = await getUserById(ctx.user.id);
      if (user?.mfaEnabled || !user?.mfaPendingSecret || !user.mfaPendingExpiresAt || user.mfaPendingExpiresAt <= new Date()) throw new TRPCError({ code: "BAD_REQUEST", message: "Start enrollment first." });
      if (!verifyTotp(decryptMfaSecret(user.mfaPendingSecret), input.code)) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid authentication code. Try again." });
      }
      await setUserMfa(ctx.user.id, encryptMfaSecret(decryptMfaSecret(user.mfaPendingSecret)!), true);
      const refreshed=(await getUserById(ctx.user.id))!;ctx.res.cookie(ADMIN_COOKIE_NAME,await signAdminSession(refreshed.id,adminCredentialVersion(refreshed)),{...getSessionCookieOptions(ctx.req),maxAge:ADMIN_SESSION_MAX_AGE_MS});
      await auditAuth({ actorType: "admin", actorId: String(ctx.user.id), email: ctx.user.email, event: "mfa_enabled", success: true });
      return { ok: true };
    }),

  // Disable MFA (requires a current valid code).
  mfaDisable: adminProcedure
    .input(z.object({ code: z.string().min(6).max(6) }))
    .mutation(async ({ ctx, input }) => {
      const user = await getUserById(ctx.user.id);
      if (!user?.mfaEnabled) return { ok: true };
      if (!verifyTotp(decryptMfaSecret(user.mfaSecret), input.code)) throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid authentication code." });
      await setUserMfa(ctx.user.id, null, false);
      const refreshed=(await getUserById(ctx.user.id))!;ctx.res.cookie(ADMIN_COOKIE_NAME,await signAdminSession(refreshed.id,adminCredentialVersion(refreshed)),{...getSessionCookieOptions(ctx.req),maxAge:ADMIN_SESSION_MAX_AGE_MS});
      await auditAuth({ actorType: "admin", actorId: String(ctx.user.id), email: ctx.user.email, event: "mfa_disabled", success: true });
      return { ok: true };
    }),
});
