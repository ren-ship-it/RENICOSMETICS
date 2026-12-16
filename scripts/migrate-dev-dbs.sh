#!/usr/bin/env bash
# Apply pending Drizzle migrations to every isolated local database (loopback only; never a remote URL).
set -euo pipefail
cd "$(dirname "$0")/.."
DB_PORT=${DB_PORT:-3399}
B=mysql://root@127.0.0.1:$DB_PORT
for d in reni_dev reni_audit t_content t_dashboard t_delivery reni_orders_filters reni_contact_enquiries reni_admin_recovery reni_comms reni_finance ${EXTRA_DBS:-}; do
  mysql -h127.0.0.1 -P$DB_PORT -uroot -e "CREATE DATABASE IF NOT EXISTS \`$d\`"
  DATABASE_URL=$B/$d npx drizzle-kit migrate >/dev/null 2>&1 && echo "migrated $d" || { echo "MIGRATION FAILED: $d"; exit 1; }
done
