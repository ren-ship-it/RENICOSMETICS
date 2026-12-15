import Stripe from "stripe";
import {
  resolveStripeSecretConfiguration,
  validateStripeSecret,
} from "../shared/runtimeSecrets";

const configuration = resolveStripeSecretConfiguration();
let key: string;

try {
  key = validateStripeSecret(configuration);
} catch {
  console.log(JSON.stringify({ configured: false, authenticated: false }));
  process.exitCode = 2;
  process.exit();
}

try {
  const stripe = new Stripe(key, { apiVersion: "2025-04-30.basil" });
  // Read-only request. Do not emit account, balance, customer or credential data.
  await stripe.balance.retrieve();
  console.log(JSON.stringify({ configured: true, authenticated: true }));
} catch (error) {
  const stripeError = error && typeof error === "object" ? error : {};
  console.log(JSON.stringify({
    configured: true,
    authenticated: false,
    errorType: typeof stripeError.type === "string" ? stripeError.type : "unknown_error",
    errorCode: typeof stripeError.code === "string" ? stripeError.code : null,
    statusCode: typeof stripeError.statusCode === "number" ? stripeError.statusCode : null,
  }));
  process.exitCode = 1;
}
