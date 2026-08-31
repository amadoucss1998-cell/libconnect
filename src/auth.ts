/**
 * Google sign-in and sessions.
 *
 * Standard OAuth 2.0 authorization-code flow, then a signed cookie. There is
 * no session table: the cookie carries the user id and an HMAC over it, so a
 * serverless function can authenticate a request without a database round
 * trip. Signing out clears the cookie.
 */

import crypto from 'node:crypto'
import type { Request, Response, NextFunction } from 'express'
import { one, run } from './db.ts'

const COOKIE = 'fixitlib_session'
const MAX_AGE_DAYS = 30

export type SessionUser = {
  id: string
  name: string
  email: string | null
  photoURL: string | null
}

/* --------------------------------------------------------------------------
   Cookie signing
   -------------------------------------------------------------------------- */

function secret() {
  const s = process.env.SESSION_SECRET
  if (!s) throw new Error('SESSION_SECRET is not set')
  return s
}

const b64url = (buf: Buffer | string) =>
  Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const unb64url = (s: string) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')

function sign(payload: object) {
  const body = b64url(JSON.stringify(payload))
  const mac = b64url(crypto.createHmac('sha256', secret()).update(body).digest())
  return `${body}.${mac}`
}

function verify(token: string): { uid: string; exp: number } | null {
  const [body, mac] = token.split('.')
  if (!body || !mac) return null

  const expected = crypto.createHmac('sha256', secret()).update(body).digest()
  const given = unb64url(mac)
  // Constant-time compare; timingSafeEqual throws on a length mismatch.
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null

  try {
    const data = JSON.parse(unb64url(body).toString())
    if (!data.uid || typeof data.exp !== 'number' || data.exp < Date.now()) return null
    return data
  } catch {
    return null
  }
}

function parseCookies(header = '') {
  const out: Record<string, string> = {}
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  }
  return out
}

function setSession(res: Response, uid: string) {
  const exp = Date.now() + MAX_AGE_DAYS * 864e5
  const token = sign({ uid, exp })
  const secure = process.env.NODE_ENV === 'production' || !!process.env.VERCEL
  res.setHeader(
    'set-cookie',
    `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_DAYS * 86400}` +
      (secure ? '; Secure' : '')
  )
}

export function clearSession(res: Response) {
  res.setHeader('set-cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`)
}

/* --------------------------------------------------------------------------
   Middleware
   -------------------------------------------------------------------------- */

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: SessionUser
    }
  }
}

/** Attaches req.user when the cookie is valid. Never rejects. */
export async function attachUser(req: Request, _res: Response, next: NextFunction) {
  const token = parseCookies(req.headers.cookie)[COOKIE]
  if (!token) return next()

  const session = verify(token)
  if (!session) return next()

  const row = await one<{ id: string; name: string; email: string | null; photo_url: string | null }>(
    'select id, name, email, photo_url from users where id = ?',
    [session.uid]
  )
  if (row) {
    req.user = { id: row.id, name: row.name, email: row.email, photoURL: row.photo_url }
  }
  next()
}

/** Guards a route. Everything that writes uses this. */
export function requireUser(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: 'Sign in to continue' })
  next()
}

/* --------------------------------------------------------------------------
   Users
   -------------------------------------------------------------------------- */

async function upsertGoogleUser(profile: {
  sub: string
  name?: string
  email?: string
  picture?: string
}): Promise<SessionUser> {
  const existing = await one<{ id: string }>('select id from users where google_sub = ?', [profile.sub])

  if (existing) {
    await run('update users set name = ?, email = ?, photo_url = ? where id = ?', [
      profile.name || 'Neighbour',
      profile.email || null,
      profile.picture || null,
      existing.id,
    ])
    return {
      id: existing.id,
      name: profile.name || 'Neighbour',
      email: profile.email || null,
      photoURL: profile.picture || null,
    }
  }

  const id = crypto.randomUUID()
  await run(
    `insert into users (id, google_sub, email, name, photo_url, created_at)
     values (?, ?, ?, ?, ?, ?)`,
    [id, profile.sub, profile.email || null, profile.name || 'Neighbour', profile.picture || null, Date.now()]
  )
  return { id, name: profile.name || 'Neighbour', email: profile.email || null, photoURL: profile.picture || null }
}

/* --------------------------------------------------------------------------
   Google OAuth
   -------------------------------------------------------------------------- */

export const googleConfigured = () =>
  !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET

function redirectUri(req: Request) {
  if (process.env.OAUTH_REDIRECT_URI) return process.env.OAUTH_REDIRECT_URI
  // Behind Vercel's proxy the protocol is only in the forwarded header.
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol
  return `${proto}://${req.get('host')}/api/auth/callback`
}

/** Step 1: send the browser to Google. */
export function startGoogleLogin(req: Request, res: Response) {
  if (!googleConfigured()) {
    return res.status(503).json({ error: 'Google sign-in is not configured on this server' })
  }
  // The state is signed so the callback can prove it started here.
  const state = sign({ uid: 'oauth', exp: Date.now() + 10 * 60_000 })
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(req),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  })
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`)
}

/** Step 2: exchange the code, create the session, return to the app. */
export async function finishGoogleLogin(req: Request, res: Response) {
  const { code, state } = req.query as { code?: string; state?: string }
  if (!code || !state || !verify(state)) {
    return res.status(400).send('Sign-in failed: bad request state. Please try again.')
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri(req),
        grant_type: 'authorization_code',
      }),
    })

    if (!tokenRes.ok) throw new Error(`Google rejected the code (${tokenRes.status})`)
    const tokens = (await tokenRes.json()) as { id_token?: string }
    if (!tokens.id_token) throw new Error('No id_token in Google response')

    // The token came straight from Google over TLS, authenticated with our
    // client secret, so the payload is trustworthy without a JWKS check.
    const payloadPart = tokens.id_token.split('.')[1]
    if (!payloadPart) throw new Error('Malformed id_token')
    const profile = JSON.parse(unb64url(payloadPart).toString())

    const user = await upsertGoogleUser(profile)
    setSession(res, user.id)
    res.redirect('/')
  } catch (err) {
    console.error('[auth] google callback failed', err)
    res.status(502).send('Sign-in failed. Please try again.')
  }
}

/* --------------------------------------------------------------------------
   Development login
   -------------------------------------------------------------------------- */

/**
 * Signs in a named local account without Google. Gated on ALLOW_DEV_LOGIN and
 * refused whenever the app is running on Vercel, so it cannot be reached in
 * production even if the variable is set by accident.
 */
export const devLoginAllowed = () =>
  process.env.ALLOW_DEV_LOGIN === '1' && !process.env.VERCEL && process.env.NODE_ENV !== 'production'

export async function devLogin(req: Request, res: Response) {
  if (!devLoginAllowed()) return res.status(404).json({ error: 'Not found' })

  const name = String((req.body?.name || 'Test User')).slice(0, 60)
  const key = `dev:${name.toLowerCase().replace(/\s+/g, '-')}`
  const user = await upsertGoogleUser({ sub: key, name, email: `${key}@example.test` })
  setSession(res, user.id)
  res.json({ user })
}
