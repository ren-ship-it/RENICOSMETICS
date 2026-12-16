# Synthetic, loopback-only settings for the trading-day simulation. Every value is a placeholder:
# no real Stripe key, webhook secret or heartbeat secret is used. Source this, then run day.sh.
export SIM_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export DEV_DIR="$(cd "$SIM_DIR/../../.." && pwd)"
export NODE_ENV=production PORT=3431 FAKE_STRIPE_PORT=12111 TRUST_PROXY_HOPS=1
export DATABASE_URL=mysql://root@127.0.0.1:3399/reni_sim
export APP_URL=http://127.0.0.1:3431 APP_ORIGIN=http://127.0.0.1:3431
export RENI_STRIPE_SECRET_KEY=sk_test_synthetic_loopback_only_000000000000
export STRIPE_WEBHOOK_SECRET=whsec_synthetic_loopback_only_0000000000000
export HEARTBEAT_SECRET=synthetic-heartbeat-secret-loopback-0000000000
export JWT_SECRET=${JWT_SECRET:-synthetic-jwt-secret-for-local-simulation-only-000000}
export FAKE_STRIPE_LOG="$SIM_DIR/out/fake-stripe.log"
unset RESEND_API_KEY OWNER_EMAIL BUILT_IN_FORGE_API_KEY
