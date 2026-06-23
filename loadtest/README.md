# Load testing — cqrs-demo API

A [k6](https://k6.io) harness that stress-tests the booking API with a **mixed CRUD workload**
(~70% reads, ~20% creates, ~10% updates), so the same scenario can be re-run after Emmett/CQRS is
added and the results compared.

## Prerequisites

- **k6** — `brew install k6`
- API running on `:3101` — `bun --filter @cqrs-demo/api dev` (or `bun run dev`)

## Run a benchmark

```bash
bash loadtest/run.sh crud
```

This resets the DB to a fixed baseline (200 bookings), runs a 10s warmup (discarded), then the
measured run, and writes `loadtest/results/crud-<timestamp>.json`.

Tune the load with env vars:

```bash
PEAK_VUS=60 HOLD=2m bash loadtest/run.sh crud     # heavier / longer
THINK=0.2 bash loadtest/run.sh crud               # add 200ms think-time per iteration
BASELINE=1000 bash loadtest/run.sh crud           # bigger starting table
```

## Endpoints exercised

| Op | oRPC procedure | HTTP |
|----|----------------|------|
| read (list) | `bookings.list` | `POST /rpc/bookings/list` |
| read (one)  | `bookings.get`  | `POST /rpc/bookings/get` |
| create      | `bookings.create` | `POST /rpc/bookings/create` |
| update      | `bookings.update` | `POST /rpc/bookings/update` |

## Reading the output

k6 prints a summary; the key numbers:

- `http_reqs` rate → **throughput (req/s)**
- `http_req_duration` p95/p99 → **latency tail**
- `op_read_ms` / `op_create_ms` / `op_update_ms` → **per-operation latency** (custom trends)
- `http_req_failed` / `op_errors` → **error rate** (thresholds fail the run if ≥1%)

## Compare CRUD vs CQRS later

1. Now (CRUD): `bash loadtest/run.sh crud`
2. After adding Emmett/CQRS: `bash loadtest/run.sh cqrs`
3. Diff:

```bash
node loadtest/compare.mjs loadtest/results/crud-*.json loadtest/results/cqrs-*.json
```

Keep the machine, baseline, and `PEAK_VUS`/`HOLD` identical between runs for a fair comparison.

## Files

- `mixed.js` — the k6 scenario (env-configurable)
- `run.sh` — reset → warmup → measured run → save summary
- `compare.mjs` — side-by-side table of two summary files
- `results/` — saved summaries (gitignored)
