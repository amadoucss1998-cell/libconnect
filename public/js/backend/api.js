/**
 * REST client for the FixitLIB API.
 *
 * Every call goes to this app's own origin. The session lives in an HttpOnly
 * cookie, so there is no token to store and nothing sensitive in the browser.
 *
 * "Realtime" is a cursor poll rather than a socket: Turso has no push channel,
 * and on an intermittent connection polling is the more forgiving design — a
 * dropped request just retries, and the cursor means nothing is missed or
 * repeated. Polls pause when the tab is hidden so a phone in a pocket is not
 * spending anyone's data bundle.
 */

import { compressImage } from '../lib/image.js'

/* --------------------------------------------------------------------------
   HTTP
   -------------------------------------------------------------------------- */

async function request(path, { method = 'GET', body, raw, headers = {} } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: raw ? headers : { 'content-type': 'application/json', ...headers },
    body: raw ? body : body === undefined ? undefined : JSON.stringify(body),
  })

  if (res.status === 204) return null
  const text = await res.text()
  const data = text ? JSON.parse(text) : null

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`)
    err.status = res.status
    throw err
  }
  return data
}

const get = (p) => request(p)
const post = (p, body) => request(p, { method: 'POST', body })
const patch = (p, body) => request(p, { method: 'PATCH', body })
const put = (p, body) => request(p, { method: 'PUT', body })

const qs = (params) => {
  const s = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== '' && v !== false) s.set(k, v === true ? '1' : String(v))
  }
  const out = s.toString()
  return out ? `?${out}` : ''
}

/* --------------------------------------------------------------------------
   Polling
   -------------------------------------------------------------------------- */

/**
 * Calls `read` now, then on an interval, handing results to `cb`. Returns an
 * unsubscribe. Views use this exactly like a live subscription.
 */
function poll(read, cb, intervalMs) {
  let stopped = false
  let timer = null
  let first = true

  const tick = async () => {
    if (stopped) return
    // The first read always runs: a view that has just mounted needs its data
    // even if the tab is currently considered hidden. Only repeat polls back
    // off, so a phone in a pocket is not spending a data bundle.
    if (document.hidden && !first) return schedule()
    first = false
    try {
      const value = await read()
      if (!stopped && value !== undefined) cb(value)
    } catch (err) {
      // A failed poll is usually the network, not a bug. Keep going quietly.
      if (err.status === 401 || err.status === 403) return
      console.debug('[poll]', err.message)
    }
    schedule()
  }

  const schedule = () => {
    if (stopped) return
    timer = setTimeout(tick, intervalMs)
  }

  // Catch up as soon as the screen comes back rather than waiting a full tick.
  const onVisible = () => {
    if (!document.hidden && !stopped) {
      clearTimeout(timer)
      tick()
    }
  }
  document.addEventListener('visibilitychange', onVisible)

  tick()
  return () => {
    stopped = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

const FAST = 3000 // an open conversation
const SLOW = 10000 // lists and job state

/* --------------------------------------------------------------------------
   Auth
   -------------------------------------------------------------------------- */

let currentUser = null
const authListeners = new Set()

function announce() {
  for (const fn of authListeners) fn(currentUser)
}

export const auth = {
  current: () => currentUser,

  onChange(cb) {
    authListeners.add(cb)
    queueMicrotask(() => cb(currentUser))
    return () => authListeners.delete(cb)
  },

  /** Reads the session cookie's user, if any. Called once at boot. */
  async refresh() {
    try {
      const me = await get('/me')
      currentUser = me ? { uid: me.uid, name: me.name, email: me.email, photoURL: me.photoURL } : null
    } catch {
      currentUser = null
    }
    announce()
    return currentUser
  },

  async signUp({ name, phone, email, password }) {
    const { user } = await post('/auth/signup', { name, phone, email, password })
    currentUser = user
    announce()
    return currentUser
  },

  /** `identifier` is a phone number or an email address. */
  async signIn({ identifier, password }) {
    const { user } = await post('/auth/signin', { identifier, password })
    currentUser = user
    announce()
    return currentUser
  },

  changePassword: (currentPassword, newPassword) =>
    post('/auth/password', { currentPassword, newPassword }),

  async signOut() {
    await post('/auth/signout')
    currentUser = null
    announce()
  },
}

/* --------------------------------------------------------------------------
   Catalogue
   -------------------------------------------------------------------------- */

export const catalogue = {
  categories: () => get('/categories'),

  providers: (f = {}) =>
    get(
      '/providers' +
        qs({
          category: f.category,
          area: f.area,
          availableNow: f.availableNow,
          verified: f.verifiedOnly,
          maxRate: f.maxRateLRD,
          q: f.query,
          sort: f.sort,
        })
    ),

  provider: (id) => get(`/providers/${id}`).catch((e) => (e.status === 404 ? null : Promise.reject(e))),
}

export const providers = {
  mine: () => get('/me/provider'),
  save: (details) => put('/me/provider', details),
  setAvailability: (availableNow) => post('/me/provider/availability', { availableNow }),
  subscribeMine(cb) {
    return poll(() => get('/me/provider'), cb, SLOW)
  },
}

export const reviews = {
  forProvider: (id) => get(`/providers/${id}/reviews`),
}

/* --------------------------------------------------------------------------
   Jobs
   -------------------------------------------------------------------------- */

export const jobs = {
  create: (job) => post('/jobs', job),

  subscribeMine(cb) {
    return poll(() => get('/jobs'), cb, SLOW)
  },

  /** The serviceman's feed. Trades come from their listing, server-side. */
  subscribeOpen({ area = null } = {}, cb) {
    return poll(() => get('/jobs/open' + qs({ area })), cb, SLOW)
  },

  get: (id) => get(`/jobs/${id}`),

  subscribeOne(id, cb) {
    return poll(() => get(`/jobs/${id}`), cb, SLOW)
  },

  update: (id, patchBody) => patch(`/jobs/${id}`, patchBody),

  subscribeQuotes(jobId, cb) {
    return poll(() => get(`/jobs/${jobId}/quotes`), cb, SLOW)
  },

  sendQuote: (jobId, quote) => post(`/jobs/${jobId}/quotes`, quote),

  myQuote: (jobId) =>
    get(`/jobs/${jobId}/quotes`).then((qs2) => qs2.find((q) => q.providerId === currentUser?.uid) || null),

  acceptQuote: (jobId, providerId) => post(`/jobs/${jobId}/accept/${providerId}`),

  complete: (jobId, review) => post(`/jobs/${jobId}/complete`, review),
}

/* --------------------------------------------------------------------------
   Messaging
   -------------------------------------------------------------------------- */

export const chat = {
  subscribeThreads(cb) {
    return poll(() => get('/threads'), cb, SLOW)
  },

  thread: (id) => get(`/threads/${id}`).catch((e) => (e.status === 404 ? null : Promise.reject(e))),

  ensureThread: (providerId, { jobId = null, jobTitle = null } = {}) =>
    post('/threads', { providerId, jobId, jobTitle }),

  /**
   * Accumulates messages locally and asks only for what is newer, so a poll
   * on a slow connection transfers almost nothing once the thread is loaded.
   */
  subscribeMessages(threadId, cb) {
    const seen = new Map()
    let cursor = 0
    return poll(
      async () => {
        const fresh = await get(`/threads/${threadId}/messages` + qs({ since: cursor }))
        if (!fresh.length && seen.size) return undefined // nothing changed
        for (const m of fresh) {
          seen.set(m.id, m)
          cursor = Math.max(cursor, m.createdAt)
        }
        return [...seen.values()].sort((a, b) => a.createdAt - b.createdAt)
      },
      cb,
      FAST
    )
  },

  send: (threadId, { text = '', photoURL = null } = {}) =>
    post(`/threads/${threadId}/messages`, { text, photoURL }),

  markRead: async () => {},
}

/* --------------------------------------------------------------------------
   Photos
   -------------------------------------------------------------------------- */

export const photos = {
  /** Compressed in the browser, then posted as raw bytes. */
  async upload(file) {
    const { blob, width, height } = await compressImage(file, { maxDim: 1280, quality: 0.72 })
    const { url } = await request(`/photos${qs({ w: width, h: height })}`, {
      method: 'POST',
      raw: true,
      body: blob,
      headers: { 'content-type': 'image/jpeg' },
    })
    return url
  },
}

/* --------------------------------------------------------------------------
   Profile & favourites
   -------------------------------------------------------------------------- */

export const profile = {
  get: () => get('/me'),
  update: (patchBody) => patch('/me', patchBody),
  subscribe(cb) {
    return poll(() => get('/me'), cb, SLOW)
  },
}

export const favorites = {
  list: () => get('/me/favorites'),
  toggle: (providerId) => post(`/me/favorites/${providerId}`).then((r) => r.saved),
  subscribe(cb) {
    return poll(() => get('/me/favorites'), cb, SLOW)
  },
}
