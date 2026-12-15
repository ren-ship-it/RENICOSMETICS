#!/usr/bin/env bash
# Prompts only in a private owner-controlled terminal. It does not write secrets to
# source, shell arguments, dotenv files, logs, or a service manager.
set -euo pipefail

required_nonsecret=(DATABASE_URL APP_URL STAGING_PORT RENI_STAGING_FORWARDED_PORT)
for key in "${required_nonsecret[@]}"; do
  if [[ -z "${!key:-}" ]]; then
    printf 'Set non-secret staging variable %s before using this helper.\n' "$key" >&2
    exit 64
  fi
done

if [[ "${RENI_STAGING_FORWARDED_PORT}" != "${STAGING_PORT}" ]]; then
  printf 'RENI_STAGING_FORWARDED_PORT must equal STAGING_PORT.\n' >&2
  exit 64
fi

read -r -s -p 'Staging session secret (32+ bytes): ' RENI_SESSION_SECRET
printf '\n'
read -r -s -p 'Stripe test-mode secret key: ' RENI_STRIPE_SECRET_KEY
printf '\n'
read -r -s -p 'Stripe test webhook signing secret: ' STRIPE_WEBHOOK_SECRET
printf '\n'

export RENI_SESSION_SECRET RENI_STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET
unset RESEND_API_KEY RENI_STAGING_TEST_EMAIL_DELIVERY RENI_STAGING_EMAIL_ALLOWLIST
exec "$(dirname "$0")/start-local-stripe-staging.sh"
