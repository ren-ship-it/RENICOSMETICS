#!/usr/bin/env bash
set -euo pipefail

expected="${1:?expected release fingerprint required}"
base_url="${2:-https://renicosmetics.com}"
max_attempts="${MAX_ATTEMPTS:-8}"
interval_seconds="${INTERVAL_SECONDS:-30}"

for attempt in $(seq 1 "$max_attempts"); do
  health="$(curl --connect-timeout 10 --max-time 20 -fsS "$base_url/api/health" || true)"
  manifest="$(curl --connect-timeout 10 --max-time 20 -fsS "$base_url/release.json" || true)"
  if printf '%s' "$health" | grep -Fq "\"release\":\"$expected\"" && printf '%s' "$manifest" | grep -Fq "\"release\":\"$expected\""; then
    printf 'public_release_verified expected=%s attempt=%s\n' "$expected" "$attempt"
    exit 0
  fi
  printf 'public_release_pending expected=%s attempt=%s\n' "$expected" "$attempt"
  if [ "$attempt" -lt "$max_attempts" ]; then sleep "$interval_seconds"; fi
done

printf 'public_release_not_verified expected=%s attempts=%s\n' "$expected" "$max_attempts" >&2
exit 1
