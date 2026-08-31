/**
 * Demo backend — everything Firebase does, backed by localStorage.
 *
 * The app ships runnable: without Firebase credentials it falls back here, so
 * the whole flow (sign in, post a job, chat, share photos) can be walked
 * through offline. Same interface as backend/firebase.js.
 */

import { CATEGORIES, PROVIDERS, REVIEWS, THREADS } from '../data/seed.js'
import { compressImage } from '../lib/image.js'

const KEY = 'fixitlib.demo.v1'

/* --------------------------------------------------------------------------
   Persistence
   -------------------------------------------------------------------------- */

function blank() {
  const now = Date.now()
  return {
    user: null,
    profile: null,
    jobs: [],
    threads: THREADS.map((t) => ({
      id: t.id,
      providerId: t.providerId,
      jobId: null,
      jobTitle: t.jobTitle,
      updatedAt: now - t.messages[t.messages.length - 1].minsAgo * 60000,
      unread: 0,
      messages: t.messages.map((m) => ({
        id: m.id,
        from: m.from === 'me' ? 'me' : t.providerId,
        text: m.text,
        photoURL: null,
        createdAt: now - m.minsAgo * 60000,
      })),
    })),
    favorites: [],
    quotes: {},
  }
}

let db = load()

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...blank(), ...JSON.parse(raw) }
  } catch {}
  return blank()
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch (err) {
    // Quota is finite; photos are the usual culprit. Drop the oldest first.
    console.warn('[demo] storage full, trimming photos', err)
    for (const t of db.threads) for (const m of t.messages) if (m.photoURL) m.photoURL = null
    try {
      localStorage.setItem(KEY, JSON.stringify(db))
    } catch {}
  }
}

/* --------------------------------------------------------------------------
   Tiny pub/sub so subscriptions behave like Firestore snapshots
   -------------------------------------------------------------------------- */

const listeners = new Map()

function emit(topic) {
  for (const fn of listeners.get(topic) || []) {
    try {
      fn()
    } catch (err) {
      console.error(err)
    }
  }
}

function on(topic, fn) {
  if (!listeners.has(topic)) listeners.set(topic, new Set())
  listeners.get(topic).add(fn)
  return () => listeners.get(topic)?.delete(fn)
}

/** Runs `read` now and again whenever `topic` changes. */
function subscribe(topic, read, cb) {
  const push = () => cb(read())
  queueMicrotask(push)
  return on(topic, push)
}

const uid = (p = 'id') => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

/* --------------------------------------------------------------------------
   Auth
   -------------------------------------------------------------------------- */

const DEMO_USER = {
  uid: 'demo-user',
  name: 'Demo User',
  email: 'demo@fixitlib.lr',
  photoURL: null,
}

export const auth = {
  current: () => db.user,

  onChange(cb) {
    queueMicrotask(() => cb(db.user))
    return on('auth', () => cb(db.user))
  },

  async signInWithGoogle() {
    // No Google in demo mode — sign in the local demo account instead.
    db.user = { ...DEMO_USER }
    db.profile ||= {
      uid: DEMO_USER.uid,
      name: DEMO_USER.name,
      phone: '',
      area: 'Sinkor',
      role: 'customer',
      createdAt: Date.now(),
    }
    save()
    emit('auth')
    return db.user
  },

  async signInAsGuest() {
    return this.signInWithGoogle()
  },

  async signOut() {
    db.user = null
    save()
    emit('auth')
  },
}

/* --------------------------------------------------------------------------
   Catalogue
   -------------------------------------------------------------------------- */

export const catalogue = {
  categories: async () => CATEGORIES,

  async providers(filters = {}) {
    let list = PROVIDERS.slice()
    const { category, query, area, availableNow, verifiedOnly, maxRateLRD, sort } = filters

    if (category) list = list.filter((p) => p.categories.includes(category))
    if (area) list = list.filter((p) => p.area === area)
    if (availableNow) list = list.filter((p) => p.availableNow)
    if (verifiedOnly) list = list.filter((p) => p.verification.id && p.verification.skills)
    if (maxRateLRD) list = list.filter((p) => p.hourlyRateLRD <= maxRateLRD)

    if (query) {
      const q = query.toLowerCase()
      const catNames = new Map(CATEGORIES.map((c) => [c.id, c.name.toLowerCase()]))
      list = list.filter((p) =>
        [p.name, p.headline, p.area, ...p.skills, ...p.categories.map((c) => catNames.get(c) || '')]
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
    }

    const sorters = {
      rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
      priceLow: (a, b) => a.hourlyRateLRD - b.hourlyRateLRD,
      priceHigh: (a, b) => b.hourlyRateLRD - a.hourlyRateLRD,
      fastest: (a, b) => a.responseMins - b.responseMins,
      jobs: (a, b) => b.jobsDone - a.jobsDone,
    }
    return list.sort(sorters[sort] || sorters.rating)
  },

  async provider(id) {
    return PROVIDERS.find((p) => p.id === id) || null
  },

  async reviews(providerId) {
    return REVIEWS.filter((r) => r.providerId === providerId)
  },
}

/* --------------------------------------------------------------------------
   Jobs
   -------------------------------------------------------------------------- */

export const jobs = {
  async create(job) {
    const record = {
      ...job,
      id: uid('job'),
      customerId: db.user?.uid || DEMO_USER.uid,
      status: 'open',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    db.jobs.unshift(record)
    save()
    emit('jobs')
    // Quotes trickle in the way they would from real servicemen.
    scheduleDemoQuotes(record)
    return record
  },

  subscribeMine(cb) {
    return subscribe('jobs', () => db.jobs.slice(), cb)
  },

  async get(id) {
    return db.jobs.find((j) => j.id === id) || null
  },

  subscribeOne(id, cb) {
    return subscribe('jobs', () => db.jobs.find((j) => j.id === id) || null, cb)
  },

  async update(id, patch) {
    const job = db.jobs.find((j) => j.id === id)
    if (!job) return null
    Object.assign(job, patch, { updatedAt: Date.now() })
    save()
    emit('jobs')
    return job
  },

  subscribeQuotes(jobId, cb) {
    return subscribe('quotes', () => (db.quotes[jobId] || []).slice(), cb)
  },

  async acceptQuote(jobId, quoteId) {
    const quote = (db.quotes[jobId] || []).find((q) => q.id === quoteId)
    if (!quote) return null
    await this.update(jobId, {
      status: 'assigned',
      providerId: quote.providerId,
      agreedLRD: quote.amountLRD,
    })
    emit('quotes')
    return quote
  },
}

/** Two or three providers respond to a new job over the next few seconds. */
function scheduleDemoQuotes(job) {
  const pool = PROVIDERS.filter((p) => p.categories.includes(job.categoryId))
  const picks = (pool.length ? pool : PROVIDERS).slice(0, 3)
  picks.forEach((p, i) => {
    setTimeout(() => {
      const base = job.budgetLRD || p.hourlyRateLRD * 3
      const amount = Math.round((base * (0.82 + i * 0.14)) / 50) * 50
      db.quotes[job.id] ||= []
      db.quotes[job.id].push({
        id: uid('q'),
        providerId: p.id,
        providerName: p.name,
        amountLRD: amount,
        etaMins: p.responseMins + i * 20,
        message: quoteBlurb(p, job),
        createdAt: Date.now(),
      })
      save()
      emit('quotes')
    }, 2500 + i * 3500)
  })
}

function quoteBlurb(p, job) {
  const lines = [
    `I can reach ${job.area} today. ${p.skills[0]} is my main line of work.`,
    `Seen your job. I will bring my tools and common spares so we finish in one visit.`,
    `Available this afternoon. Price covers labour — materials extra if any are needed.`,
  ]
  return lines[Math.floor(Math.random() * lines.length)]
}

/* --------------------------------------------------------------------------
   Messaging
   -------------------------------------------------------------------------- */

export const chat = {
  subscribeThreads(cb) {
    return subscribe('threads', () => db.threads.slice().sort((a, b) => b.updatedAt - a.updatedAt), cb)
  },

  async ensureThread(providerId, { jobId = null, jobTitle = null } = {}) {
    let thread = db.threads.find((t) => t.providerId === providerId && t.jobId === jobId)
    if (!thread) {
      thread = {
        id: uid('th'),
        providerId,
        jobId,
        jobTitle,
        updatedAt: Date.now(),
        unread: 0,
        messages: [],
      }
      db.threads.unshift(thread)
      save()
      emit('threads')
    }
    return thread
  },

  async thread(id) {
    return db.threads.find((t) => t.id === id) || null
  },

  subscribeMessages(threadId, cb) {
    return subscribe('threads', () => db.threads.find((t) => t.id === threadId)?.messages.slice() || [], cb)
  },

  async send(threadId, { text = '', photoURL = null } = {}) {
    const thread = db.threads.find((t) => t.id === threadId)
    if (!thread) return null
    const msg = { id: uid('m'), from: 'me', text, photoURL, createdAt: Date.now() }
    thread.messages.push(msg)
    thread.updatedAt = msg.createdAt
    save()
    emit('threads')
    scheduleDemoReply(thread)
    return msg
  },

  async markRead(threadId) {
    const t = db.threads.find((x) => x.id === threadId)
    if (t && t.unread) {
      t.unread = 0
      save()
      emit('threads')
    }
  },
}

/** The provider answers, so the chat screen has a second voice in demo mode. */
function scheduleDemoReply(thread) {
  if (thread._pending) return
  thread._pending = true
  const replies = [
    'Received. Let me check my schedule and come back to you shortly.',
    'Understood. Can you send a photo of it so I know what parts to bring?',
    'That is fine. I can be there within the hour.',
    'Thank you. I will call you when I am close to the junction.',
  ]
  setTimeout(() => {
    thread.messages.push({
      id: uid('m'),
      from: thread.providerId,
      text: replies[Math.floor(Math.random() * replies.length)],
      photoURL: null,
      createdAt: Date.now(),
    })
    thread.updatedAt = Date.now()
    thread._pending = false
    save()
    emit('threads')
  }, 2200 + Math.random() * 2500)
}

/* --------------------------------------------------------------------------
   Photos — stored as compressed data URLs
   -------------------------------------------------------------------------- */

export const photos = {
  async upload(file) {
    const { dataUrl } = await compressImage(file, { maxDim: 900, quality: 0.66 })
    return dataUrl
  },
}

/* --------------------------------------------------------------------------
   Profile & favourites
   -------------------------------------------------------------------------- */

export const profile = {
  async get() {
    return db.profile
  },

  subscribe(cb) {
    return subscribe('profile', () => db.profile, cb)
  },

  async update(patch) {
    db.profile = { ...(db.profile || {}), ...patch }
    if (patch.name && db.user) db.user.name = patch.name
    save()
    emit('profile')
    emit('auth')
    return db.profile
  },
}

export const favorites = {
  subscribe(cb) {
    return subscribe('favorites', () => db.favorites.slice(), cb)
  },
  async toggle(providerId) {
    const i = db.favorites.indexOf(providerId)
    if (i >= 0) db.favorites.splice(i, 1)
    else db.favorites.push(providerId)
    save()
    emit('favorites')
    return i < 0
  },
  async list() {
    return db.favorites.slice()
  },
}

export const mode = 'demo'

/** Wipes demo state — exposed on the Settings screen. */
export function resetDemo() {
  db = blank()
  save()
  for (const topic of ['auth', 'jobs', 'threads', 'profile', 'favorites', 'quotes']) emit(topic)
}
