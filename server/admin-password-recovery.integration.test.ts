import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SignJWT } from "jose";
import { and, eq, like } from "drizzle-orm";

const testDatabaseUrl = process.env.ADMIN_RECOVERY_TEST_DATABASE_URL;
if (testDatabaseUrl) {
  const parsed = new URL(testDatabaseUrl);
  const allowedSchemas = new Set(['/reni_audit', '/reni_admin_recovery']);
  if (!['localhost', '127.0.0.1'].includes(parsed.hostname) || !allowedSchemas.has(parsed.pathname)) {
    throw new Error('Admin recovery integration tests require a named isolated local recovery database');
  }
  process.env.DATABASE_URL = testDatabaseUrl;
}

const emailCalls = vi.hoisted((): Array<{ to: string; text: string }> => []);
vi.mock("./email", () => ({
  sendEmail: vi.fn(async (message: { to: string; text: string }) => {
    emailCalls.push(message);
    return true;
  }),
  isEmailConfigured: () => true,
  appOrigin: () => "https://shop.example.test",
}));

import { appRouter } from "./routers";
import { getDb } from "./db";
import { users } from "../drizzle/schema";
import { hashPassword, verifyPassword } from "./auth/password";
import { ADMIN_COOKIE_NAME, signAdminSession } from "./auth/adminSession";
import { adminCredentialVersion } from "./auth/credential";
import { createContext, type TrpcContext } from "./_core/context";
import { sessionSecret } from "./_core/env";
import {
  ADMIN_PASSWORD_RESET_AUDIENCE,
  ADMIN_PASSWORD_RESET_ISSUER,
  ADMIN_PASSWORD_RESET_PURPOSE,
} from "./auth/adminPasswordReset";
import { signCustomerSession } from "./auth/session";

const canRun = Boolean(testDatabaseUrl);
const emailPrefix = "admin-reset-";

function context(): TrpcContext {
  return {
    req: { ip: "127.0.0.1", headers: { "user-agent": "admin-reset-integration" } },
    res: { cookie: vi.fn(), clearCookie: vi.fn() },
    user: null,
    customer: null,
  } as unknown as TrpcContext;
}

async function seedAdmin(email: string) {
  const db = await getDb();
  if (!db) throw new Error("Test database unavailable");
  const passwordHash = await hashPassword("ExistingPass123");
  const [result] = await db.insert(users).values({
    openId: `local:${email}`,
    email,
    name: "Recovery Test Admin",
    loginMethod: "password",
    role: "admin",
    staffRole: "owner",
    passwordHash,
    mfaEnabled: false,
    mfaSecret: null,
  });
  const [user] = await db.select().from(users).where(eq(users.id, Number(result.insertId)));
  return user;
}

function tokenFromLastEmail() {
  const message = emailCalls.at(-1);
  if (!message) throw new Error("Expected a reset email in the test provider");
  const match = message.text.match(/https:\/\/renicosmetics\.com\/admin\/reset-password\?token=([^\s]+)/);
  if (!match) throw new Error("Expected a signed reset URL in the test email");
  return decodeURIComponent(match[1]);
}

async function issueReset(email: string) {
  const caller = appRouter.createCaller(context());
  await caller.adminAuth.requestPasswordReset({ email });
  return tokenFromLastEmail();
}

const suite = canRun ? describe : describe.skip;
suite("admin password recovery integration", () => {
  beforeEach(async () => {
    const db = await getDb();
    await db?.delete(users).where(like(users.email, `${emailPrefix}%@example.test`));
    emailCalls.splice(0, emailCalls.length);
  });

  afterAll(async () => {
    const db = await getDb();
    await db?.delete(users).where(like(users.email, `${emailPrefix}%@example.test`));
  });

  it("is non-enumerating, issues a signed token only to an eligible admin, and invalidates old sessions after completion", async () => {
    const admin = await seedAdmin(`${emailPrefix}one@example.test`);
    const caller = appRouter.createCaller(context());
    await expect(caller.adminAuth.requestPasswordReset({ email: "nobody@example.test" })).resolves.toEqual({ ok: true });
    expect(emailCalls).toHaveLength(0);

    const oldSession = await signAdminSession(admin.id, adminCredentialVersion(admin));
    const priorContext = await createContext({
      req: { headers: { cookie: `${ADMIN_COOKIE_NAME}=${oldSession}` } },
      res: {} as any,
    } as any);
    expect(priorContext.user?.id).toBe(admin.id);

    const token = await issueReset(admin.email!);
    expect(emailCalls).toHaveLength(1);
    expect(emailCalls[0].to).toBe(admin.email);
    const resetContext = context();
    const resetCaller = appRouter.createCaller(resetContext);
    await expect(resetCaller.adminAuth.resetPassword({ token, password: "NewAdminPass123" })).resolves.toEqual({ ok: true });
    expect((resetContext.res.clearCookie as any)).toHaveBeenCalledWith(ADMIN_COOKIE_NAME, expect.any(Object));

    const db = await getDb();
    const [updated] = await db!.select().from(users).where(eq(users.id, admin.id));
    expect(await verifyPassword("NewAdminPass123", updated.passwordHash)).toBe(true);
    expect(updated.role).toBe("admin");
    expect(updated.staffRole).toBe("owner");
    expect(updated.mfaEnabled).toBe(false);
    expect(updated.mfaSecret).toBeNull();

    const invalidatedContext = await createContext({
      req: { headers: { cookie: `${ADMIN_COOKIE_NAME}=${oldSession}` } },
      res: {} as any,
    } as any);
    expect(invalidatedContext.user).toBeNull();
  }, 30_000);

  it("rejects expired, tampered, customer and replayed tokens", async () => {
    const admin = await seedAdmin(`${emailPrefix}two@example.test`);
    const caller = appRouter.createCaller(context());
    const expired = await new SignJWT({
      purpose: ADMIN_PASSWORD_RESET_PURPOSE,
      credential: adminCredentialVersion(admin),
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(ADMIN_PASSWORD_RESET_ISSUER)
      .setAudience(ADMIN_PASSWORD_RESET_AUDIENCE)
      .setSubject(String(admin.id))
      .setIssuedAt()
      .setExpirationTime("-1s")
      .sign(sessionSecret());
    await expect(caller.adminAuth.resetPassword({ token: expired, password: "ValidPass123" })).rejects.toThrow(/invalid, expired or has already been used/i);

    const valid = await issueReset(admin.email!);
    await expect(caller.adminAuth.resetPassword({ token: `${valid}x`, password: "ValidPass123" })).rejects.toThrow(/invalid, expired or has already been used/i);

    const customerToken = await signCustomerSession({ customerId: 1, credential: "customer-credential" });
    await expect(caller.adminAuth.resetPassword({ token: customerToken, password: "ValidPass123" })).rejects.toThrow(/invalid, expired or has already been used/i);

    await expect(caller.adminAuth.resetPassword({ token: valid, password: "ValidPass123" })).resolves.toEqual({ ok: true });
    await expect(caller.adminAuth.resetPassword({ token: valid, password: "AnotherPass123" })).rejects.toThrow(/invalid, expired or has already been used/i);
  }, 30_000);

  it("allows exactly one concurrent consumption of the same token", async () => {
    const admin = await seedAdmin(`${emailPrefix}three@example.test`);
    const token = await issueReset(admin.email!);
    const first = appRouter.createCaller(context()).adminAuth.resetPassword({ token, password: "ConcurrentOne123" });
    const second = appRouter.createCaller(context()).adminAuth.resetPassword({ token, password: "ConcurrentTwo123" });
    const results = await Promise.allSettled([first, second]);
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter(result => result.status === "rejected")).toHaveLength(1);

    const db = await getDb();
    const [updated] = await db!.select().from(users).where(and(eq(users.id, admin.id), eq(users.role, "admin")));
    const matches = await Promise.all([
      verifyPassword("ConcurrentOne123", updated.passwordHash),
      verifyPassword("ConcurrentTwo123", updated.passwordHash),
    ]);
    expect(matches.filter(Boolean)).toHaveLength(1);
  }, 45_000);
});
