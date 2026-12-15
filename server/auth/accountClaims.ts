import { and, eq, gt } from "drizzle-orm";
import { getDb } from "../db";
import {
  accountClaims,
  customers,
  passwordResetTokens,
} from "../../drizzle/schema";

/** A signup stores a pending claim, never a password on a guest's live record. */
export async function stageAccountClaim(
  input: {
    email: string;
    firstName?: string;
    lastName?: string;
    acceptsMarketing: boolean;
  },
  tokenHash: string,
  expiresAt: Date,
  passwordHash: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async tx => {
    await tx
      .insert(customers)
      .values({
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
      })
      .onDuplicateKeyUpdate({ set: { email: input.email } });
    const [customer] = await tx
      .select()
      .from(customers)
      .where(eq(customers.email, input.email))
      .for("update");
    if (customer.passwordHash) return false;
    await tx
      .insert(accountClaims)
      .values({
        tokenHash,
        customerId: customer.id,
        passwordHash,
        expiresAt,
        acceptsMarketing: input.acceptsMarketing,
      });
    return true;
  });
}

export async function consumeAccountClaim(tokenHash: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  // Read immutable customer id first; all claim writers lock the customer first.
  const [claim] = await db
    .select()
    .from(accountClaims)
    .where(eq(accountClaims.tokenHash, tokenHash));
  if (!claim) return false;
  return db.transaction(async tx => {
    const [customer] = await tx
      .select()
      .from(customers)
      .where(eq(customers.id, claim.customerId))
      .for("update");
    const [live] = await tx
      .select()
      .from(accountClaims)
      .where(
        and(
          eq(accountClaims.tokenHash, tokenHash),
          gt(accountClaims.expiresAt, new Date())
        )
      )
      .for("update");
    if (!live || !customer || customer.passwordHash) return false;
    await tx
      .update(customers)
      .set({
        passwordHash: live.passwordHash,
        emailVerified: true,
        acceptsMarketing: live.acceptsMarketing,
      })
      .where(eq(customers.id, customer.id));
    await tx
      .delete(accountClaims)
      .where(eq(accountClaims.customerId, customer.id));
    return true;
  });
}

export async function consumePasswordReset(
  tokenHash: string,
  passwordHash: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async tx => {
    const [token] = await tx
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash))
      .for("update");
    if (!token || token.usedAt || token.expiresAt <= new Date()) return false;
    await tx
      .update(customers)
      .set({ passwordHash, emailVerified: true, updatedAt: new Date() })
      .where(eq(customers.id, token.customerId));
    await tx
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.customerId, token.customerId));
    return true;
  });
}
