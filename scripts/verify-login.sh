#!/usr/bin/env bash
# Verifies the credentials sign-in flow end to end against a running server.
# Usage: scripts/verify-login.sh [baseUrl]
set -eu
umask 077
BASE="${1:-http://localhost:3000}"
[[ "$BASE" =~ ^http://(localhost|127\.0\.0\.1):[0-9]+$ ]] || { echo 'Only local development servers are supported.' >&2; exit 1; }
: "${SEED_SUPER_ADMIN_PASSWORD:?Set local seed admin password first}"
: "${SEED_STUDENT_PASSWORD:?Set local seed student password first}"
: "${SEED_STAFF_PASSWORD:?Set local seed staff password first}"
JARS=$(mktemp -d)
trap 'rm -rf "$JARS"' EXIT

csrf_of() { # jar
    curl -s -c "$1" "$BASE/api/auth/csrf" \
        | python3 -c 'import sys,json; print(json.load(sys.stdin)["csrfToken"])' 2>/dev/null
}

login() { # email password jar -> prints redirect target (empty on success)
    local email="$1" password="$2" jar="$3" token
    rm -f "$jar"
    token=$(csrf_of "$jar")
    if [ -z "$token" ]; then echo "SERVER-UNREACHABLE"; return; fi
    printf '%s' "$password" | curl -s -b "$jar" -c "$jar" -o /dev/null -w '%{redirect_url}' \
        -X POST "$BASE/api/auth/callback/credentials" \
        -H 'Content-Type: application/x-www-form-urlencoded' \
        --data-urlencode "csrfToken=$token" \
        --data-urlencode "email=$email" \
        --data-urlencode "password@-"
}

session_of() { # jar -> "roles=[...] perms=N" or "no session"
    curl -s -b "$1" "$BASE/api/auth/session" | python3 -c '
import sys, json
try:
    user = (json.load(sys.stdin) or {}).get("user") or {}
except Exception:
    print("no session"); sys.exit()
if not user:
    print("no session"); sys.exit()
print("roles=" + ",".join(user.get("roles") or []) + " perms=" + str(len(user.get("permissions") or [])))'
}

code() { curl -s -b "$2" -o /dev/null -w '%{http_code}' "$BASE$1"; }

echo "== sign-in outcomes (empty redirect = success) =="
printf '  %-24s %s\n' 'admin correct'    "$(login "${SEED_SUPER_ADMIN_EMAIL:-admin@admissionsathi.org}" "$SEED_SUPER_ADMIN_PASSWORD"    "$JARS"/as-a.jar)"
printf '  %-24s %s\n' 'admin wrong pass' "$(login "${SEED_SUPER_ADMIN_EMAIL:-admin@admissionsathi.org}" "invalid-random-password-$(openssl rand -hex 16)"   "$JARS"/as-b.jar)"
printf '  %-24s %s\n' 'student correct'  "$(login "${SEED_STUDENT_EMAIL:-student@admissionsathi.org}" "$SEED_STUDENT_PASSWORD"  "$JARS"/as-s.jar)"
printf '  %-24s %s\n' 'staff correct'    "$(login content@admissionsathi.org "$SEED_STAFF_PASSWORD"    "$JARS"/as-c.jar)"
printf '  %-24s %s\n' 'unknown email'    "$(login nobody@example.com         'Whatever123'    "$JARS"/as-n.jar)"

echo "== session contents =="
printf '  %-16s %s\n' admin       "$(session_of "$JARS"/as-a.jar)"
printf '  %-16s %s\n' student     "$(session_of "$JARS"/as-s.jar)"
printf '  %-16s %s\n' staff       "$(session_of "$JARS"/as-c.jar)"
printf '  %-16s %s\n' 'bad creds' "$(session_of "$JARS"/as-b.jar)"

echo "== route access =="
printf '  admin   /admin=%s /admin/pages=%s /dashboard=%s\n' \
    "$(code /admin "$JARS"/as-a.jar)" "$(code /admin/pages "$JARS"/as-a.jar)" "$(code /dashboard "$JARS"/as-a.jar)"
printf '  staff   /admin=%s /admin/pages=%s\n' \
    "$(code /admin "$JARS"/as-c.jar)" "$(code /admin/pages "$JARS"/as-c.jar)"
printf '  student /admin=%s /dashboard=%s\n' \
    "$(code /admin "$JARS"/as-s.jar)" "$(code /dashboard "$JARS"/as-s.jar)"
printf '  anon    /admin=%s /dashboard=%s\n' \
    "$(code /admin "$JARS"/as-empty.jar)" "$(code /dashboard "$JARS"/as-empty.jar)"
