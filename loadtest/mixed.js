import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js'
import { check, sleep } from 'k6'
import http from 'k6/http'
import { Counter, Rate, Trend } from 'k6/metrics'

// Mixed CRUD load test for the cqrs-demo API (oRPC over HTTP).
// Workload: ~70% reads (list/get), ~20% creates, ~10% updates.
//
// Run via the orchestrator (resets DB + warmup + measured run + saved summary):
//   bash loadtest/run.sh crud
// Or directly (API must be running, DB already seeded):
//   API_URL=http://localhost:3101 k6 run loadtest/mixed.js
//
// Env knobs: API_URL, PEAK_VUS, RAMP, HOLD, THINK (think-time s, default 0 = max stress),
//            K6_MODE=warmup (short discard run), SUMMARY_OUT (summary json path).

const API_URL = __ENV.API_URL || 'http://localhost:3101'
const RPC = `${API_URL}/rpc`
const HEADERS = { 'Content-Type': 'application/json' }

const MODE = __ENV.K6_MODE || 'run'
const PEAK_VUS = Number(__ENV.PEAK_VUS || 30)
const RAMP = __ENV.RAMP || '15s'
const HOLD = __ENV.HOLD || '45s'
const THINK = Number(__ENV.THINK || 0)

// Per-operation latency so a mixed run still separates read vs create vs update.
const readTrend = new Trend('op_read_ms', true)
const createTrend = new Trend('op_create_ms', true)
const updateTrend = new Trend('op_update_ms', true)
const opErrors = new Rate('op_errors')
const opTotal = new Counter('op_total')

export const options =
  MODE === 'warmup'
    ? { vus: 10, duration: '10s', thresholds: {} }
    : {
        scenarios: {
          mixed: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
              { duration: RAMP, target: PEAK_VUS },
              { duration: HOLD, target: PEAK_VUS },
              { duration: '10s', target: 0 },
            ],
            gracefulStop: '5s',
          },
        },
        summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
        thresholds: {
          http_req_failed: ['rate<0.01'],
          http_req_duration: ['p(95)<800'],
          op_errors: ['rate<0.01'],
        },
      }

function rpc(path, input) {
  return http.post(`${RPC}/${path}`, JSON.stringify({ json: input }), {
    headers: HEADERS,
    tags: { op: path },
  })
}

const randItem = (arr) => arr[Math.floor(Math.random() * arr.length)]
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min

export function setup() {
  const cityRes = http.post(`${RPC}/cities/list`, '{}', { headers: HEADERS })
  const cityIds = (JSON.parse(cityRes.body).json || []).map((c) => c.id)

  const listRes = rpc('bookings/list', { page: 1, pageSize: 100 })
  const bookingIds = (JSON.parse(listRes.body).json.items || []).map((b) => b.id)

  if (cityIds.length < 2 || bookingIds.length === 0) {
    throw new Error('Setup failed: seed cities and a baseline of bookings first (db:reset).')
  }
  return { cityIds, bookingIds }
}

function newBookingPayload(cityIds) {
  const start = randItem(cityIds)
  let dest = randItem(cityIds)
  while (dest === start) dest = randItem(cityIds)
  return {
    name: `LoadTest ${randInt(1, 1_000_000)}`,
    pax: randInt(1, 8),
    dateTime: new Date(Date.now() + randInt(-30, 30) * 86_400_000).toISOString(),
    startLocationId: start,
    destinationId: dest,
  }
}

function record(res) {
  const good = res.status === 200
  opErrors.add(!good)
  opTotal.add(1)
  return good
}

function doRead(data) {
  const res =
    Math.random() < 0.5
      ? rpc('bookings/list', { page: randInt(1, 20), pageSize: 10 })
      : rpc('bookings/get', { id: randItem(data.bookingIds) })
  readTrend.add(res.timings.duration)
  check(res, { 'read ok': (r) => record(r) })
}

function doCreate(data) {
  const res = rpc('bookings/create', newBookingPayload(data.cityIds))
  createTrend.add(res.timings.duration)
  check(res, { 'create ok': (r) => record(r) })
}

function doUpdate(data) {
  const payload = newBookingPayload(data.cityIds)
  payload.id = randItem(data.bookingIds)
  const res = rpc('bookings/update', payload)
  updateTrend.add(res.timings.duration)
  check(res, { 'update ok': (r) => record(r) })
}

export default function (data) {
  const r = Math.random()
  if (r < 0.7) doRead(data)
  else if (r < 0.9) doCreate(data)
  else doUpdate(data)
  if (THINK > 0) sleep(THINK)
}

export function handleSummary(data) {
  if (MODE === 'warmup') return {}
  const out = __ENV.SUMMARY_OUT || 'loadtest/results/summary.json'
  return {
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
    [out]: JSON.stringify(data, null, 2),
  }
}
