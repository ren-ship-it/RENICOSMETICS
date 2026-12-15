import {setMarketingPreference} from "../marketing";
/**
 * Data access for customer authentication. Thin wrappers over Drizzle so the
 * auth router stays focused on flow + policy.
 */
import { and, eq, gt, isNull, desc } from "drizzle-orm";
import { getDb, getCustomerByEmail, getCustomerById } from "../db";
import {
  customers,
  passwordResetTokens,
  emailVerificationTokens,
  authAuditLog,
  type Customer,
  type InsertAuthAuditLog,
} from "../../drizzle/schema";

export { getCustomerByEmail, getCustomerById };

export async function createCustomerWithPassword(data: {
  email: string;
  passwordHash: string;
  firstName?: string;
  lastName?: string;
  acceptsMarketing?: boolean;
}): Promise<Customer | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(customers).values({
    email: data.email,
    passwordHash: data.passwordHash,
    firstName: data.firstName,
    lastName: data.lastName,
    acceptsMarketing: data.acceptsMarketing ?? false,
  });
  return getCustomerByEmail(data.email);
}

/** Claim an existing guest record (no password) by setting its password. */
export async function setCustomerPassword(customerId: number, passwordHash: string): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(customers).set({ passwordHash, updatedAt: new Date() }).where(eq(customers.id, customerId));
}

export async function touchLogin(customerId: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(customers).set({ lastLoginAt: new Date() }).where(eq(customers.id, customerId));
}

export async function updateCustomerProfile(
  customerId: number,
  data: Partial<Pick<Customer, "firstName" | "lastName" | "phone" | "address" | "suburb" | "state" | "postcode">>,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(customers).set({ ...data, updatedAt: new Date() }).where(eq(customers.id, customerId));
}

export async function setMarketingConsent(customerId: number, accepts: boolean): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [customer]=await db.select({email:customers.email}).from(customers).where(eq(customers.id,customerId));
  if(!customer)throw Error("Customer unavailable");
  await setMarketingPreference(customer.email,accepts,"account_preferences",true);
}

export async function createResetToken(customerId: number, tokenHash: string, expiresAt: Date): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(passwordResetTokens).values({ customerId, tokenHash, expiresAt });
}

/** Return a valid (unused, unexpired) reset token row by its hash, or undefined. */
export async function getValidResetToken(tokenHash: string) {
  const db = await getDb();
  if (!db) return undefined;
  const [row] = await db
    .select()
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.tokenHash, tokenHash),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return row;
}

export async function markResetTokenUsed(id: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, id));
}

// ── Email Verification ───────────────────────────────────────────────────────

export async function createEmailVerificationToken(customerId: number, tokenHash: string, expiresAt: Date): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Invalidate any previous unused tokens for this customer first.
  await db.update(emailVerificationTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(emailVerificationTokens.customerId, customerId), isNull(emailVerificationTokens.usedAt)));
  await db.insert(emailVerificationTokens).values({ customerId, tokenHash, expiresAt });
}

export async function getValidVerificationToken(tokenHash: string) {
  const db = await getDb();
  if (!db) return undefined;
  const [row] = await db
    .select()
    .from(emailVerificationTokens)
    .where(
      and(
        eq(emailVerificationTokens.tokenHash, tokenHash),
        isNull(emailVerificationTokens.usedAt),
        gt(emailVerificationTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return row;
}

export async function markVerificationTokenUsed(id: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(emailVerificationTokens).set({ usedAt: new Date() }).where(eq(emailVerificationTokens.id, id));
}

export async function setEmailVerified(customerId: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(customers).set({ emailVerified: true, updatedAt: new Date() }).where(eq(customers.id, customerId));
}

export async function auditAuth(entry: InsertAuthAuditLog): Promise<void> {
  const db = await getDb();
  if (!db) return;
  try {
    await db.insert(authAuditLog).values(entry);
  } catch (e) {
    console.warn("[Auth] audit log failed:", e);
  }
}

export async function recentAuthEvents(customerId: number, limit = 10) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(authAuditLog)
    .where(eq(authAuditLog.actorId, String(customerId)))
    .orderBy(desc(authAuditLog.createdAt))
    .limit(limit);
}
export { stageAccountClaim, consumeAccountClaim, consumePasswordReset } from "./accountClaims";
