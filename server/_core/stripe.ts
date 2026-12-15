/**
 * Lazily-constructed Stripe client.
 *
 * Constructing Stripe at module load throws ("Neither apiKey nor config
 * provided") whenever no selected Stripe secret is configured - which crashes
 * server boot and the test suite in environments without a checkout key.
 * Construct on first use
 * instead, and surface a clear error only when checkout/webhooks are actually
 * exercised.
 */
import Stripe from "stripe";
import {
  isValidStripeSecretConfiguration,
  resolveStripeSecretConfiguration,
  validateStripeSecret,
} from "@shared/runtimeSecrets";

let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    const key = validateStripeSecret(resolveStripeSecretConfiguration());
    _stripe = new Stripe(key, { apiVersion: "2025-04-30.basil" as any });
  }
  return _stripe;
}

/** True when Stripe can be used (key present). Lets callers degrade gracefully. */
export function isStripeConfigured(): boolean {
  return isValidStripeSecretConfiguration(resolveStripeSecretConfiguration());
}
