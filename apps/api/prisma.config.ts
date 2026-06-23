import 'dotenv/config'
import { defineConfig, env } from 'prisma/config'

// Prisma 7 configuration. The CLI (migrate/studio) reads the connection URL from
// here; the runtime client connects via the pg driver adapter in src/lib/prisma.ts.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
})
