#!/usr/bin/env bash
# Synthetic trading day on loopback only: recreate reni_sim from reni_dev, start the production build
# with a loopback Stripe stub, then admin morning -> 100 journeys -> admin afternoon -> reconciliation.
# Requires: MariaDB on 127.0.0.1:3399 with reni_dev, a built dist/ (NODE_ENV unset at build), Playwright.
set -e
source "$(dirname "$0")/env.example.sh"; cd "$SIM_DIR"; mkdir -p out
for port in $PORT $FAKE_STRIPE_PORT; do pid=$(ss -ltnp | grep ":$port " | grep -o 'pid=[0-9]*' | cut -d= -f2 | head -1); [ -n "$pid" ] && kill "$pid" || true; done; sleep 1
M="mysql -h127.0.0.1 -P3399 -uroot"
$M -e "DROP DATABASE IF EXISTS reni_sim; CREATE DATABASE reni_sim"
mariadb-dump -h127.0.0.1 -P3399 -uroot --single-transaction reni_dev | $M reni_sim
$M reni_sim -e "delete from products where slug='zz-db-only-slug'; update products set stockQty=60 where phase=1; delete from commerceOutbox; delete from contactMessages;"
nohup node fake-stripe.cjs > out/fake-stripe.out 2>&1 &
(cd "$DEV_DIR" && nohup node -r "$SIM_DIR/fake-stripe-preload.cjs" dist/index.js > "$SIM_DIR/out/app-sim.log" 2>&1 &)
for i in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$PORT/" && break; sleep 1; done
echo "== start $(date -u +%FT%TZ)"
node admin.cjs morning; CONC=4 node journeys.cjs out/gift-codes.json; node admin.cjs afternoon; node reconcile.cjs
echo "== end $(date -u +%FT%TZ)"
