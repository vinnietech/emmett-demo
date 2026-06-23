#!/usr/bin/env node
// Compare two (or more) k6 summary JSON files side by side.
//   node loadtest/compare.mjs loadtest/results/crud-*.json loadtest/results/cqrs-*.json
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

const files = process.argv.slice(2)
if (files.length < 2) {
  console.error('Usage: node loadtest/compare.mjs <a.json> <b.json> [...]')
  process.exit(1)
}

const m = (d, name, field) => d.metrics?.[name]?.values?.[field]
const round = (n) => (typeof n === 'number' ? Math.round(n * 10) / 10 : '—')

const extract = (d) => ({
  'req/s': round(m(d, 'http_reqs', 'rate')),
  iterations: m(d, 'iterations', 'count') ?? '—',
  'http avg ms': round(m(d, 'http_req_duration', 'avg')),
  'http p95 ms': round(m(d, 'http_req_duration', 'p(95)')),
  'http p99 ms': round(m(d, 'http_req_duration', 'p(99)')),
  'read p95 ms': round(m(d, 'op_read_ms', 'p(95)')),
  'create p95 ms': round(m(d, 'op_create_ms', 'p(95)')),
  'update p95 ms': round(m(d, 'op_update_ms', 'p(95)')),
  'failed %': round((m(d, 'http_req_failed', 'rate') ?? 0) * 100),
})

const table = {}
const cols = files.map((f) => ({
  name: basename(f),
  data: extract(JSON.parse(readFileSync(f, 'utf8'))),
}))
for (const key of Object.keys(cols[0].data)) {
  table[key] = {}
  for (const c of cols) table[key][c.name] = c.data[key]
}
console.table(table)
