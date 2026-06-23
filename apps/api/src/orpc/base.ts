import { os } from '@orpc/server'

// No auth and no per-request context in this demo — a single public builder is
// all we need. When Emmett is wired in, command/query handlers can hang off this
// same base (give `os.$context<...>()` a context type then).
export const pub = os
