#!/usr/bin/env bash
# Full local verification against ISOLATED loopback MariaDB/MySQL databases (see docs/DEV_VERIFICATION.md).
set -uo pipefail
S=${SCRATCH:-/tmp/claude-0/s/030563289101/scratchpad}
cd "$(dirname "$0")/.."
run(){ env -i PATH="$PATH" bash -c "source $S/testenv.sh; $1"; }
run "npx tsc --noEmit" && echo "TSC OK"
B=mysql://root@127.0.0.1:3399
run "source $S/dbenv.sh; ORDERS_TEST_DATABASE_URL=$B/reni_orders_filters ENQUIRY_TEST_DATABASE_URL=$B/reni_contact_enquiries npx vitest run --exclude server/admin-password-recovery.integration.test.ts 2>&1 | grep -E 'Test Files|Tests  |FAIL'"
run "AUDIT_TEST_DATABASE_URL=$B/reni_admin_recovery npx vitest run server/admin-password-recovery.integration.test.ts 2>&1 | grep -E 'Test Files|Tests  |FAIL'"
