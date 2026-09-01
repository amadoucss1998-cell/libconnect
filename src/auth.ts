/**
 * Accounts and sessions.
 *
 * Sign-up and sign-in against our own users table. Passwords are hashed with
 * scrypt — a memory-hard KDF in Node's standard library, so there is no native
 * dependency to build on a serverless runtime.
 *
 * The session is a signed cookie rather than a session table: it carries the
 * user id and an HMAC over it, so a serverless function authenticates a
 * request without a database round trip. Signing out clears the cookie.
 */

import crypto from 'node:crypto'
import { promisify } from 'node:util'
import type { Request, Response, NextFunction } from 'express'
import { one, run } from './db.js'

const scrypt = promisify(crypto.scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: crypto.ScryptOptions
) => Promise<Buffer>

const COOKIE = 'fixitlib_session'
const MAX_AGE_DAYS = 30

/** Deliberately slow. Raise N as phones and servers get faster. */
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 }

/** Five wrong passwords buys a fifteen-minute wait. */
const MAX_ATTEMPTS = 5
const LOCKOUT_MS = 15 * 60_000

export type SessionUser = {
  id: string
  name: string
  email: string | null
  photoURL: string | null
}

/* --------------------------------------------------------------------------
   Password hashing
   -------------------------------------------------------------------------- */

/** Stored as `scrypt$N$r$p$salt$hash`, so the parameters travel with the hash. */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16)
  const hash = await scrypt(password, salt, SCRYPT.keylen, SCRYPT)
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64'), hash.toString('base64')].join('$')
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, saltB64, hashB64] = stored.split('$')
  if (scheme !== 'scrypt' || !saltB64 || !hashB64) return false

  const expected = Buffer.from(hashB64, 'base64')
  const actual = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  })
  return crypto.timingSafeEqual(actual, expected)
}

/* --------------------------------------------------------------------------
   Identifiers
   -------------------------------------------------------------------------- */

/**
 * Liberian numbers get written every way there is — 0770…, 231770…, +231 770…
 * — so they are stored in one canonical form and matched on that. Anything
 * that is not a recognisable Liberian mobile is kept as digits.
 */
export function normalizePhone(input: string): string {
  const digits = String(input).replace(/[^\d]/g, '')
  if (!digits) return ''
  if (digits.startsWith('231')) return `+${digits}`
  if (digits.startsWith('0')) return `+231${digits.slice(1)}`
  if (digits.length === 8 || digits.length === 9) return `+231${digits}`
  return `+${digits}`
}

export const normalizeEmail = (input: string) => String(input).trim().toLowerCase()

const looksLikeEmail = (s: string) => s.includes('@')

/** Weak passwords are the most common way an account is lost. */
export function passwordProblem(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) return 'Password must be at least 8 characters'
  if (password.length > 200) return 'Password is too long'
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must contain both letters and a number'
  }
  return null
}

/* --------------------------------------------------------------------------
   Cookie
   -------------------------------------------------------------------------- */

function secret() {
  const s = process.env.SESSION_SECRET
  if (!s) throw new Error('SESSION_SECRET is not set')
  return s
}

const b64url = (buf: Buffer | string) =>
  Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const unb64url = (s: string) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')

function signToken(payload: object) {
  const body = b64url(JSON.stringify(payload))
  const mac = b64url(crypto.createHmac('sha256', secret()).update(body).digest())
  return `${body}.${mac}`
}

function verifyToken(token: string): { uid: string; exp: number } | null {
  const [body, mac] = token.split('.')
  if (!body || !mac) return null

  const expected = crypto.createHmac('sha256', secret()).update(body).digest()
  const given = unb64url(mac)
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
  const token = signToken({ uid, exp: Date.now() + MAX_AGE_DAYS * 864e5 })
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

export async function attachUser(req: Request, _res: Response, next: NextFunction) {
  const token = parseCookies(req.headers.cookie)[COOKIE]
  if (!token) return next()

  const session = verifyToken(token)
  if (!session) return next()

  const row = await one<{ id: string; name: string; email: string | null; photo_url: string | null }>(
    'select id, name, email, photo_url from users where id = ?',
    [session.uid]
  )
  if (row) req.user = { id: row.id, name: row.name, email: row.email, photoURL: row.photo_url }
  next()
}

export function requireUser(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: 'Sign in to continue' })
  next()
}

/* --------------------------------------------------------------------------
   Sign up
   -------------------------------------------------------------------------- */

type UserRow = {
  id: string
  name: string
  email: string | null
  photo_url: string | null
  password_hash: string | null
  failed_attempts: number
  locked_until: number | null
}

export async function signUp(req: Request, res: Response) {
  const body = req.body || {}
  const name = String(body.name || '').trim()
  const password = String(body.password || '')
  const phone = body.phone ? normalizePhone(body.phone) : ''
  const email = body.email ? normalizeEmail(body.email) : ''

  if (name.length < 2) return res.status(400).json({ error: 'Enter your name' })
  if (!phone && !email) return res.status(400).json({ error: 'Enter a phone number or an email address' })
  if (phone && phone.replace(/\D/g, '').length < 8) {
    return res.status(400).json({ error: 'That phone number does not look right' })
  }
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return res.status(400).json({ error: 'That email address does not look right' })
  }

  const weak = passwordProblem(password)
  if (weak) return res.status(400).json({ error: weak })

  // Checked before insert so the message is useful; the unique indexes below
  // are what actually guarantee it under a race.
  if (phone && (await one('select 1 from users where phone_norm = ?', [phone]))) {
    return res.status(409).json({ error: 'An account already uses that phone number' })
  }
  if (email && (await one('select 1 from users where email = ?', [email]))) {
    return res.status(409).json({ error: 'An account already uses that email address' })
  }

  const id = crypto.randomUUID()
  try {
    await run(
      `insert into users (id, name, email, phone, phone_norm, password_hash, area, role, created_at)
       values (?, ?, ?, ?, ?, ?, '', 'customer', ?)`,
      [id, name, email || null, body.phone ? String(body.phone).trim() : '', phone || null, await hashPassword(password), Date.now()]
    )
  } catch (err) {
    // Two people registering the same number at once land here.
    if (String((err as Error).message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'An account already uses those details' })
    }
    throw err
  }

  setSession(res, id)
  res.status(201).json({ user: { uid: id, name, email: email || null, photoURL: null } })
}

/* --------------------------------------------------------------------------
   Sign in
   -------------------------------------------------------------------------- */

export async function signIn(req: Request, res: Response) {
  const identifier = String(req.body?.identifier || '').trim()
  const password = String(req.body?.password || '')
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Enter your phone or email and your password' })
  }

  const row = looksLikeEmail(identifier)
    ? await one<UserRow>('select * from users where email = ?', [normalizeEmail(identifier)])
    : await one<UserRow>('select * from users where phone_norm = ?', [normalizePhone(identifier)])

  // The same message and roughly the same work either way, so this cannot be
  // used to discover which phone numbers have accounts.
  const wrong = () => res.status(401).json({ error: 'Wrong phone/email or password' })

  if (!row || !row.password_hash) {
    await hashPassword(password)
    return wrong()
  }

  if (row.locked_until && Number(row.locked_until) > Date.now()) {
    const mins = Math.ceil((Number(row.locked_until) - Date.now()) / 60000)
    return res.status(429).json({ error: `Too many attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.` })
  }

  if (!(await verifyPassword(password, row.password_hash))) {
    const attempts = Number(row.failed_attempts || 0) + 1
    const lockUntil = attempts >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_MS : null
    await run('update users set failed_attempts = ?, locked_until = ? where id = ?', [
      lockUntil ? 0 : attempts,
      lockUntil,
      row.id,
    ])
    return wrong()
  }

  await run('update users set failed_attempts = 0, locked_until = null where id = ?', [row.id])
  setSession(res, row.id)
  res.json({ user: { uid: row.id, name: row.name, email: row.email, photoURL: row.photo_url } })
}

/* --------------------------------------------------------------------------
   Password change
   -------------------------------------------------------------------------- */

export async function changePassword(req: Request, res: Response) {
  const current = String(req.body?.currentPassword || '')
  const next = String(req.body?.newPassword || '')

  const weak = passwordProblem(next)
  if (weak) return res.status(400).json({ error: weak })

  const row = await one<UserRow>('select * from users where id = ?', [req.user!.id])
  if (!row?.password_hash || !(await verifyPassword(current, row.password_hash))) {
    return res.status(401).json({ error: 'Your current password is not right' })
  }

  await run('update users set password_hash = ? where id = ?', [await hashPassword(next), req.user!.id])
  // The cookie stays valid: this device just proved it knows the password.
  res.json({ ok: true })
}
