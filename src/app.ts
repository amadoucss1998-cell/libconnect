/**
 * FixitLIB server.
 *
 * Deliberately thin: the client talks to Firebase directly for auth, data and
 * photos. This layer exists to hand the browser its Firebase web config from
 * the environment (so no keys are committed), to verify ID tokens for anything
 * that must be trusted server-side, and to serve the static app in local dev.
 */

import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { verifyIdToken } from './firebase-admin.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = path.join(__dirname, '..', 'public')

export const app = express()

app.disable('x-powered-by')
app.use(express.json({ limit: '1mb' }))

/* --------------------------------------------------------------------------
   Public config
   -------------------------------------------------------------------------- */

/**
 * Firebase web config is public by design — it identifies the project, it does
 * not authorise anything. Access is controlled by the security rules in
 * firestore.rules and storage.rules. Serving it from env vars still beats
 * committing it: the same build can point at dev and production projects.
 */
function firebaseWebConfig() {
  const cfg = {
    apiKey: process.env.FIREBASE_API_KEY,
    authDomain: process.env.FIREBASE_AUTH_DOMAIN,
    projectId: process.env.FIREBASE_PROJECT_ID,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.FIREBASE_APP_ID,
  }
  // Without an apiKey and projectId the client falls back to demo mode.
  return cfg.apiKey && cfg.projectId ? cfg : null
}

app.get('/api/config', (_req, res) => {
  res.set('cache-control', 'no-store')
  res.json({
    firebase: firebaseWebConfig(),
    // Indicative LRD per USD. Both currencies circulate in Liberia.
    fxRate: Number(process.env.FIXITLIB_FX_RATE) || 192,
  })
})

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    mode: firebaseWebConfig() ? 'firebase' : 'demo',
    timestamp: new Date().toISOString(),
  })
})

/* --------------------------------------------------------------------------
   Authenticated example endpoint
   -------------------------------------------------------------------------- */

/**
 * Anything the client must not be trusted to assert (payout state, verification
 * tiers, admin actions) belongs behind this pattern rather than in the browser.
 */
app.get('/api/me', async (req, res) => {
  const header = req.get('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Missing bearer token' })

  try {
    const decoded = await verifyIdToken(token)
    if (!decoded) {
      return res.status(503).json({ error: 'Server-side Firebase Admin is not configured' })
    }
    res.json({
      uid: decoded.uid,
      email: decoded.email ?? null,
      name: decoded.name ?? null,
      provider: decoded.firebase?.sign_in_provider ?? null,
    })
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired token' })
  }
})

/** An unmatched /api route is an API call, so it gets JSON, not Express's
 *  default HTML error page. Registered before the static handler so it wins. */
app.all('/api/*', (req, res) => {
  res.status(404).json({ error: 'Not found', path: req.path })
})

/* --------------------------------------------------------------------------
   Static app
   -------------------------------------------------------------------------- */

/**
 * Only mounted when public/ is actually on disk. In the Vercel serverless
 * bundle it is not — the platform serves those files from its CDN and only
 * routes /api/* here — and sendFile on a missing directory would turn every
 * stray request into a 500.
 */
if (fs.existsSync(PUBLIC_DIR)) {
  app.use(
    express.static(PUBLIC_DIR, {
      setHeaders(res, filePath) {
        // The shell and the service worker must revalidate every time, or a
        // stale worker keeps serving an old build.
        if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
          res.setHeader('cache-control', 'no-cache')
        }
      },
    })
  )

  // Hash routing means every app URL is still `/`, so this only catches
  // refreshes of unknown paths.
  app.get('*', (_req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'))
  })
}

export default app
