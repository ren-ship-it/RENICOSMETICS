import { assessStagingRuntime, stagingEmailAllowlist } from "../shared/stagingSafety";

const assessment = assessStagingRuntime(process.env);
console.log(JSON.stringify({
  enabled: assessment.enabled,
  safe: assessment.safe,
  issues: assessment.issues,
  databaseConfigured: Boolean(process.env.DATABASE_URL),
  stripeTestKeySelected: (process.env.RENI_STRIPE_SECRET_KEY ?? "").startsWith("sk_test_"),
  webhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
  stagingOriginConfigured: Boolean(process.env.APP_URL),
  forwardedPortConfigured: Boolean(process.env.RENI_STAGING_FORWARDED_PORT),
  testEmailDeliveryEnabled: process.env.RENI_STAGING_TEST_EMAIL_DELIVERY === "true",
  allowlist: stagingEmailAllowlist(process.env),
  resendConfigured: Boolean(process.env.RESEND_API_KEY),
}, null, 2));

process.exitCode = assessment.safe ? 0 : 1;
