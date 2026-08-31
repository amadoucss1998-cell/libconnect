/**
 * Vercel serverless entry.
 *
 * The app is imported lazily inside the handler rather than at module scope.
 * If it throws while starting — a bad import, a missing binding, a broken
 * environment — Vercel's own page says only FUNCTION_INVOCATION_FAILED, and
 * the real reason is buried in the function logs. Catching it here turns that
 * into a readable JSON response at whatever URL was requested.
 */

import type { IncomingMessage, ServerResponse } from 'node:http'

type ExpressLike = (req: IncomingMessage, res: ServerResponse) => void

let appPromise: Promise<ExpressLike> | null = null

async function loadApp(): Promise<ExpressLike> {
  const mod = await import('../src/app.ts')
  return mod.default as unknown as ExpressLike
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    appPromise ??= loadApp()
    const app = await appPromise
    return app(req, res)
  } catch (err) {
    // Let the next request try again rather than caching a transient failure.
    appPromise = null

    const error = err as Error
    console.error('[boot] the app failed to start', error)

    res.statusCode = 500
    res.setHeader('content-type', 'application/json')
    res.end(
      JSON.stringify(
        {
          error: 'FixitLIB failed to start',
          message: error?.message || String(err),
          name: error?.name,
          // Enough to identify the failing module without leaking secrets.
          where: error?.stack?.split('\n').slice(0, 4).join(' | '),
          hint:
            'Check the Vercel function logs for the full stack. Most often this is a' +
            ' missing environment variable or a module that will not load on the' +
            ' serverless runtime.',
        },
        null,
        2
      )
    )
  }
}
