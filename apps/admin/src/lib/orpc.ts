// Type-only import — erased at build time, so no API code is bundled into the web app.
import type { AppRouter } from '@cqrs-demo/api/router'
import { createORPCClient } from '@orpc/client'
import { RPCLink } from '@orpc/client/fetch'
import type { RouterClient } from '@orpc/server'
import { createTanstackQueryUtils } from '@orpc/tanstack-query'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3101'

const link = new RPCLink({
  url: `${API_URL}/rpc`,
})

export const client: RouterClient<AppRouter> = createORPCClient(link)

/** TanStack Query helpers, e.g. `orpc.bookings.list.queryOptions({ input })`. */
export const orpc = createTanstackQueryUtils(client)
