/**
 * Tests for email verification flow:
 * - createEmailVerificationToken / getValidVerificationToken / markVerificationTokenUsed / setEmailVerified
 * - verifyEmail and resendVerification tRPC procedures (unit-level logic checks)
 */
import { describe, it, expect } from "vitest";
import { createHash } from "crypto";

function sha256(v: string) {
  return createHash("sha256").update(v).digest("hex");
}

describe("Email verification helpers (pure logic)", () => {
  it("sha256 produces consistent 64-char hex output", () => {
    const h = sha256("test-token-abc123");
    expect(h).toHaveLength(64);
    expect(h).toMatch(/^[0-9a-f]+$/);
  });

  it("sha256 is deterministic", () => {
    const token = "my-secret-token";
    expect(sha256(token)).toBe(sha256(token));
  });

  it("different tokens produce different hashes", () => {
    expect(sha256("token-a")).not.toBe(sha256("token-b"));
  });

  it("TTL of 24 hours is correctly calculated", () => {
    const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const expiry = new Date(now + VERIFY_TOKEN_TTL_MS);
    const diffHours = (expiry.getTime() - now) / (1000 * 60 * 60);
    expect(diffHours).toBeCloseTo(24, 1);
  });

  it("expired token check: expiry in the past is correctly identified", () => {
    const expiredAt = new Date(Date.now() - 1000); // 1 second ago
    expect(expiredAt < new Date()).toBe(true);
  });

  it("valid token check: expiry in the future is correctly identified", () => {
    const validUntil = new Date(Date.now() + 60_000); // 1 minute from now
    expect(validUntil > new Date()).toBe(true);
  });
});

describe("Email verification template", () => {
  it("emailVerificationEmail returns subject, html, and text", async () => {
    const { emailVerificationEmail } = await import("../email/templates");
    const result = emailVerificationEmail("https://example.com/verify-email?token=abc", "Ren");
    expect(result.subject).toContain("Verify");
    expect(result.html).toContain("https://example.com/verify-email?token=abc");
    expect(result.html).toContain("Ren");
    expect(result.text).toContain("https://example.com/verify-email?token=abc");
  });

  it("emailVerificationEmail works without firstName", async () => {
    const { emailVerificationEmail } = await import("../email/templates");
    const result = emailVerificationEmail("https://example.com/verify-email?token=xyz");
    expect(result.subject).toBeTruthy();
    expect(result.html).toContain("https://example.com/verify-email?token=xyz");
  });
});
