import { eq, sql } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { getDb } from "./db";
import {
  marketingPreferences,
  marketingConsentLog,
  customers,
  subscribers,
  abandonedCarts,
} from "../drizzle/schema";
import { sessionSecret, ENV } from "./_core/env";
const normalise = (email: string) => email.trim().toLowerCase();
export async function setMarketingPreference(
  email: string,
  allowed: boolean,
  source: string,
  verifiedResubscribe = false
) {
  email = normalise(email);
  const db = await getDb();
  if (!db) throw Error("Database unavailable");
  return db.transaction(async tx => {
    // The upsert serialises concurrent decisions for the same address.
    const [prior] = await tx
      .select()
      .from(marketingPreferences)
      .where(eq(marketingPreferences.email, email))
      .for("update");
    if (allowed && prior && !prior.allowed && !verifiedResubscribe)
      return false;
    await tx
      .insert(marketingPreferences)
      .values({ email, allowed, source })
      .onDuplicateKeyUpdate({
        set: { allowed, source, updatedAt: new Date() },
      });
    await tx
      .insert(marketingConsentLog)
      .values({
        email,
        allowed,
        source,
        noticeVersion: "2026-09-22-marketing",
      });
    await tx
      .update(customers)
      .set({ acceptsMarketing: allowed })
      .where(eq(customers.email, email));
    await tx
      .update(subscribers)
      .set({ active: allowed })
      .where(eq(subscribers.email, email));
    if (!allowed)
      await tx
        .update(abandonedCarts)
        .set({ acceptsMarketing: false })
        .where(eq(abandonedCarts.email, email));
    return true;
  });
}
export async function maySendOptionalEmail(email: string, requested = false) {
  const db = await getDb();
  if (!db) return false;
  email = normalise(email);
  const [preference] = await db
    .select()
    .from(marketingPreferences)
    .where(eq(marketingPreferences.email, email))
    .limit(1);
  if (preference && !preference.allowed) return false;
  if (requested || preference?.allowed) return true;
  // Existing explicit opt-in flags are honoured until migrated; suppression wins.
  const rows = await db.execute(
    sql`SELECT 1 AS allowed FROM subscribers WHERE email=${email} AND active=1 UNION ALL SELECT 1 FROM customers WHERE email=${email} AND acceptsMarketing=1 UNION ALL SELECT 1 FROM abandonedCarts WHERE email=${email} AND acceptsMarketing=1 LIMIT 1`
  );
  return (rows[0] as unknown as any[]).length > 0;
}
export async function unsubscribeToken(email: string) {
  return new SignJWT({ email: normalise(email) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("reni-marketing")
    .setAudience("unsubscribe")
    .setIssuedAt()
    .setExpirationTime("365d")
    .sign(sessionSecret());
}
export async function emailFromUnsubscribeToken(token: string) {
  const { payload } = await jwtVerify(token, sessionSecret(), {
    issuer: "reni-marketing",
    audience: "unsubscribe",
    algorithms: ["HS256"],
  });
  if (typeof payload.email !== "string")
    throw Error("Invalid unsubscribe link");
  return payload.email;
}
export async function unsubscribeUrl(email: string) {
  return `${(ENV.appUrl || "https://renicosmetics.com").replace(/\/$/, "")}/unsubscribe?token=${encodeURIComponent(await unsubscribeToken(email))}`;
}
