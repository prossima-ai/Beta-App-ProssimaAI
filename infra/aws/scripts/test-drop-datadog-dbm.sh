#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Datadog DBM footprint removal (#390) - functional tests for
# drop-datadog-dbm.sql + check-datadog-dbm.sql.
#
# Recreates the monitoring footprint with the ORIGINAL bootstrap script (read
# from git history - init-datadog-dbm.sql was deleted by the same change that
# added the drop), then proves: the check fails while the footprint exists; the
# drop removes schema + privileges and keeps the role until `drop_role=1`; the
# check passes once clean; re-running is a no-op; a database that never had
# the bootstrap passes; and the guard aborts BEFORE any change when an object
# outside the schema depends on a helper.
#
# Everything runs as a NON-superuser role with CREATEROLE that owns the scratch
# database - the shape of an RDS master user. That is the point: a true
# superuser is allowed more (the first version of the drop used DROP OWNED BY,
# which passes as a superuser and is refused on PostgreSQL 16+ for everyone
# else), so a superuser run would not prove the script works in production.
#
# Needs a local PostgreSQL the admin user can reach as a superuser. Defaults
# match this repo's test cluster (user test / password test on 5433):
#   sudo pg_ctlcluster 18 main start -- -p 5433
# Override with DD_TEST_PG* env vars. Nothing touches AWS.
#
# Run: bash infra/aws/scripts/test-drop-datadog-dbm.sh
# ---------------------------------------------------------------------------
set -u

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
SCRIPTS="$REPO/infra/aws/scripts"
export PGHOST="${DD_TEST_PGHOST:-localhost}" PGPORT="${DD_TEST_PGPORT:-5433}"
ADMIN_USER="${DD_TEST_PGUSER:-test}"
ADMIN_PW="${DD_TEST_PGPASSWORD:-test}"
MASTER=dd390_test_master          # the RDS-master stand-in: no superuser, CREATEROLE, owns the database
MASTER_PW=dd390_test_master_pw
SCRATCH=dd390_drop_scratch
A=(psql -X -v ON_ERROR_STOP=1 -q -U "$ADMIN_USER")       # as the superuser: setup and teardown only
M=(psql -X -v ON_ERROR_STOP=1 -q -U "$MASTER")           # as the master stand-in: every script under test
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

pass=0; fail=0
ok()  { pass=$((pass + 1)); echo "  PASS $1"; }
bad() { fail=$((fail + 1)); echo "  FAIL $1"; }
chk() { if [ "$2" = "$3" ]; then ok "$1"; else bad "$1 (got '$2', want '$3')"; fi; }
err() { grep -o 'ERROR:.*' "$1" | head -1 | cut -c1-140; }
ddpass=deadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef

# The bootstrap as it last existed: the parent of the commit that deleted it.
# Two lines are dropped: pg_stat_statements needs the library preloaded, and
# granting a predefined role needs what only a superuser has.
DEL="$(git -C "$REPO" log --diff-filter=D --format=%H -1 -- infra/aws/scripts/init-datadog-dbm.sql)"
[ -n "$DEL" ] || { echo "cannot find the commit that deleted init-datadog-dbm.sql"; exit 2; }
git -C "$REPO" show "${DEL}^:infra/aws/scripts/init-datadog-dbm.sql" \
  | grep -v -e pg_stat_statements -e pg_monitor >"$TMP/init.sql"

echo "== drop-datadog-dbm.sql + check-datadog-dbm.sql tests (as a non-superuser master) =="
PGPASSWORD="$ADMIN_PW" "${A[@]}" -d postgres \
  -c "drop database if exists $SCRATCH" \
  -c "drop role if exists $MASTER" \
  -c "create role $MASTER login password '$MASTER_PW' nosuperuser createrole createdb" \
  -c "create database $SCRATCH owner $MASTER" >/dev/null 2>&1 || { echo "cannot create the scratch role/database"; exit 2; }
export PGPASSWORD="$MASTER_PW"

echo "-- T1: the original bootstrap recreates the footprint"
"${M[@]}" -d "$SCRATCH" -v ddpass="$ddpass" -f "$TMP/init.sql" >"$TMP/init.out" 2>&1 && ok "footprint created" || { bad "bootstrap: $(err "$TMP/init.out")"; exit 1; }

echo "-- T2: the check fails while the footprint exists"
"${M[@]}" -d "$SCRATCH" -f "$SCRIPTS/check-datadog-dbm.sql" >/dev/null 2>"$TMP/c1"; rc=$?
[ "$rc" != "0" ] && ok "check exits non-zero" || bad "check passed on a dirty database"
echo "       $(err "$TMP/c1")"

echo "-- T3: drop without drop_role removes schema + privileges, keeps the role"
"${M[@]}" -d "$SCRATCH" -f "$SCRIPTS/drop-datadog-dbm.sql" >"$TMP/d1.out" 2>&1; rc=$?
chk "drop exits 0" "$rc" "0"; err "$TMP/d1.out"
left="$("${M[@]}" -d "$SCRATCH" -At -c "select (select count(*) from pg_namespace where nspname = 'datadog') || ',' || (select count(*) from pg_namespace where nspacl::text like '%datadog%') || ',' || (select count(*) from pg_roles where rolname = 'datadog')")"
chk "schema,privileges gone and role kept (0,0,1)" "$left" "0,0,1"

echo "-- T4: the check still fails while the role exists, and says so"
"${M[@]}" -d "$SCRATCH" -f "$SCRIPTS/check-datadog-dbm.sql" >/dev/null 2>"$TMP/c2"; rc=$?
[ "$rc" != "0" ] && ok "check exits non-zero" || bad "check passed with the role present"
grep -q "role datadog still exists" "$TMP/c2" && ok "message names the role" || bad "message: $(err "$TMP/c2")"

echo "-- T5: drop with drop_role=1 removes the role (CREATEROLE, not superuser)"
"${M[@]}" -d "$SCRATCH" -v drop_role=1 -f "$SCRIPTS/drop-datadog-dbm.sql" >"$TMP/d2.out" 2>&1; rc=$?
chk "drop exits 0" "$rc" "0"; err "$TMP/d2.out"
left="$("${M[@]}" -d "$SCRATCH" -At -c "select count(*) from pg_roles where rolname = 'datadog'")"
chk "role gone (0)" "$left" "0"

echo "-- T6: the check passes on the clean database"
"${M[@]}" -d "$SCRATCH" -f "$SCRIPTS/check-datadog-dbm.sql" >"$TMP/c3" 2>&1; rc=$?
chk "check exits 0" "$rc" "0"
grep -q "no monitoring schema, role, privilege, owner or session" "$TMP/c3" && ok "prints the clean line" || bad "output: $(cat "$TMP/c3")"

echo "-- T7: re-running both drop modes on the clean database is a no-op"
"${M[@]}" -d "$SCRATCH" -f "$SCRIPTS/drop-datadog-dbm.sql" >/dev/null 2>&1; a=$?
"${M[@]}" -d "$SCRATCH" -v drop_role=1 -f "$SCRIPTS/drop-datadog-dbm.sql" >/dev/null 2>&1; b=$?
chk "both re-runs exit 0" "$a$b" "00"

echo "-- T8: a database the master does not own and that never had the bootstrap: drop + check pass"
"${M[@]}" -d postgres -f "$SCRIPTS/drop-datadog-dbm.sql" >/dev/null 2>&1; a=$?
"${M[@]}" -d postgres -v drop_role=1 -f "$SCRIPTS/drop-datadog-dbm.sql" >/dev/null 2>&1; b=$?
"${M[@]}" -d postgres -f "$SCRIPTS/check-datadog-dbm.sql" >/dev/null 2>&1; c=$?
chk "drop, drop(role), check exit 0" "$a$b$c" "000"

echo "-- T9: the guard aborts BEFORE any change when an object outside the schema depends on a helper"
"${M[@]}" -d "$SCRATCH" -v ddpass="$ddpass" -f "$TMP/init.sql" >/dev/null 2>&1
"${M[@]}" -d "$SCRATCH" -c "create view public.depends_on_helper as select explain from datadog.explain_statement('select 1')" >/dev/null 2>&1 && ok "dependent view created" || bad "could not create the dependent view"
"${M[@]}" -d "$SCRATCH" -f "$SCRIPTS/drop-datadog-dbm.sql" >/dev/null 2>"$TMP/d3"; rc=$?
[ "$rc" != "0" ] && ok "drop exits non-zero" || bad "drop succeeded despite a dependent"
grep -q "object(s) outside the datadog schema depend on it" "$TMP/d3" && ok "message names the reason" || bad "message: $(err "$TMP/d3")"
left="$("${M[@]}" -d "$SCRATCH" -At -c "select (select count(*) from pg_namespace where nspname = 'datadog') || ',' || (select count(*) from pg_class where relname = 'depends_on_helper')")"
chk "schema and view both still there (1,1)" "$left" "1,1"
"${M[@]}" -d "$SCRATCH" -c "drop view public.depends_on_helper" >/dev/null 2>&1
"${M[@]}" -d "$SCRATCH" -v drop_role=1 -f "$SCRIPTS/drop-datadog-dbm.sql" >/dev/null 2>&1 && ok "after removing the dependent, the drop succeeds" || bad "drop after cleanup"

echo "-- T10: an object the role owns aborts the drop before any change"
"${M[@]}" -d "$SCRATCH" -v ddpass="$ddpass" -f "$TMP/init.sql" >/dev/null 2>&1
"${M[@]}" -d "$SCRATCH" -c "create table public.owned_by_datadog (x int)" >/dev/null 2>&1
# Only a superuser (or a member of the role) can hand a table to another role.
PGPASSWORD="$ADMIN_PW" "${A[@]}" -d "$SCRATCH" -c "alter table public.owned_by_datadog owner to datadog" >/dev/null 2>&1 && ok "table transferred to the role" || bad "could not transfer the table"
"${M[@]}" -d "$SCRATCH" -f "$SCRIPTS/drop-datadog-dbm.sql" >/dev/null 2>"$TMP/d4"; rc=$?
[ "$rc" != "0" ] && ok "drop exits non-zero" || bad "drop succeeded despite an owned object"
grep -q "the datadog role owns 1 object(s) here" "$TMP/d4" && ok "message names the reason" || bad "message: $(err "$TMP/d4")"
left="$("${M[@]}" -d "$SCRATCH" -At -c "select (select count(*) from pg_namespace where nspname = 'datadog') || ',' || (select count(*) from pg_class where relname = 'owned_by_datadog')")"
chk "schema and table both still there (1,1)" "$left" "1,1"
PGPASSWORD="$ADMIN_PW" "${A[@]}" -d "$SCRATCH" -c "drop table public.owned_by_datadog" >/dev/null 2>&1
"${M[@]}" -d "$SCRATCH" -v drop_role=1 -f "$SCRIPTS/drop-datadog-dbm.sql" >/dev/null 2>&1 && ok "after removing the owned object, the drop succeeds" || bad "drop after cleanup"

PGPASSWORD="$ADMIN_PW" "${A[@]}" -d postgres -c "drop database if exists $SCRATCH" -c "drop role if exists $MASTER" >/dev/null 2>&1
echo
echo "== result: $pass passed, $fail failed =="
[ "$fail" = "0" ]
