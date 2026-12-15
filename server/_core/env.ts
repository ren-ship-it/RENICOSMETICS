import {
  resolveSessionSecretConfiguration,
  resolveStripeSecretConfiguration,
  validateSessionSecret,
} from "@shared/runtimeSecrets";

const sessionConfiguration = resolveSessionSecretConfiguration();
const stripeConfiguration = resolveStripeSecretConfiguration();

export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: sessionConfiguration.value,
  sessionSecretSource: sessionConfiguration.source,
  customSessionSecretProvided: sessionConfiguration.customProvided,
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  stripeSecretKey: stripeConfiguration.value,
  stripeSecretKeySource: stripeConfiguration.source,
  customStripeSecretProvided: stripeConfiguration.customProvided,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  // Transactional email (optional; falls back to console logging when unset)
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  // FROM address for all outbound transactional emails (no-reply inbox).
  emailFrom: process.env.EMAIL_FROM ?? "Reni Cosmetics <noreply@renicosmetics.com>",
  // REPLY-TO address so customers who hit reply reach a monitored inbox.
  emailReplyTo: process.env.EMAIL_REPLY_TO ?? "Reni Cosmetics Concierge <concierge@renicosmetics.com>",
  appUrl: process.env.APP_URL ?? "",
  ownerEmail: process.env.OWNER_EMAIL ?? "",
};

/** All session paths fail closed. No shared development secret is accepted. */
export function sessionSecret(): Uint8Array {
  const value = validateSessionSecret({
    value: ENV.cookieSecret,
    source: ENV.sessionSecretSource,
    customProvided: ENV.customSessionSecretProvided,
  });
  return new TextEncoder().encode(value);
}
