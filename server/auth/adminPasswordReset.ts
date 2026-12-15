import { randomBytes } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import type { User } from "../../drizzle/schema";
import { adminCredentialVersion } from "./credential";
import { sessionSecret } from "../_core/env";

export const ADMIN_PASSWORD_RESET_ISSUER = "reni-cosmetics";
export const ADMIN_PASSWORD_RESET_AUDIENCE = "admin-password-reset";
export const ADMIN_PASSWORD_RESET_PURPOSE = "admin-password-reset";
export const ADMIN_PASSWORD_RESET_TTL_SECONDS = 60 * 60;

export type AdminPasswordResetClaims = {
  userId: number;
  credential: string;
};

/**
 * Creates a purpose-bound token for one existing admin credential version.
 * It is intentionally not a session token and cannot be used for any other
 * audience. One-time use is enforced by the conditional password update.
 */
export async function createAdminPasswordResetToken(
  user: Pick<User, "id" | "passwordHash" | "mfaEnabled" | "mfaSecret">,
): Promise<string> {
  return new SignJWT({
    purpose: ADMIN_PASSWORD_RESET_PURPOSE,
    credential: adminCredentialVersion(user),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ADMIN_PASSWORD_RESET_ISSUER)
    .setAudience(ADMIN_PASSWORD_RESET_AUDIENCE)
    .setSubject(String(user.id))
    .setJti(randomBytes(16).toString("hex"))
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_PASSWORD_RESET_TTL_SECONDS}s`)
    .sign(sessionSecret());
}

/**
 * Verifies issuer, audience, purpose, expiry and the numeric admin subject.
 * No token value is returned to callers or written to logs.
 */
export async function verifyAdminPasswordResetToken(
  token: string,
): Promise<AdminPasswordResetClaims | null> {
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), {
      issuer: ADMIN_PASSWORD_RESET_ISSUER,
      audience: ADMIN_PASSWORD_RESET_AUDIENCE,
    });
    const userId = Number(payload.sub);
    if (
      !Number.isSafeInteger(userId) ||
      userId < 1 ||
      payload.purpose !== ADMIN_PASSWORD_RESET_PURPOSE ||
      typeof payload.credential !== "string" ||
      !payload.credential
    ) {
      return null;
    }
    return { userId, credential: payload.credential };
  } catch {
    return null;
  }
}

/** Fixed trusted origin. Reset URLs must never be built from request headers. */
export function adminPasswordResetUrl(token: string): string {
  return `https://renicosmetics.com/admin/reset-password?token=${encodeURIComponent(token)}`;
}
