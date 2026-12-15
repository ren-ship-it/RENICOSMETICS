#!/usr/bin/env bash
# Starts a deliberately separate local staging process. It refuses production-like
# database, origin, Stripe and outbound-notification settings at application boot.
set -euo pipefail

required=(DATABASE_URL APP_URL RENI_SESSION_SECRET RENI_STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET)
for key in "${required[@]}"; do
  if [[ -z "${!key:-}" ]]; then
    printf 'Missing required staging variable: %s\n' "$key" >&2
    exit 64
  fi
done

if [[ "${RENI_STAGING_TEST_EMAIL_DELIVERY:-}" == "true" ]]; then
  : "${RESEND_API_KEY:?A separate staging Resend credential is required when test email delivery is enabled}"
  if [[ "${RENI_STAGING_EMAIL_ALLOWLIST:-}" != "ren@theskinsciencecompany.com.au" ]]; then
    printf 'RENI_STAGING_EMAIL_ALLOWLIST must equal ren@theskinsciencecompany.com.au for controlled test delivery.\n' >&2
    exit 64
  fi
else
  unset RESEND_API_KEY
  unset RENI_STAGING_EMAIL_ALLOWLIST
fi

# Do not inherit live owner notifications, heartbeat execution, or platform keys.
unset OWNER_EMAIL
unset BUILT_IN_FORGE_API_KEY
unset HEARTBEAT_SECRET

export NODE_ENV=staging
export RENI_STAGING_MODE=true
# STAGING_PORT remains the documented convenience name; respect an explicitly
# supplied PORT so a sandbox forwarding URL can be tied to the exact listener.
export PORT="${STAGING_PORT:-${PORT:-3312}}"

if [[ -n "${RENI_STAGING_FORWARDED_PORT:-}" && "${RENI_STAGING_FORWARDED_PORT}" != "${PORT}" ]]; then
  printf 'RENI_STAGING_FORWARDED_PORT must equal the local staging port.\n' >&2
  exit 64
fi

if [[ ! -f dist/index.js ]]; then
  printf 'Build output is missing. Run pnpm build before starting local staging.\n' >&2
  exit 64
fi

exec node dist/index.js
