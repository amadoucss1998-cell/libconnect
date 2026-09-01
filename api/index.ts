/**
 * Vercel serverless entry.
 *
 * Imports the COMPILED server from dist/, not the TypeScript source. Vercel
 * transpiles this file but does not compile the rest of the project, so a
 * relative import of a .ts file resolves to nothing at runtime — that is
 * exactly the ERR_MODULE_NOT_FOUND this deployment hit. `npm run build`
 * produces dist/ during the Vercel build, and the tracer follows the plain
 * JavaScript from here.
 *
 * The app is loaded lazily inside the handler so a failure while starting
 * comes back as readable JSON rather than Vercel's generic crash page.
 */

import type { IncomingMessage, ServerResponse } from 'node:http'

type ExpressLike = (req: IncomingMessage, res: ServerResponse) => void

let appPromise: Promise<ExpressLike> | null = null

async function loadApp(): Promise<ExpressLike> {
  const mod = await import('../dist/app.js')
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
          where: error?.stack?.split('\n').slice(0, 4).join(' | '),
          hint:
            'If this says a module cannot be found, the build did not produce dist/.' +
            ' Check that the Vercel build command is `npm run build`.',
        },
        null,
        2
      )
    )
  }
}
