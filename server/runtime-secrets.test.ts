import { describe, expect, it } from "vitest";
import {
  RENI_SESSION_SECRET,
  RENI_STRIPE_SECRET_KEY,
  resolveSessionSecretConfiguration,
  resolveStripeSecretConfiguration,
  validateSessionSecret,
  validateStripeSecret,
} from "@shared/runtimeSecrets";

describe("Reni custom runtime secret precedence", () => {
  const validSession = "a-validated-session-secret-with-at-least-32-bytes";
  const legacySession = "legacy-session-secret-with-at-least-32-bytes";
  const customStripe = "sk_test_custom_placeholder_for_resolution_only";
  const legacyStripe = "sk_test_legacy_placeholder_for_resolution_only";

  it("uses RENI_SESSION_SECRET before JWT_SECRET when the custom name is supplied", () => {
    const configuration = resolveSessionSecretConfiguration({
      [RENI_SESSION_SECRET]: validSession,
      JWT_SECRET: legacySession,
    });
    expect(configuration.source).toBe(RENI_SESSION_SECRET);
    expect(configuration.customProvided).toBe(true);
    expect(validateSessionSecret(configuration)).toBe(validSession);
  });

  it("fails closed instead of falling back when an explicitly supplied custom session secret is short", () => {
    const configuration = resolveSessionSecretConfiguration({
      [RENI_SESSION_SECRET]: "short",
      JWT_SECRET: legacySession,
    });
    expect(() => validateSessionSecret(configuration)).toThrow("RENI_SESSION_SECRET");
    expect(() => validateSessionSecret(configuration)).toThrow("JWT_SECRET is ignored");
  });

  it("uses JWT_SECRET only when the custom session name is absent", () => {
    const configuration = resolveSessionSecretConfiguration({ JWT_SECRET: legacySession });
    expect(configuration.customProvided).toBe(false);
    expect(validateSessionSecret(configuration)).toBe(legacySession);
  });

  it("uses RENI_STRIPE_SECRET_KEY before STRIPE_SECRET_KEY when the custom name is supplied", () => {
    const configuration = resolveStripeSecretConfiguration({
      [RENI_STRIPE_SECRET_KEY]: customStripe,
      STRIPE_SECRET_KEY: legacyStripe,
    });
    expect(configuration.source).toBe(RENI_STRIPE_SECRET_KEY);
    expect(configuration.customProvided).toBe(true);
    expect(validateStripeSecret(configuration)).toBe(customStripe);
  });

  it("fails closed instead of falling back when an explicitly supplied custom Stripe key is empty", () => {
    const configuration = resolveStripeSecretConfiguration({
      [RENI_STRIPE_SECRET_KEY]: "",
      STRIPE_SECRET_KEY: legacyStripe,
    });
    expect(() => validateStripeSecret(configuration)).toThrow("RENI_STRIPE_SECRET_KEY");
    expect(() => validateStripeSecret(configuration)).toThrow("STRIPE_SECRET_KEY is ignored");
  });

  it("uses STRIPE_SECRET_KEY only when the custom Stripe name is absent", () => {
    const configuration = resolveStripeSecretConfiguration({ STRIPE_SECRET_KEY: legacyStripe });
    expect(configuration.customProvided).toBe(false);
    expect(validateStripeSecret(configuration)).toBe(legacyStripe);
  });
});
