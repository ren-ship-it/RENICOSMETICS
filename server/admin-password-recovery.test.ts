import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { sessionSecret } from "./_core/env";
import { adminCredentialVersion } from "./auth/credential";
import {
  ADMIN_PASSWORD_RESET_AUDIENCE,
  ADMIN_PASSWORD_RESET_ISSUER,
  ADMIN_PASSWORD_RESET_PURPOSE,
  adminPasswordResetUrl,
  createAdminPasswordResetToken,
  verifyAdminPasswordResetToken,
} from "./auth/adminPasswordReset";

const fixtureAdmin = {
  id: 42,
  passwordHash: "scrypt$131072$0123456789abcdef0123456789abcdef$0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  mfaEnabled: false,
  mfaSecret: null,
};

describe("admin password recovery security", () => {
  it("creates a purpose-bound, current-credential reset token for the fixed HTTPS origin", async () => {
    const token = await createAdminPasswordResetToken(fixtureAdmin as any);
    const verified = await verifyAdminPasswordResetToken(token);
    expect(verified).toEqual({
      userId: fixtureAdmin.id,
      credential: adminCredentialVersion(fixtureAdmin),
    });
    const url = adminPasswordResetUrl(token);
    expect(url.startsWith("https://renicosmetics.com/admin/reset-password?token=")).toBe(true);
    expect(url).not.toContain("localhost");
  });

  it("rejects expired, tampered, wrong-audience and wrong-purpose tokens", async () => {
    const credential = adminCredentialVersion(fixtureAdmin);
    const expired = await new SignJWT({ purpose: ADMIN_PASSWORD_RESET_PURPOSE, credential })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(ADMIN_PASSWORD_RESET_ISSUER)
      .setAudience(ADMIN_PASSWORD_RESET_AUDIENCE)
      .setSubject(String(fixtureAdmin.id))
      .setIssuedAt()
      .setExpirationTime("-1s")
      .sign(sessionSecret());
    expect(await verifyAdminPasswordResetToken(expired)).toBeNull();

    const wrongAudience = await new SignJWT({ purpose: ADMIN_PASSWORD_RESET_PURPOSE, credential })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(ADMIN_PASSWORD_RESET_ISSUER)
      .setAudience("customer-password-reset")
      .setSubject(String(fixtureAdmin.id))
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(sessionSecret());
    expect(await verifyAdminPasswordResetToken(wrongAudience)).toBeNull();

    const wrongPurpose = await new SignJWT({ purpose: "customer-password-reset", credential })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(ADMIN_PASSWORD_RESET_ISSUER)
      .setAudience(ADMIN_PASSWORD_RESET_AUDIENCE)
      .setSubject(String(fixtureAdmin.id))
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(sessionSecret());
    expect(await verifyAdminPasswordResetToken(wrongPurpose)).toBeNull();

    const valid = await createAdminPasswordResetToken(fixtureAdmin as any);
    expect(await verifyAdminPasswordResetToken(`${valid}x`)).toBeNull();
  });

  it("retains atomic replay protection, admin-only boundaries and no-referrer safeguards in source", () => {
    const dbSource = readFileSync(new URL("./db.ts", import.meta.url), "utf8");
    const routerSource = readFileSync(new URL("./auth/adminRouter.ts", import.meta.url), "utf8");
    const serverSource = readFileSync(new URL("./_core/index.ts", import.meta.url), "utf8");
    // Round 4 moved the limiter registrations into rateLimits.ts (installed from index.ts).
    const limiterSource = readFileSync(new URL("./_core/rateLimits.ts", import.meta.url), "utf8");
    const resetPage = readFileSync(new URL("../client/src/pages/admin/AdminResetPassword.tsx", import.meta.url), "utf8");
    const customerRouter = readFileSync(new URL("./auth/router.ts", import.meta.url), "utf8");

    expect(dbSource).toContain("consumeAdminPasswordReset");
    expect(dbSource).toContain("eq(users.passwordHash, user.passwordHash)");
    expect(dbSource).toContain("eq(users.mfaEnabled, user.mfaEnabled)");
    expect(dbSource).toContain("mfaSecretConstraint");
    expect(dbSource).toContain("result.affectedRows === 1");
    expect(routerSource).toContain("requestPasswordReset");
    expect(routerSource).toContain("resetPassword");
    expect(routerSource).toContain("getPasswordAdminByEmail");
    expect(routerSource).toContain("consumeAdminPasswordReset");
    expect(routerSource).not.toContain("customerAuth.requestPasswordReset");
    expect(customerRouter).not.toContain("adminPasswordResetUrl");
    expect(limiterSource).toContain('"adminAuth.requestPasswordReset", "adminAuth.resetPassword"');
    expect(serverSource).toContain("installApiRateLimits(app,");
    expect(serverSource).toContain('"Referrer-Policy", "no-referrer"');
    expect(resetPage).toContain('window.history.replaceState({}, document.title, "/admin/reset-password")');
    expect(resetPage).not.toContain("signAdminSession");
  });

  it("keeps recovery and first-party admin sessions compatible with the current users table", () => {
    const dbSource = readFileSync(new URL("./db.ts", import.meta.url), "utf8");
    const contextSource = readFileSync(new URL("./_core/context.ts", import.meta.url), "utf8");
    const projection = dbSource.match(/const compatibleAdminUserColumns = \{([\s\S]*?)\n\};/)?.[1] ?? "";

    expect(projection).toContain("passwordHash: users.passwordHash");
    expect(projection).toContain("mfaSecret: users.mfaSecret");
    expect(projection).not.toContain("mfaPendingSecret");
    expect(projection).not.toContain("mfaPendingExpiresAt");
    expect(dbSource).toContain("getCompatibleAdminUserById");
    expect(dbSource).toContain("db.select(compatibleAdminUserColumns)");
    expect(contextSource).toContain("getCompatibleAdminUserById");
  });

  it("limits the missing suppression-table exception to administrator recovery", () => {
    const routerSource = readFileSync(new URL("./auth/adminRouter.ts", import.meta.url), "utf8");
    const emailSource = readFileSync(new URL("./email/index.ts", import.meta.url), "utf8");
    const webhookSource = readFileSync(new URL("./email/webhook.ts", import.meta.url), "utf8");

    expect(routerSource).toContain("adminPasswordRecovery: true");
    expect(emailSource).toContain("adminPasswordRecovery?: true");
    expect(emailSource).toContain("allowMissingTable: args.adminPasswordRecovery === true");
    expect(webhookSource).toContain("if(allowMissingTable&&isMissingEmailSuppressionsTableError(error))");
    expect(webhookSource).toContain("throw error;");
  });

  it("uses the approved proportionate wordmark on admin access and transactional email shells", () => {
    const adminBrand = readFileSync(new URL("../client/src/components/AdminBrand.tsx", import.meta.url), "utf8");
    const adminCss = readFileSync(new URL("../client/src/admin.css", import.meta.url), "utf8");
    const templates = readFileSync(new URL("./email/templates.ts", import.meta.url), "utf8");

    expect(adminBrand).toContain('className={`atelier-wordmark');
    expect(adminBrand).toContain('variant === "light" ? "atelier-wordmark-light" : ""');
    expect(adminBrand).toContain('data-brand-source="approved-customer-wordmark"');
    expect(adminCss).toContain("Approved customer wordmarks are alpha-cropped horizontal assets");
    expect(adminCss).not.toContain("The canvas always keeps a 1:1 aspect ratio");
    expect(templates).toContain('role="img" aria-label="Reni Cosmetics"');
    expect(templates).toContain("font-family:Georgia,'Times New Roman',serif");
  });
});
