export const STAGING_MODE_ENV = "RENI_STAGING_MODE";
export const STAGING_EMAIL_ENABLE_ENV = "RENI_STAGING_TEST_EMAIL_DELIVERY";
export const STAGING_EMAIL_ALLOWLIST_ENV = "RENI_STAGING_EMAIL_ALLOWLIST";
export const STAGING_ALLOWED_EMAIL = "ren@theskinsciencecompany.com.au";

type Environment = Record<string, string | undefined>;

export function isStagingRuntime(environment: Environment = process.env): boolean {
  return environment[STAGING_MODE_ENV] === "true";
}

export function stagingEmailAllowlist(environment: Environment = process.env): string[] {
  return (environment[STAGING_EMAIL_ALLOWLIST_ENV] ?? "")
    .split(",")
    .map(value => value.trim().toLowerCase())
    .filter(Boolean);
}

export function isStagingEmailAllowed(
  recipient: string,
  environment: Environment = process.env,
): boolean {
  return isStagingRuntime(environment)
    && environment[STAGING_EMAIL_ENABLE_ENV] === "true"
    && stagingEmailAllowlist(environment).length === 1
    && stagingEmailAllowlist(environment)[0] === STAGING_ALLOWED_EMAIL
    && recipient.trim().toLowerCase() === STAGING_ALLOWED_EMAIL;
}

function isLocalStagingDatabase(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)
      && /^\/reni_staging_[a-z0-9_]+$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

function isSandboxForwardedOrigin(url: URL, forwardedPort: string | undefined): boolean {
  if (!/^[1-9][0-9]{0,4}$/.test(forwardedPort ?? "")) return false;
  return url.protocol === "https:"
    && url.hostname.endsWith(".manus.computer")
    && url.hostname.startsWith(`${forwardedPort}-`);
}

function isStagingOrigin(url: string, forwardedPort?: string): boolean {
  try {
    const parsed = new URL(url);
    const local = parsed.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
    const namedStaging = parsed.protocol === "https:" && (parsed.hostname.includes("staging") || parsed.hostname.endsWith(".test"));
    return local || namedStaging || isSandboxForwardedOrigin(parsed, forwardedPort);
  } catch {
    return false;
  }
}

export type StagingSafetyAssessment =
  | { enabled: false; safe: true; issues: [] }
  | { enabled: true; safe: boolean; issues: string[] };

/**
 * Confirms that a process explicitly intended for staging cannot silently use
 * production-like persistence, payment, notification or scheduler settings.
 */
export function assessStagingRuntime(environment: Environment = process.env): StagingSafetyAssessment {
  if (!isStagingRuntime(environment) && environment.NODE_ENV !== "staging") {
    return { enabled: false, safe: true, issues: [] };
  }

  const issues: string[] = [];
  if (!isStagingRuntime(environment)) issues.push(`${STAGING_MODE_ENV}=true is required when NODE_ENV=staging.`);
  if (environment.NODE_ENV !== "staging") issues.push("NODE_ENV=staging is required for the staging runtime.");
  if (!isLocalStagingDatabase(environment.DATABASE_URL ?? "")) {
    issues.push("DATABASE_URL must target a loopback-only /reni_staging_* database.");
  }
  const forwardedPort = environment.RENI_STAGING_FORWARDED_PORT;
  if (forwardedPort && environment.PORT && forwardedPort !== environment.PORT) {
    issues.push("RENI_STAGING_FORWARDED_PORT must equal the local staging PORT.");
  }
  if (!isStagingOrigin(environment.APP_URL ?? "", forwardedPort)) {
    issues.push("APP_URL must be a separate loopback or named staging origin.");
  }
  if ((environment.RENI_STRIPE_SECRET_KEY ?? "").trim().startsWith("sk_test_") === false) {
    issues.push("RENI_STRIPE_SECRET_KEY must be a Stripe test-mode key in staging.");
  }
  if (!(environment.STRIPE_WEBHOOK_SECRET ?? "").trim()) {
    issues.push("STRIPE_WEBHOOK_SECRET is required for a test webhook endpoint.");
  }
  if (Buffer.byteLength(environment.RENI_SESSION_SECRET ?? "", "utf8") < 32) {
    issues.push("RENI_SESSION_SECRET must contain at least 32 bytes in staging.");
  }
  for (const key of ["OWNER_EMAIL", "BUILT_IN_FORGE_API_KEY", "HEARTBEAT_SECRET"] as const) {
    if ((environment[key] ?? "").trim()) issues.push(`${key} must be absent in staging.`);
  }

  const resendConfigured = Boolean((environment.RESEND_API_KEY ?? "").trim());
  const allowlist = stagingEmailAllowlist(environment);
  const emailEnabled = environment[STAGING_EMAIL_ENABLE_ENV] === "true";
  if (resendConfigured && (!emailEnabled || allowlist.length !== 1 || allowlist[0] !== STAGING_ALLOWED_EMAIL)) {
    issues.push("Resend requires the explicit one-address staging allowlist before test delivery.");
  }
  if (!resendConfigured && (emailEnabled || allowlist.length > 0)) {
    issues.push("Staging email delivery is enabled but no staging Resend credential is configured.");
  }

  return { enabled: true, safe: issues.length === 0, issues };
}

export function assertStagingRuntimeSafety(environment: Environment = process.env): void {
  const assessment = assessStagingRuntime(environment);
  if (assessment.enabled && !assessment.safe) {
    throw new Error(`Unsafe staging configuration: ${assessment.issues.join(" ")}`);
  }
}
