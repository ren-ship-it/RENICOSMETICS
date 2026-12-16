#!/usr/bin/env bash
# Full local verification in ONE combined Vitest run against ISOLATED loopback databases.
# Each integration suite has its own database (no shared state, so file order/concurrency cannot interfere).
# Prereqs: scripts/dev-db.sh, scripts/dev-app.sh start (for the runtime-health check).
set -uo pipefail
S=${SCRATCH:-/tmp/claude-0/s/030563289101/scratchpad}
cd "$(dirname "$0")/.."
# Outside the original workstation (clean extract, Codex), create a synthetic test environment.
if [ ! -f "$S/testenv.sh" ]; then
  S=$(mktemp -d)
  printf 'export NODE_ENV=test\nexport JWT_SECRET=%s\nexport HOME=%s\nunset DATABASE_URL STRIPE_SECRET_KEY RESEND_API_KEY\n' \
    "synthetic-$(od -An -tx1 -N24 /dev/urandom | tr -d ' \n')" "$S" > "$S/testenv.sh"
fi
HEALTH=${RENI_RUNTIME_HEALTH_ORIGIN-http://127.0.0.1:3411}
curl -s -o /dev/null --max-time 3 "$HEALTH/api/health" 2>/dev/null || HEALTH=""
DB_PORT=${DB_PORT:-3399}
B=mysql://root@127.0.0.1:$DB_PORT
env -i PATH="$PATH" bash -c "source $S/testenv.sh; npx tsc --noEmit" && echo "TSC OK" || { echo "TSC FAILED"; exit 1; }
env -i PATH="$PATH" bash -c "set -o pipefail; source $S/testenv.sh; \
 AUDIT_TEST_DATABASE_URL=$B/reni_audit CONTENT_TEST_DATABASE_URL=$B/t_content DASHBOARD_TEST_DATABASE_URL=$B/t_dashboard DELIVERY_TEST_DATABASE_URL=$B/t_delivery \
 ORDERS_TEST_DATABASE_URL=$B/reni_orders_filters ENQUIRY_TEST_DATABASE_URL=$B/reni_contact_enquiries ADMIN_RECOVERY_TEST_DATABASE_URL=$B/reni_admin_recovery COMMS_TEST_DATABASE_URL=$B/reni_comms FINANCE_TEST_DATABASE_URL=$B/reni_finance \
 RENI_RUNTIME_HEALTH_ORIGIN=$HEALTH \
 npx vitest run ${VITEST_ARGS:-} 2>&1 | grep -E 'Test Files|Tests |FAIL'"
