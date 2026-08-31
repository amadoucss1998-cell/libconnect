/**
 * FixitLIB server.
 *
 * Everything the app needs lives here: Google sign-in, the REST API over
 * Turso, and photo storage. The browser talks only to this origin, so there
 * is no database credential anywhere near the client.
 */

import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { migrate, isTurso } from './db.ts'
import {
  attachUser,
  clearSession,
  devLogin,
  devLoginAllowed,
  finishGoogleLogin,
  googleConfigured,
  startGoogleLogin,
} from './auth.ts'
import { catalogRouter } from './routes/catalog.ts'
import { jobsRouter } from './routes/jobs.ts'
import { chatRouter } from './routes/chat.ts'
import { photosRouter } from './routes/photos.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = path.join(__dirname, '..', 'public')

export const app = express()
app.disable('x-powered-by')
app.set('trust proxy', true)

/* --------------------------------------------------------------------------
   Request pipeline
   -------------------------------------------------------------------------- */

// Photos are posted as a raw body, so JSON parsing has to skip them.
app.use((req, res, next) => (req.path === '/api/photos' ? next() : express.json({ limit: '1mb' })(req, res, next)))

/**
 * The schema is applied on the first request of each process. On Vercel every
 * cold start runs it once; the statements are all `if not exists`, so it costs
 * one cheap round trip and keeps deploys from needing a migration step.
 */
app.use('/api', async (_req, res, next) => {
  try {
    await migrate()
    next()
  } catch (err) {
    console.error('[db] migration failed', err)
    res.status(503).json({ error: 'Database unavailable' })
  }
})

app.use('/api', attachUser)

/* --------------------------------------------------------------------------
   Auth
   -------------------------------------------------------------------------- */

app.get('/api/auth/google', startGoogleLogin)
app.get('/api/auth/callback', finishGoogleLogin)
app.post('/api/auth/dev', devLogin)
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

app.get('/api/config', (_req, res) => {
  res.set('cache-control', 'no-store')
  res.json({
    googleSignIn: googleConfigured(),
    devLogin: devLoginAllowed(),
    // Indicative LRD per USD. Both currencies circulate in Liberia.
    fxRate: Number(process.env.FIXITLIB_FX_RATE) || 192,
  })
})

app.get('/api/health', async (_req, res) => {
  const problems: string[] = []
  if (!process.env.SESSION_SECRET) problems.push('SESSION_SECRET')
  if (!googleConfigured() && !devLoginAllowed()) problems.push('GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET')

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
    googleSignIn: googleConfigured(),
    missing: problems,
    timestamp: new Date().toISOString(),
  })
})

/** An unmatched /api route is an API call, so it gets JSON, not an HTML page. */
app.all('/api/*', (req, res) => {
  res.status(404).json({ error: 'Not found', path: req.path })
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
