#!/usr/bin/env bash
# Boots the real jar with SPRING_PROFILES_ACTIVE=prod in several configurations and checks
# that misconfiguration fails loudly and a correct configuration is safe.
# Usage: e2e/prod-checks.sh path/to/app.jar      (needs Postgres reachable as "dbhost":5432)
set -u
JAR="$1"
mkdir -p e2e-results
PASS=0; FAIL=0; REPORT=e2e-results/prod.txt; : > "$REPORT"
ok()   { echo "PASS  $1" | tee -a "$REPORT"; PASS=$((PASS+1)); }
bad()  { echo "FAIL  $1  -> ${2:-}" | tee -a "$REPORT"; FAIL=$((FAIL+1)); }
psqlq(){ PGPASSWORD=finotero_dev_password psql -h 127.0.0.1 -U finotero -d "$1" -tAc "$2"; }

GOOD_SECRET=$(openssl rand -base64 48)
base_env() {
  export SPRING_PROFILES_ACTIVE=prod DB_URL="jdbc:postgresql://dbhost:5432/$1" DB_USERNAME=finotero \
         DB_PASSWORD=finotero_dev_password JWT_SECRET="$GOOD_SECRET" CORS_ALLOWED_ORIGINS=https://crm.example.com
  unset ADMIN_EMAIL ADMIN_INITIAL_PASSWORD
}
fresh_db() { psqlq postgres "DROP DATABASE IF EXISTS $1" >/dev/null; psqlq postgres "CREATE DATABASE $1" >/dev/null; }

# Starts the jar; returns 0 if healthy within 120s, 1 if it exited, 2 on timeout.
start() {
  local log=$1; java -jar "$JAR" > "$log" 2>&1 & PID=$!
  for _ in $(seq 1 120); do
    if ! kill -0 $PID 2>/dev/null; then return 1; fi
    curl -fs localhost:8080/actuator/health >/dev/null 2>&1 && return 0
    sleep 1
  done
  return 2
}
stop() { kill $PID 2>/dev/null; wait $PID 2>/dev/null; }
expect_fail() {  # name, log
  start "$2"; rc=$?
  if [ $rc -eq 1 ]; then ok "$1 (refuses to start)"; else bad "$1" "started anyway (rc=$rc)"; stop; fi
}

# 1. Misconfiguration must stop startup
fresh_db prod1
base_env prod1; unset JWT_SECRET;           expect_fail "missing JWT_SECRET" e2e-results/prod-nojwt.log
base_env prod1; export JWT_SECRET=$(openssl rand -base64 16); expect_fail "JWT_SECRET shorter than 32 bytes" e2e-results/prod-shortjwt.log
base_env prod1; export JWT_SECRET='not base64 !!!';            expect_fail "JWT_SECRET not base64" e2e-results/prod-badjwt.log
base_env prod1; unset DB_PASSWORD;          expect_fail "missing DB_PASSWORD" e2e-results/prod-nodbpw.log
base_env prod1; unset CORS_ALLOWED_ORIGINS; expect_fail "missing CORS_ALLOWED_ORIGINS" e2e-results/prod-nocors.log
base_env prod1; export CORS_ALLOWED_ORIGINS=crm.example.com; expect_fail "CORS origin without https://" e2e-results/prod-corsnoscheme.log
grep -q "CORS_ALLOWED_ORIGINS has an invalid entry" e2e-results/prod-corsnoscheme.log && ok "bad CORS value explained in the log" || bad "bad CORS value explained in the log" "$(grep -m1 -i cors e2e-results/prod-corsnoscheme.log)"
base_env prod1; export DB_PASSWORD=wrong;   expect_fail "wrong DB password" e2e-results/prod-wrongdb.log

# 2. Correct config on an empty database
fresh_db prod2; base_env prod2
if start e2e-results/prod-boot.log; then
  ok "boots with complete prod config"
  PW=$(grep -o 'Generated initial admin password for [^:]*: [^ ]*' e2e-results/prod-boot.log | awk '{print $NF}')
  [ -n "$PW" ] && ok "random admin password generated and logged once" || bad "random admin password logged" "not found in log"
  code=$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{"email":"admin@finotero.com","password":"admin"}' localhost:8080/api/auth/login)
  [ "$code" = 401 ] && ok "default admin/admin rejected in prod" || bad "default admin/admin rejected in prod" "got $code"
  code=$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d "{\"email\":\"admin@finotero.com\",\"password\":\"$PW\"}" localhost:8080/api/auth/login)
  [ "$code" = 200 ] && ok "generated admin password works" || bad "generated admin password works" "got $code"
  evil=$(curl -s -D - -o /dev/null -X OPTIONS -H 'Origin: https://evil.example' -H 'Access-Control-Request-Method: POST' localhost:8080/api/auth/login | grep -i '^access-control-allow-origin' || true)
  [ -z "$evil" ] && ok "CORS refuses unknown origin" || bad "CORS refuses unknown origin" "$evil"
  good=$(curl -s -D - -o /dev/null -X OPTIONS -H 'Origin: https://crm.example.com' -H 'Access-Control-Request-Method: POST' localhost:8080/api/auth/login | grep -i '^access-control-allow-origin' || true)
  [ -n "$good" ] && ok "CORS allows configured origin" || bad "CORS allows configured origin" "no header"
  grep -q "Blocked a browser request from origin https://evil.example" e2e-results/prod-boot.log && ok "blocked origin is named in the log" || bad "blocked origin is named in the log" "no log line"
  body=$(curl -s localhost:8080/api/v1/nope)
  echo "$body" | grep -qiE 'exception|\.java|stack' && bad "errors don't leak stack traces" "$body" || ok "errors don't leak stack traces"
  h=$(curl -s localhost:8080/actuator/health); echo "$h" | grep -q components && bad "health hides details" "$h" || ok "health hides details"
  for ep in env beans configprops heapdump loggers metrics mappings; do
    c=$(curl -s -o /dev/null -w '%{http_code}' localhost:8080/actuator/$ep)
    [ "$c" = 401 ] || [ "$c" = 404 ] && ok "actuator/$ep not exposed ($c)" || bad "actuator/$ep not exposed" "got $c"
  done
  grep -qiE 'password=|secret=' e2e-results/prod-boot.log && bad "no secrets in startup log" "$(grep -iE 'password=|secret=' e2e-results/prod-boot.log | head -3)" || ok "no secrets in startup log"
  stop
else bad "boots with complete prod config" "$(tail -30 e2e-results/prod-boot.log)"; fi

# 3. Restart on same DB: must not re-seed
base_env prod2
if start e2e-results/prod-restart.log; then
  n=$(psqlq prod2 "select count(*) from organizations")
  [ "$n" = 1 ] && ok "restart keeps exactly one organisation" || bad "restart keeps one organisation" "count=$n"
  grep -q 'Generated initial admin password' e2e-results/prod-restart.log && bad "restart doesn't reset admin" "password regenerated" || ok "restart doesn't reset admin"
  stop
fi

# 4. ADMIN_EMAIL changed after first deploy (a common real-world mistake)
base_env prod2; export ADMIN_EMAIL=founder@finotero.com CORS_ALLOWED_ORIGINS=" https://CRM.example.com/ "
if start e2e-results/prod-adminemail.log; then
  n=$(psqlq prod2 "select count(*) from organizations")
  [ "$n" = 1 ] && ok "changing ADMIN_EMAIL later doesn't create a second organisation" \
               || bad "changing ADMIN_EMAIL later doesn't create a second organisation" "organisations now: $n (new admin sees an empty CRM)"
  grep -q "no such user exists" e2e-results/prod-adminemail.log && ok "ADMIN_EMAIL mismatch warned in the log" || bad "ADMIN_EMAIL mismatch warned in the log" "no warning"
  c=$(curl -s -D - -o /dev/null -X OPTIONS -H 'Origin: https://crm.example.com' -H 'Access-Control-Request-Method: POST' localhost:8080/api/auth/login | grep -ci '^access-control-allow-origin')
  [ "$c" -ge 1 ] && ok "CORS value with spaces/caps/trailing slash still works" || bad "CORS value with spaces/caps/trailing slash still works" "blocked"
  stop
fi

# 5. Flyway: schema validates and migrations are all applied
v=$(psqlq prod2 "select max(version::int) from flyway_schema_history where success")
f=$(psqlq prod2 "select count(*) from flyway_schema_history where not success")
[ "$f" = 0 ] && ok "all Flyway migrations succeeded (latest V$v)" || bad "Flyway migrations" "$f failed"

echo "prod checks: $PASS passed, $FAIL failed" | tee -a "$REPORT"
[ $FAIL -eq 0 ]
