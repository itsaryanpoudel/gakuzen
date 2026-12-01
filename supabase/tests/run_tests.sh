#!/usr/bin/env bash
# Runs the database tests against throwaway local PostgreSQL databases.
# Needs a local PostgreSQL 15+ server. Example:
#   PGHOST=/var/tmp/pgtest PGPORT=54329 PGUSER=postgres supabase/tests/run_tests.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=gakuzen_test_$$
trap 'dropdb --if-exists "$DB" 2>/dev/null; dropdb --if-exists "${DB}_all" 2>/dev/null' EXIT

# 1) Every migration (including the question bank) loads without errors.
createdb "${DB}_all"
psql -q -v ON_ERROR_STOP=1 -d "${DB}_all" -f tests/supabase_mock.sql
for f in migrations/*.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "${DB}_all" -f "$f"
done
echo "All migrations load: $(psql -Atd "${DB}_all" -c 'select count(*) from public.questions') questions"
# 0017 doubles the growth levels only once, even when the file is run again.
PGOPTIONS='--client-min-messages=warning' psql -q -v ON_ERROR_STOP=1 -d "${DB}_all" -f migrations/0017_levels_twice_as_hard.sql
[ "$(psql -Atd "${DB}_all" -c 'select min_lifetime_credits from public.growth_levels where level = 2')" = 100 ] \
  || { echo "FAILED: running 0017 again doubled the levels again"; exit 1; }
echo "0017 run twice: levels doubled once"

# 2) Behaviour tests on the schema alone (with small test questions).
createdb "$DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests/supabase_mock.sql
# Every migration except the big question bank (the tests use small test questions).
for f in migrations/*.sql; do
  case "$f" in *question_bank*) continue ;; esac
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"
done
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests/schema_test.sql 2>&1 | grep -E 'NOTICE|ERROR|PASSED|CONTEXT' | sed 's/^psql:[^ ]* //'
