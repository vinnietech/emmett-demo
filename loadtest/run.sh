#!/usr/bin/env bash
# Orchestrate one comparable load-test run:
#   reset DB to baseline -> warmup (discarded) -> measured run -> save summary json.
#
# Usage:
#   bash loadtest/run.sh [label]      # label defaults to "crud" (use "cqrs" later)
# Env knobs (forwarded to k6): API_URL, PEAK_VUS, RAMP, HOLD, THINK
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

API_URL="${API_URL:-http://localhost:3101}"
LABEL="${1:-crud}"
mkdir -p loadtest/results
TS="$(date +%Y%m%d-%H%M%S)"
OUT="loadtest/results/${LABEL}-${TS}.json"

echo "==> API check: $API_URL"
if ! curl -sf "$API_URL/" >/dev/null; then
  echo "    API not reachable. Start it first:  bun --filter @cqrs-demo/api dev   (or: bun run dev)"
  exit 1
fi

echo "==> Reset DB to baseline (${BASELINE:-200} bookings)"
BASELINE="${BASELINE:-200}" bun --filter @cqrs-demo/api db:reset

echo "==> Warmup (10s, discarded)"
API_URL="$API_URL" K6_MODE=warmup k6 run --quiet loadtest/mixed.js >/dev/null 2>&1 || true

echo "==> Measured run (peak ${PEAK_VUS:-30} VUs)"
API_URL="$API_URL" SUMMARY_OUT="$OUT" k6 run loadtest/mixed.js

echo
echo "==> Saved: $OUT"
echo "    Compare two runs:  node loadtest/compare.mjs loadtest/results/crud-*.json loadtest/results/cqrs-*.json"
