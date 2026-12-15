import { and, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { customers, users } from "../../drizzle/schema";
import { getDb } from "../db";
import { hashPassword, passwordNeedsRehash } from "./password";
/** Call only after password (and staff MFA) verification. Never overwrite a concurrent reset. */
export async function upgradePassword(
  kind: "customer" | "admin",
  id: number,
  password: string,
  stored: string | null
) {
  if (!passwordNeedsRehash(stored)) return stored;
  const db = await getDb();
  if (!db) throw Error("Database unavailable");
  const table = kind === "customer" ? customers : users,
    newHash = await hashPassword(password);
  const [result] = await db
    .update(table)
    .set({ passwordHash: newHash })
    .where(and(eq(table.id, id), eq(table.passwordHash, stored!)));
  if (result.affectedRows !== 1)
    throw new TRPCError({
      code: "CONFLICT",
      message: "Your credentials changed during sign-in. Please sign in again.",
    });
  return newHash;
}
