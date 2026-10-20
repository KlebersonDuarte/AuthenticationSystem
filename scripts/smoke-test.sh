#!/usr/bin/env bash
# End-to-end smoke test for the running docker compose stack.
# It walks through the real user journey, reading the verification email
# from Mailpit exactly like a user would read it from their inbox.
#
#   docker compose up -d --build --wait
#   ./scripts/smoke-test.sh
set -euo pipefail

API="${API_URL:-http://localhost:3000}"
MAILPIT="${MAILPIT_URL:-http://localhost:8025}"
WEB="${WEB_URL:-http://localhost:5173}"

EMAIL="smoke-$(date +%s)@example.com"
PASSWORD="Senha@1234"
NEW_PASSWORD="Nova#Senha99"
JSON='Content-Type: application/json'
TMP="$(mktemp -d)"

fail() {
  echo "::error::$1"
  exit 1
}

# status <expected> <description> <curl args...>
status() {
  local expected="$1" description="$2"
  shift 2
  local got
  got=$(curl -s -o "$TMP/body.json" -D "$TMP/headers.txt" -w '%{http_code}' "$@")
  [ "$got" = "$expected" ] || fail "$description returned $got (expected $expected): $(cat "$TMP/body.json")"
}

echo "1) API health"
curl -fsS "$API/health" > /dev/null || fail "API health check failed"

echo "1.1) A weak password is rejected (expected 400)"
status 400 "Register with a weak password" -X POST "$API/register" -H "$JSON" \
  -d "{\"name\":\"Smoke Test\",\"email\":\"weak-$EMAIL\",\"password\":\"abc\"}"
jq -e '.code == "WEAK_PASSWORD"' "$TMP/body.json" > /dev/null || fail "Weak password did not return WEAK_PASSWORD"

echo "1.2) A password without a special character is rejected (expected 400)"
status 400 "Register without a special character" -X POST "$API/register" -H "$JSON" \
  -d "{\"name\":\"Smoke Test\",\"email\":\"nospecial-$EMAIL\",\"password\":\"Senha1234\"}"
jq -e '.requirements | index("one special character")' "$TMP/body.json" > /dev/null || fail "The special character rule was not reported"

echo "2) Register (expected 201)"
status 201 "Register" -X POST "$API/register" -H "$JSON" \
  -d "{\"name\":\"Smoke Test\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}"

echo "3) Login before verifying (expected 403)"
status 403 "Login before verification" -X POST "$API/login" -H "$JSON" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}"

echo "4) Read the verification email from Mailpit"
MESSAGE_ID=""
for _ in $(seq 1 20); do
  MESSAGE_ID=$(curl -fsS "$MAILPIT/api/v1/search?query=to:$EMAIL" | jq -r '.messages[0].ID // empty')
  [ -n "$MESSAGE_ID" ] && break
  sleep 1
done
[ -n "$MESSAGE_ID" ] || fail "No verification email arrived in Mailpit"

TOKEN=$(curl -fsS "$MAILPIT/api/v1/message/$MESSAGE_ID" | jq -r '.Text' | grep -o 'token=[a-f0-9]\{64\}' | head -1 | cut -d= -f2)
[ -n "$TOKEN" ] || fail "The email does not contain a verification link"

echo "5) Verify the email (expected 200 + the user is signed in automatically)"
status 200 "Verify email" -X POST "$API/verify-email" -H "$JSON" -d "{\"token\":\"$TOKEN\"}"
jq -e '.loggedIn == true' "$TMP/body.json" > /dev/null || fail "Verification did not sign the user in"
COOKIE_LINE=$(grep -i '^set-cookie: access_token=' "$TMP/headers.txt" || true)
[ -n "$COOKIE_LINE" ] || fail "Verification did not return the access_token cookie"
echo "$COOKIE_LINE" | grep -qi 'HttpOnly' || fail "Cookie is not HttpOnly"
COOKIE=$(echo "$COOKIE_LINE" | sed -E 's/^[^=]+=([^;]+);.*/\1/' | tr -d '\r')

echo "6) The automatic session opens the dashboard (expected 200 and the user's email)"
status 200 "Dashboard" "$API/dashboard" -H "Cookie: access_token=$COOKIE"
jq -e --arg email "$EMAIL" '.user.email == $email' "$TMP/body.json" > /dev/null || fail "Dashboard did not return the user"

echo "7) Opening the link again is harmless and does NOT sign anyone in"
status 200 "Verify email (second time)" -X POST "$API/verify-email" -H "$JSON" -d "{\"token\":\"$TOKEN\"}"
jq -e '.loggedIn == false' "$TMP/body.json" > /dev/null || fail "Second use of the link signed the user in"
! grep -qi '^set-cookie:' "$TMP/headers.txt" || fail "Second use of the link returned a cookie"

echo "7.1) Normal login works after verifying (expected 200)"
status 200 "Login" -X POST "$API/login" -H "$JSON" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}"

echo "8) Forgot password: request the link (always 200) and read the email from Mailpit"
status 200 "Forgot password (unknown email)" -X POST "$API/forgot-password" -H "$JSON" -d '{"email":"nobody-here@example.com"}'
status 200 "Forgot password" -X POST "$API/forgot-password" -H "$JSON" -d "{\"email\":\"$EMAIL\"}"

RESET_TOKEN=""
for _ in $(seq 1 20); do
  for MESSAGE in $(curl -fsS "$MAILPIT/api/v1/search?query=to:$EMAIL" | jq -r '.messages[].ID'); do
    RESET_TOKEN=$(curl -fsS "$MAILPIT/api/v1/message/$MESSAGE" | jq -r '.Text' | grep -o 'reset-password?token=[a-f0-9]\{64\}' | head -1 | cut -d= -f2 || true)
    [ -n "$RESET_TOKEN" ] && break
  done
  [ -n "$RESET_TOKEN" ] && break
  sleep 1
done
[ -n "$RESET_TOKEN" ] || fail "No password reset email arrived in Mailpit"

echo "9) Reset the password (a weak one is refused, a strong one works)"
status 400 "Reset with a weak password" -X POST "$API/reset-password" -H "$JSON" \
  -d "{\"token\":\"$RESET_TOKEN\",\"password\":\"Senha1234\"}"
status 200 "Reset password" -X POST "$API/reset-password" -H "$JSON" \
  -d "{\"token\":\"$RESET_TOKEN\",\"password\":\"$NEW_PASSWORD\"}"

echo "10) The old password stops working, the new one works, and the link cannot be reused"
status 401 "Login with the old password" -X POST "$API/login" -H "$JSON" -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}"
status 200 "Login with the new password" -X POST "$API/login" -H "$JSON" -d "{\"email\":\"$EMAIL\",\"password\":\"$NEW_PASSWORD\"}"
status 400 "Reuse of the reset link" -X POST "$API/reset-password" -H "$JSON" \
  -d "{\"token\":\"$RESET_TOKEN\",\"password\":\"Outra#Senha77\"}"

echo "11) Frontend serves the verification and the password routes (expected 200)"
status 200 "Frontend /verify-email" "$WEB/verify-email?token=$TOKEN"
status 200 "Frontend /forgot-password" "$WEB/forgot-password"
status 200 "Frontend /reset-password" "$WEB/reset-password?token=$RESET_TOKEN"

echo "Smoke test OK"
