#!/usr/bin/env bash
# Starts the LOCAL Supabase stack, applies the migrations to real Postgres and runs the live integration tests.
# Needs Docker. Never touches a hosted project. Stops the stack it started on exit.
set -euo pipefail
cd "$(dirname "$0")/.."
docker info >/dev/null 2>&1 || { echo "Docker isn't running. Start Docker Desktop, then re-run."; exit 2; }
STARTED=0
if ! supabase status >/dev/null 2>&1; then supabase start; STARTED=1; fi
trap '[ "$STARTED" = 1 ] && supabase stop || true' EXIT
supabase db reset
eval "$(supabase status -o env | sed 's/^/export SB_/')"
export SUPABASE_LIVE_URL="${SB_API_URL}" SUPABASE_LIVE_ANON_KEY="${SB_ANON_KEY}" SUPABASE_LIVE_SERVICE_KEY="${SB_SERVICE_ROLE_KEY}"
export SUPABASE_LIVE_MAIL_URL="${SUPABASE_LIVE_MAIL_URL:-http://127.0.0.1:54324}"
npx vitest run supabase/tests/live.test.ts
