import 'dotenv/config'
import { serve } from '@hono/node-server'
import { onError } from '@orpc/server'
import { RPCHandler } from '@orpc/server/fetch'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { migrateEventStore } from './lib/eventStore'
import { router } from './router'

// Ensure the Emmett event-store tables exist before serving.
await migrateEventStore()

const trustedOrigins = (process.env.TRUSTED_ORIGINS ?? 'http://localhost:3000').split(',')

const app = new Hono()

app.use(
  '*',
  cors({
    origin: trustedOrigins,
    credentials: true,
  }),
)

// oRPC — typed procedures under /rpc/*
const handler = new RPCHandler(router, {
  interceptors: [onError((error) => console.error(error))],
})

app.use('/rpc/*', async (c, next) => {
  const { matched, response } = await handler.handle(c.req.raw, {
    prefix: '/rpc',
    context: {},
  })

  if (matched) {
    return c.newResponse(response.body, response)
  }

  return next()
})

app.get('/', (c) => c.text('cqrs-demo API'))

const port = Number(process.env.PORT ?? 3001)

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`cqrs-demo API listening on http://localhost:${info.port}`)
})
