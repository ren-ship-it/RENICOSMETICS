#!/usr/bin/env bash
# HTTP status + head checks against the running isolated app. Usage: BASE_URL=http://127.0.0.1:3411 scripts/e2e/seo-status.sh <existing-slug> <db-only-slug>
B=${BASE_URL:-http://127.0.0.1:3411}; case "$B" in http://127.0.0.1*|http://localhost*) ;; *) echo "non-local"; exit 2;; esac
fail=0; chk(){ [ "$2" = "$3" ] && echo "PASS $1" || { echo "FAIL $1 (got $2 want $3)"; fail=1; }; }
chk "known slug 200" "$(curl -s -o /dev/null -w '%{http_code}' $B/products/$1)" 200
chk "db-only slug 200" "$(curl -s -o /dev/null -w '%{http_code}' $B/products/$2)" 200
chk "unknown slug 404" "$(curl -s -o /dev/null -w '%{http_code}' $B/products/zz-not-a-product)" 404
chk "unknown slug noindex" "$(curl -s $B/products/zz-not-a-product | grep -c 'content="noindex,nofollow"')" 1
exit $fail
