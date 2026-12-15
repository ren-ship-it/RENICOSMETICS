#!/usr/bin/env bash
# Start the application against the ISOLATED synthetic database (loopback only). Usage: scripts/dev-app.sh start|stop|restart
set -euo pipefail
S=${SCRATCH:-/tmp/claude-0/s/030563289101/scratchpad}
stop(){ pkill -f "tsx server/_core/index.ts" 2>/dev/null || true; pkill -f "server/_core/index.ts" 2>/dev/null || true; sleep 1; }
start(){
  cd "$(dirname "$0")/.."
  env -i PATH="$PATH" bash -c "source $S/appenv.sh; nohup npx tsx server/_core/index.ts > $S/app.log 2>&1 &"
  for i in $(seq 1 40); do curl -s -o /dev/null http://127.0.0.1:3411/ && echo "app up" && return; sleep 1; done; echo "app failed"; tail -20 "$S/app.log"; exit 1
}
case "${1:-start}" in start) start;; stop) stop;; restart) stop; start;; esac
