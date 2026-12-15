import { describe, expect, it } from "vitest";
import {
  STAGING_ALLOWED_EMAIL,
  assessStagingRuntime,
  isStagingEmailAllowed,
} from "../shared/stagingSafety";

const safeStaging = {
  NODE_ENV: "staging",
  RENI_STAGING_MODE: "true",
  DATABASE_URL: "mysql://root@127.0.0.1:3312/reni_staging_checkout",
  APP_URL: "http://127.0.0.1:3312",
  RENI_STRIPE_SECRET_KEY: "sk_test_synthetic_not_real",
  STRIPE_WEBHOOK_SECRET: "whsec_test_only",
  RENI_SESSION_SECRET: "x".repeat(32),
} as const;

describe("staging runtime safety boundary", () => {
  it("accepts a loopback-only test-mode process with outbound delivery disabled", () => {
    expect(assessStagingRuntime(safeStaging)).toEqual({ enabled: true, safe: true, issues: [] });
  });

  it("accepts only a port-matched Manus sandbox forwarding origin", () => {
    expect(assessStagingRuntime({
      ...safeStaging,
      PORT: "3315",
      RENI_STAGING_FORWARDED_PORT: "3315",
      APP_URL: "https://3315-i5osxsazgysrelj6pwidk-f07bee46.sg2.manus.computer",
    }).safe).toBe(true);
    const mismatched = assessStagingRuntime({
      ...safeStaging,
      PORT: "3315",
      RENI_STAGING_FORWARDED_PORT: "3316",
      APP_URL: "https://3315-i5osxsazgysrelj6pwidk-f07bee46.sg2.manus.computer",
    });
    expect(mismatched.safe).toBe(false);
    expect(mismatched.issues.join(" ")).toContain("must equal the local staging PORT");
    expect(mismatched.issues.join(" ")).toContain("separate loopback");
  });

  it("rejects production-like database, origin and payment settings", () => {
    const assessment = assessStagingRuntime({
      ...safeStaging,
      DATABASE_URL: "mysql://user:pw@db.example.invalid:3306/production",
      APP_URL: "https://renicosmetics.com",
      RENI_STRIPE_SECRET_KEY: "sk_live_not_allowed",
    });
    expect(assessment.safe).toBe(false);
    expect(assessment.issues.join(" ")).toContain("loopback-only");
    expect(assessment.issues.join(" ")).toContain("separate loopback");
    expect(assessment.issues.join(" ")).toContain("test-mode");
  });

  it("rejects inherited owner notification and scheduler credentials", () => {
    const assessment = assessStagingRuntime({
      ...safeStaging,
      OWNER_EMAIL: "owner@example.test",
      BUILT_IN_FORGE_API_KEY: "provider-key",
      HEARTBEAT_SECRET: "heartbeat-secret",
    });
    expect(assessment.safe).toBe(false);
    expect(assessment.issues.join(" ")).toContain("OWNER_EMAIL");
    expect(assessment.issues.join(" ")).toContain("BUILT_IN_FORGE_API_KEY");
    expect(assessment.issues.join(" ")).toContain("HEARTBEAT_SECRET");
  });

  it("blocks all staging email until a one-address explicit allowlist is enabled", () => {
    expect(isStagingEmailAllowed(STAGING_ALLOWED_EMAIL, safeStaging)).toBe(false);
    const emailEnabled = {
      ...safeStaging,
      RENI_STAGING_TEST_EMAIL_DELIVERY: "true",
      RENI_STAGING_EMAIL_ALLOWLIST: STAGING_ALLOWED_EMAIL,
      RESEND_API_KEY: "re_synthetic_not_real",
    };
    expect(assessStagingRuntime(emailEnabled).safe).toBe(true);
    expect(isStagingEmailAllowed(STAGING_ALLOWED_EMAIL, emailEnabled)).toBe(true);
    expect(isStagingEmailAllowed("other@example.test", emailEnabled)).toBe(false);
    expect(isStagingEmailAllowed(STAGING_ALLOWED_EMAIL, {
      ...emailEnabled,
      RENI_STAGING_EMAIL_ALLOWLIST: `${STAGING_ALLOWED_EMAIL},other@example.test`,
    })).toBe(false);
  });
});
