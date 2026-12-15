export const RENI_SESSION_SECRET = "RENI_SESSION_SECRET";
export const LEGACY_SESSION_SECRET = "JWT_SECRET";
export const RENI_STRIPE_SECRET_KEY = "RENI_STRIPE_SECRET_KEY";
export const LEGACY_STRIPE_SECRET_KEY = "STRIPE_SECRET_KEY";

type Environment = Record<string, string | undefined>;

export type RuntimeSecretSource =
  | typeof RENI_SESSION_SECRET
  | typeof LEGACY_SESSION_SECRET
  | typeof RENI_STRIPE_SECRET_KEY
  | typeof LEGACY_STRIPE_SECRET_KEY;

export interface SessionSecretConfiguration {
  value: string;
  source: typeof RENI_SESSION_SECRET | typeof LEGACY_SESSION_SECRET;
  customProvided: boolean;
}

export interface StripeSecretConfiguration {
  value: string;
  source: typeof RENI_STRIPE_SECRET_KEY | typeof LEGACY_STRIPE_SECRET_KEY;
  customProvided: boolean;
}

function isExplicitlyProvided(environment: Environment, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(environment, key);
}

/**
 * Chooses the session-signing secret without validating it. Validation is kept
 * separate so server boot remains the single fail-closed boundary.
 */
export function resolveSessionSecretConfiguration(
  environment: Environment = process.env,
): SessionSecretConfiguration {
  const customProvided = isExplicitlyProvided(environment, RENI_SESSION_SECRET);
  return customProvided
    ? {
        value: environment[RENI_SESSION_SECRET] ?? "",
        source: RENI_SESSION_SECRET,
        customProvided: true,
      }
    : {
        value: environment[LEGACY_SESSION_SECRET] ?? "",
        source: LEGACY_SESSION_SECRET,
        customProvided: false,
      };
}

/**
 * Chooses the Stripe secret without contacting Stripe. An explicitly supplied
 * custom name always wins, even when it is blank, so a bad custom value can
 * never silently fall back to the legacy integration credential.
 */
export function resolveStripeSecretConfiguration(
  environment: Environment = process.env,
): StripeSecretConfiguration {
  const customProvided = isExplicitlyProvided(environment, RENI_STRIPE_SECRET_KEY);
  return customProvided
    ? {
        value: environment[RENI_STRIPE_SECRET_KEY] ?? "",
        source: RENI_STRIPE_SECRET_KEY,
        customProvided: true,
      }
    : {
        value: environment[LEGACY_STRIPE_SECRET_KEY] ?? "",
        source: LEGACY_STRIPE_SECRET_KEY,
        customProvided: false,
      };
}

export function validateSessionSecret(
  configuration: SessionSecretConfiguration,
): string {
  if (Buffer.byteLength(configuration.value, "utf8") < 32) {
    if (configuration.customProvided) {
      throw new Error(
        "RENI_SESSION_SECRET must contain at least 32 bytes of securely generated secret material. JWT_SECRET is ignored while RENI_SESSION_SECRET is explicitly supplied.",
      );
    }
    throw new Error(
      "JWT_SECRET must contain at least 32 bytes of securely generated secret material. Configure RENI_SESSION_SECRET to use the custom Reni runtime secret instead.",
    );
  }
  return configuration.value;
}

export function validateStripeSecret(
  configuration: StripeSecretConfiguration,
): string {
  if (!configuration.value.trim()) {
    if (configuration.customProvided) {
      throw new Error(
        "RENI_STRIPE_SECRET_KEY is explicitly supplied but empty. STRIPE_SECRET_KEY is ignored while the custom Reni credential is supplied.",
      );
    }
    throw new Error(
      "STRIPE_SECRET_KEY is not configured. Configure RENI_STRIPE_SECRET_KEY to use the custom Reni runtime credential instead.",
    );
  }
  return configuration.value;
}

export function isValidStripeSecretConfiguration(
  configuration: StripeSecretConfiguration,
): boolean {
  try {
    validateStripeSecret(configuration);
    return true;
  } catch {
    return false;
  }
}

export function describeRuntimeSecretSource(
  source: RuntimeSecretSource,
): "custom" | "legacy" {
  return source.startsWith("RENI_") ? "custom" : "legacy";
}
