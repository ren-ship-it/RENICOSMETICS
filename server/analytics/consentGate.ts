import { SignJWT, jwtVerify } from "jose";
import { parse } from "cookie";
import { and, desc, eq } from "drizzle-orm";
import type { Request } from "express";
import { sessionSecret } from "../_core/env";
import { getDb } from "../db";
import { consentRecords } from "../../drizzle/schema";
import { POLICY_VERSION } from "../../shared/analytics/registry";
export const CONSENT_COOKIE = "reni_analytics_consent";
export const CONSENT_MAX_AGE = 180 * 24 * 60 * 60 * 1000;
export async function signConsent(visitorId: string) {
  return new SignJWT({ visitorId, version: POLICY_VERSION })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("reni-cosmetics")
    .setAudience("analytics-consent")
    .setIssuedAt()
    .setExpirationTime("180d")
    .sign(sessionSecret());
}
export async function verifyConsentCookie(req: Request, visitorId: string) {
  try {
    const token = parse(req.headers.cookie ?? "")[CONSENT_COOKIE];
    if (!token) return false;
    const { payload } = await jwtVerify(token, sessionSecret(), {
      issuer: "reni-cosmetics",
      audience: "analytics-consent",
      algorithms: ["HS256"],
    });
    return (
      payload.visitorId === visitorId && payload.version === POLICY_VERSION
    );
  } catch {
    return false;
  }
}
export async function latestConsent(req: Request, visitorId: string) {
  if (!(await verifyConsentCookie(req, visitorId))) return null;
  const db = await getDb();
  if (!db) return null;
  const [record] = await db
    .select()
    .from(consentRecords)
    .where(
      and(
        eq(consentRecords.visitorId, visitorId),
        eq(consentRecords.policyVersion, POLICY_VERSION)
      )
    )
    .orderBy(desc(consentRecords.id))
    .limit(1);
  return record && record.createdAt.getTime() > Date.now() - CONSENT_MAX_AGE
    ? record
    : null;
}
