/**
 * FixitLIB server.
 *
 * Everything the app needs lives here: accounts, the REST API over Turso, and
 * photo storage. The browser talks only to this origin, so there is no
 * database credential anywhere near the client.
 */

import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { migrate, isTurso } from './db.ts'
import { attachUser, changePassword, clearSession, requireUser, signIn, signUp } from './auth.ts'
import { asyncSafe } from './http.ts'
import { catalogRouter } from './routes/catalog.ts'
import { jobsRouter } from './routes/jobs.ts'
import { chatRouter } from './routes/chat.ts'
import { photosRouter } from './routes/photos.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = path.join(__dirname, '..', 'public')

/**
 * Last resort. Anything that still escapes is logged rather than being allowed
 * to end the process — one stray rejection should not take down every other
 * request the instance is serving.
 */
process.on('unhandledRejection', (reason) => {
  console.error('[process] unhandled rejection', reason)
})

export const app = express()
app.disable('x-powered-by')
app.set('trust proxy', true)

/* --------------------------------------------------------------------------
   Request pipeline
   -------------------------------------------------------------------------- */

// Photos are posted as a raw body, so JSON parsing has to skip them.
app.use((req, res, next) => (req.path === '/api/photos' ? next() : express.json({ limit: '1mb' })(req, res, next)))

app.get('/api/config', (_req, res) => {
  res.set('cache-control', 'no-store')
  res.json({
    // Indicative LRD per USD. Both currencies circulate in Liberia.
    fxRate: Number(process.env.FIXITLIB_FX_RATE) || 192,
  })
})

app.get('/api/health', asyncSafe(async (_req: express.Request, res: express.Response) => {
  const problems: string[] = []
  if (!process.env.SESSION_SECRET) problems.push('SESSION_SECRET')

  if (!process.env.TURSO_DATABASE_URL && process.env.VERCEL) problems.push('TURSO_DATABASE_URL')

  let database = 'ok'
  try {
    await migrate()
  } catch (err) {
    database = (err as Error).message
    problems.push('database')
  }

  res.status(problems.length ? 503 : 200).json({
    status: problems.length ? 'unconfigured' : 'ok',
    database,
    storage: isTurso() ? 'turso' : 'local sqlite file',
    missing: problems,
    timestamp: new Date().toISOString(),
  })
}))

/**
 * The schema is applied on the first request of each process. On Vercel every
 * cold start runs it once; the statements are all `if not exists`, so it costs
 * one cheap round trip and keeps deploys from needing a migration step.
 *
 * Registered after /api/health and /api/config on purpose: those two have to
 * keep answering when the database is the thing that is broken.
 */
app.use('/api', async (_req, res, next) => {
  try {
    await migrate()
    next()
  } catch (err) {
    console.error('[db] migration failed', err)
    // The reason travels with the response. Without it the only symptom is a
    // blank 503 and the cause is buried in the function logs.
    res.status(503).json({
      error: 'Database unavailable',
      message: (err as Error)?.message || String(err),
      hint: 'Check TURSO_DATABASE_URL and TURSO_AUTH_TOKEN, then redeploy.',
    })
  }
})

app.use('/api', asyncSafe(attachUser))

/* --------------------------------------------------------------------------
   Auth
   -------------------------------------------------------------------------- */

app.post('/api/auth/signup', asyncSafe(signUp))
app.post('/api/auth/signin', asyncSafe(signIn))
app.post('/api/auth/password', requireUser, asyncSafe(changePassword))
app.post('/api/auth/signout', (_req, res) => {
  clearSession(res)
  res.json({ ok: true })
})

/* --------------------------------------------------------------------------
   API
   -------------------------------------------------------------------------- */

app.use('/api', catalogRouter)
app.use('/api', jobsRouter)
app.use('/api', chatRouter)
app.use('/api', photosRouter)

/** An unmatched /api route is an API call, so it gets JSON, not an HTML page. */
app.all('/api/*', (req, res) => {
  res.status(404).json({ error: 'Not found', path: req.path })
})

/**
 * Anything that throws or rejects anywhere above lands here. Without it an
 * error escapes as an unhandled rejection and takes the function down, which
 * is how a single bad query turns into FUNCTION_INVOCATION_FAILED.
 */
app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[api] unhandled error', err)
  if (res.headersSent) return
  res.status(err?.status && err.status < 600 ? err.status : 500).json({
    error: err?.message || 'Something went wrong on the server',
  })
})

/* --------------------------------------------------------------------------
   Static app
   -------------------------------------------------------------------------- */

/**
 * Only mounted when public/ is on disk. In the Vercel serverless bundle it is
 * not — the platform serves those files from its CDN and routes only /api/*
 * here — and sendFile on a missing directory would turn a stray request into
 * a 500.
 */
if (fs.existsSync(PUBLIC_DIR)) {
  app.use(
    express.static(PUBLIC_DIR, {
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
          res.setHeader('cache-control', 'no-cache')
        }
      },
    })
  )
  app.get('*', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')))
}

export default app
