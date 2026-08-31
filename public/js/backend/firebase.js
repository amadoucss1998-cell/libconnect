/**
 * Firebase backend — Google auth, Firestore, Cloud Storage.
 *
 * The SDK loads from gstatic on demand so the shell paints first. Pin the
 * version: an unpinned URL is a silent 404 waiting to happen.
 *
 * A serviceman's provider document is keyed by their uid. That is what lets
 * a customer and a serviceman share a chat thread, and what makes a quote
 * traceable to a real account.
 */

import { compressImage } from '../lib/image.js'

const SDK_VERSION = '10.14.1'
const cdn = (m) => `https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-${m}.js`

let sdk = null
let fb = null // { auth, db, storage }

/* --------------------------------------------------------------------------
   Bootstrap
   -------------------------------------------------------------------------- */

export async function init(config, emulators = null) {
  const [appMod, authMod, storeMod, storageMod] = await Promise.all([
    import(cdn('app')),
    import(cdn('auth')),
    import(cdn('firestore')),
    import(cdn('storage')),
  ])
  sdk = { ...appMod, ...authMod, ...storeMod, ...storageMod }

  const app = sdk.initializeApp(config)
  fb = { auth: sdk.getAuth(app), db: sdk.getFirestore(app), storage: sdk.getStorage(app) }

  if (emulators) {
    // Local development against `npm run emulators`. Never set in production.
    sdk.connectAuthEmulator(fb.auth, `http://${emulators.host}:${emulators.auth}`, { disableWarnings: true })
    sdk.connectFirestoreEmulator(fb.db, emulators.host, emulators.firestore)
    sdk.connectStorageEmulator(fb.storage, emulators.host, emulators.storage)
    console.info('[firebase] using local emulators')
  } else {
    // Keep working through the outages and dead spots that come with the territory.
    try {
      await sdk.enableIndexedDbPersistence(fb.db)
    } catch (err) {
      console.info('[firebase] offline persistence unavailable:', err?.code || err)
    }
  }

  await sdk.setPersistence(fb.auth, sdk.browserLocalPersistence).catch(() => {})
  return true
}

const col = (...path) => sdk.collection(fb.db, ...path)
const docRef = (...path) => sdk.doc(fb.db, ...path)
const withId = (snap) => ({ id: snap.id, ...snap.data() })
const millis = (v) => (v?.toMillis ? v.toMillis() : typeof v === 'number' ? v : Date.now())

function requireUid() {
  const uid = fb.auth.currentUser?.uid
  if (!uid) throw new Error('Please sign in first')
  return uid
}

/** Average from the running total, so a provider with no reviews reads 0. */
function withRating(p) {
  const count = p.reviewCount || 0
  return { ...p, rating: count ? (p.ratingSum || 0) / count : 0, reviewCount: count }
}

/* --------------------------------------------------------------------------
   Auth
   -------------------------------------------------------------------------- */

function shapeUser(u) {
  if (!u) return null
  return { uid: u.uid, name: u.displayName || 'Neighbour', email: u.email, photoURL: u.photoURL }
}

export const auth = {
  current: () => shapeUser(fb.auth.currentUser),

  onChange(cb) {
    return sdk.onAuthStateChanged(fb.auth, async (u) => {
      if (u) await ensureUserDoc(u)
      cb(shapeUser(u))
    })
  },

  async signInWithGoogle() {
    const provider = new sdk.GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    try {
      const cred = await sdk.signInWithPopup(fb.auth, provider)
      return shapeUser(cred.user)
    } catch (err) {
      // In-app browsers and locked-down mobile Safari block popups.
      if (
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/cancelled-popup-request' ||
        err?.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        await sdk.signInWithRedirect(fb.auth, provider)
        return null
      }
      throw err
    }
  },

  signOut: () => sdk.signOut(fb.auth),

  /** Fresh ID token, for calling the app's own authenticated endpoints. */
  idToken: () => fb.auth.currentUser?.getIdToken() ?? Promise.resolve(null),
}

async function ensureUserDoc(u) {
  const ref = docRef('users', u.uid)
  const snap = await sdk.getDoc(ref)
  if (snap.exists()) return
  await sdk.setDoc(ref, {
    name: u.displayName || 'Neighbour',
    email: u.email || null,
    photoURL: u.photoURL || null,
    phone: '',
    area: '',
    role: 'customer',
    favorites: [],
    createdAt: sdk.serverTimestamp(),
  })
}

/* --------------------------------------------------------------------------
   Catalogue
   -------------------------------------------------------------------------- */

export const catalogue = {
  async categories() {
    const snap = await sdk.getDocs(sdk.query(col('categories'), sdk.orderBy('order', 'asc')))
    return snap.docs.map(withId)
  },

  /**
   * Firestore cannot express text search or "verified" without an index per
   * combination, so trade and area narrow server-side and the rest is done
   * in memory over the returned page.
   */
  async providers(filters = {}) {
    const { category, area, availableNow, verifiedOnly, maxRateLRD, query: text, sort } = filters
    const clauses = [sdk.where('listed', '==', true)]
    if (category) clauses.push(sdk.where('categories', 'array-contains', category))
    if (area) clauses.push(sdk.where('area', '==', area))

    const snap = await sdk.getDocs(sdk.query(col('providers'), ...clauses, sdk.limit(200)))
    let list = snap.docs.map(withId).map(withRating)

    if (availableNow) list = list.filter((p) => p.availableNow)
    if (verifiedOnly) list = list.filter((p) => p.verification?.id && p.verification?.skills)
    if (maxRateLRD) list = list.filter((p) => p.hourlyRateLRD <= maxRateLRD)
    if (text) {
      const q = text.toLowerCase()
      list = list.filter((p) =>
        [p.name, p.headline, p.area, ...(p.skills || [])].join(' ').toLowerCase().includes(q)
      )
    }

    const sorters = {
      rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
      priceLow: (a, b) => a.hourlyRateLRD - b.hourlyRateLRD,
      priceHigh: (a, b) => b.hourlyRateLRD - a.hourlyRateLRD,
      fastest: (a, b) => (a.responseMins || 999) - (b.responseMins || 999),
      jobs: (a, b) => (b.jobsDone || 0) - (a.jobsDone || 0),
    }
    return list.sort(sorters[sort] || sorters.rating)
  },

  async provider(id) {
    const snap = await sdk.getDoc(docRef('providers', id))
    return snap.exists() ? withRating(withId(snap)) : null
  },
}

/* --------------------------------------------------------------------------
   Becoming a serviceman
   -------------------------------------------------------------------------- */

export const providers = {
  /** The signed-in user's own provider listing, if they have one. */
  async mine() {
    const uid = fb.auth.currentUser?.uid
    if (!uid) return null
    const snap = await sdk.getDoc(docRef('providers', uid))
    return snap.exists() ? withRating(withId(snap)) : null
  },

  subscribeMine(cb) {
    const uid = fb.auth.currentUser?.uid
    if (!uid) {
      cb(null)
      return () => {}
    }
    return sdk.onSnapshot(docRef('providers', uid), (snap) =>
      cb(snap.exists() ? withRating(withId(snap)) : null)
    )
  },

  /**
   * Creates or updates the listing. Rating, jobs done and verification are
   * never written here — the rules reject them, because a serviceman must not
   * be able to award themselves a badge or a five-star average.
   */
  async save(details) {
    const uid = requireUid()
    const ref = docRef('providers', uid)
    const snap = await sdk.getDoc(ref)

    const fields = {
      name: details.name,
      headline: details.headline,
      bio: details.bio || '',
      categories: details.categories || [],
      skills: details.skills || [],
      languages: details.languages || [],
      payments: details.payments || [],
      area: details.area,
      county: details.county || 'Montserrado',
      hourlyRateLRD: Number(details.hourlyRateLRD) || 0,
      yearsExperience: Number(details.yearsExperience) || 0,
      phone: details.phone || '',
      photoURL: details.photoURL || fb.auth.currentUser?.photoURL || null,
      availableNow: details.availableNow ?? true,
      responseMins: details.responseMins ?? 30,
      portfolio: details.portfolio || [],
      listed: true,
      updatedAt: sdk.serverTimestamp(),
    }

    if (snap.exists()) {
      await sdk.updateDoc(ref, fields)
    } else {
      await sdk.setDoc(ref, {
        ...fields,
        // Everything a new serviceman starts with. Untouched afterwards by
        // anyone but the server.
        ratingSum: 0,
        reviewCount: 0,
        jobsDone: 0,
        verification: { id: false, skills: false, background: false },
        createdAt: sdk.serverTimestamp(),
      })
    }
    await sdk.setDoc(docRef('users', uid), { role: 'provider' }, { merge: true })
    return this.mine()
  },

  async setAvailability(availableNow) {
    const uid = requireUid()
    await sdk.updateDoc(docRef('providers', uid), { availableNow })
  },

  /** Take the listing down without deleting the history behind it. */
  async unlist() {
    const uid = requireUid()
    await sdk.updateDoc(docRef('providers', uid), { listed: false, availableNow: false })
  },
}

/* --------------------------------------------------------------------------
   Jobs
   -------------------------------------------------------------------------- */

export const jobs = {
  async create(job) {
    const uid = requireUid()
    const ref = await sdk.addDoc(col('jobs'), {
      ...job,
      customerId: uid,
      customerName: fb.auth.currentUser?.displayName || 'Customer',
      status: 'open',
      createdAt: sdk.serverTimestamp(),
      updatedAt: sdk.serverTimestamp(),
    })
    return { id: ref.id, ...job, customerId: uid, status: 'open', createdAt: Date.now() }
  },

  subscribeMine(cb) {
    const uid = fb.auth.currentUser?.uid
    if (!uid) {
      cb([])
      return () => {}
    }
    const q = sdk.query(
      col('jobs'),
      sdk.where('customerId', '==', uid),
      sdk.orderBy('createdAt', 'desc'),
      sdk.limit(50)
    )
    return sdk.onSnapshot(
      q,
      (snap) => cb(snap.docs.map((d) => ({ ...withId(d), createdAt: millis(d.data().createdAt) }))),
      (err) => {
        console.error('[firebase] jobs subscription', err)
        cb([])
      }
    )
  },

  /** The serviceman's feed: open jobs in the trades they registered for. */
  subscribeOpen({ categories = [], area = null } = {}, cb) {
    const trades = categories.slice(0, 10) // Firestore `in` caps at 10 values
    const clauses = [sdk.where('status', '==', 'open')]
    if (trades.length) clauses.push(sdk.where('categoryId', 'in', trades))
    if (area) clauses.push(sdk.where('area', '==', area))

    const q = sdk.query(col('jobs'), ...clauses, sdk.orderBy('createdAt', 'desc'), sdk.limit(50))
    return sdk.onSnapshot(
      q,
      (snap) => cb(snap.docs.map((d) => ({ ...withId(d), createdAt: millis(d.data().createdAt) }))),
      (err) => {
        console.error('[firebase] open jobs subscription', err)
        cb([])
      }
    )
  },

  async get(id) {
    const snap = await sdk.getDoc(docRef('jobs', id))
    return snap.exists() ? { ...withId(snap), createdAt: millis(snap.data().createdAt) } : null
  },

  subscribeOne(id, cb) {
    return sdk.onSnapshot(docRef('jobs', id), (snap) =>
      cb(snap.exists() ? { ...withId(snap), createdAt: millis(snap.data().createdAt) } : null)
    )
  },

  async update(id, patch) {
    await sdk.updateDoc(docRef('jobs', id), { ...patch, updatedAt: sdk.serverTimestamp() })
    return this.get(id)
  },

  subscribeQuotes(jobId, cb) {
    const q = sdk.query(col('jobs', jobId, 'quotes'), sdk.orderBy('createdAt', 'asc'))
    return sdk.onSnapshot(
      q,
      (snap) => cb(snap.docs.map((d) => ({ ...withId(d), createdAt: millis(d.data().createdAt) }))),
      () => cb([])
    )
  },

  /** A serviceman quotes a job. One quote each — the doc id is their uid. */
  async sendQuote(jobId, { amountLRD, etaMins, message }) {
    const uid = requireUid()
    const me = await providers.mine()
    if (!me) throw new Error('Register as a serviceman before quoting')
    await sdk.setDoc(docRef('jobs', jobId, 'quotes', uid), {
      providerId: uid,
      providerName: me.name,
      amountLRD: Number(amountLRD),
      etaMins: Number(etaMins) || 60,
      message: message || '',
      createdAt: sdk.serverTimestamp(),
    })
  },

  async myQuote(jobId) {
    const uid = fb.auth.currentUser?.uid
    if (!uid) return null
    const snap = await sdk.getDoc(docRef('jobs', jobId, 'quotes', uid))
    return snap.exists() ? withId(snap) : null
  },

  async acceptQuote(jobId, quoteId) {
    const snap = await sdk.getDoc(docRef('jobs', jobId, 'quotes', quoteId))
    if (!snap.exists()) return null
    const quote = withId(snap)
    await this.update(jobId, {
      status: 'assigned',
      providerId: quote.providerId,
      providerName: quote.providerName,
      agreedLRD: quote.amountLRD,
    })
    return quote
  },
}

/* --------------------------------------------------------------------------
   Messaging
   -------------------------------------------------------------------------- */

export const chat = {
  subscribeThreads(cb) {
    const uid = fb.auth.currentUser?.uid
    if (!uid) {
      cb([])
      return () => {}
    }
    const q = sdk.query(
      col('threads'),
      sdk.where('members', 'array-contains', uid),
      sdk.orderBy('updatedAt', 'desc'),
      sdk.limit(50)
    )
    return sdk.onSnapshot(
      q,
      (snap) => cb(snap.docs.map((d) => ({ ...withId(d), updatedAt: millis(d.data().updatedAt) }))),
      (err) => {
        console.error('[firebase] threads subscription', err)
        cb([])
      }
    )
  },

  /** One thread per (customer, provider, job); the id is deterministic. */
  async ensureThread(providerId, { jobId = null, jobTitle = null } = {}) {
    const uid = requireUid()
    const id = `${uid}__${providerId}${jobId ? '__' + jobId : ''}`
    const ref = docRef('threads', id)
    const snap = await sdk.getDoc(ref)
    if (!snap.exists()) {
      await sdk.setDoc(ref, {
        members: [uid, providerId],
        customerId: uid,
        providerId,
        jobId,
        jobTitle,
        lastMessage: '',
        createdAt: sdk.serverTimestamp(),
        updatedAt: sdk.serverTimestamp(),
      })
    }
    return { id, providerId, jobId, jobTitle }
  },

  async thread(id) {
    const snap = await sdk.getDoc(docRef('threads', id))
    return snap.exists() ? { ...withId(snap), updatedAt: millis(snap.data().updatedAt) } : null
  },

  subscribeMessages(threadId, cb) {
    const q = sdk.query(col('threads', threadId, 'messages'), sdk.orderBy('createdAt', 'asc'), sdk.limit(300))
    return sdk.onSnapshot(
      q,
      (snap) =>
        cb(
          snap.docs.map((d) => ({
            ...withId(d),
            createdAt: millis(d.data().createdAt),
            // Shows immediately, greyed, until the server timestamp lands.
            pending: d.metadata.hasPendingWrites,
          }))
        ),
      (err) => {
        console.error('[firebase] messages subscription', err)
        cb([])
      }
    )
  },

  async send(threadId, { text = '', photoURL = null } = {}) {
    const uid = requireUid()
    await sdk.addDoc(col('threads', threadId, 'messages'), {
      from: uid,
      text,
      photoURL,
      createdAt: sdk.serverTimestamp(),
    })
    await sdk.updateDoc(docRef('threads', threadId), {
      lastMessage: photoURL && !text ? '📷 Photo' : text,
      updatedAt: sdk.serverTimestamp(),
    })
  },

  async markRead() {
    /* Read receipts are not tracked yet; the call site stays stable. */
  },
}

/* --------------------------------------------------------------------------
   Photos
   -------------------------------------------------------------------------- */

export const photos = {
  async upload(file, { folder = 'jobs', onProgress } = {}) {
    const uid = requireUid()
    const { blob } = await compressImage(file, { maxDim: 1280, quality: 0.72 })
    const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
    const ref = sdk.ref(fb.storage, `${folder}/${uid}/${name}`)

    const task = sdk.uploadBytesResumable(ref, blob, { contentType: 'image/jpeg' })
    await new Promise((resolve, reject) => {
      task.on('state_changed', (s) => onProgress?.(s.bytesTransferred / s.totalBytes), reject, resolve)
    })
    return sdk.getDownloadURL(ref)
  },
}

/* --------------------------------------------------------------------------
   Reviews
   -------------------------------------------------------------------------- */

export const reviews = {
  async forProvider(providerId) {
    const snap = await sdk.getDocs(
      sdk.query(
        col('reviews'),
        sdk.where('providerId', '==', providerId),
        sdk.orderBy('createdAt', 'desc'),
        sdk.limit(50)
      )
    )
    return snap.docs.map((d) => ({ ...withId(d), createdAt: millis(d.data().createdAt) }))
  },

  /**
   * Written when a customer closes a job. The provider's running total moves
   * with it so browse can sort without reading every review.
   *
   * The increment is done from the client because this project has no Cloud
   * Functions; move it to one before the app has adversarial users.
   */
  async create(job, { rating, text }) {
    const uid = requireUid()
    await sdk.setDoc(docRef('reviews', `${job.id}__${uid}`), {
      jobId: job.id,
      providerId: job.providerId,
      authorId: uid,
      author: fb.auth.currentUser?.displayName || 'Customer',
      rating: Number(rating),
      text: text || '',
      categoryId: job.categoryId,
      createdAt: sdk.serverTimestamp(),
    })
    await sdk.updateDoc(docRef('providers', job.providerId), {
      ratingSum: sdk.increment(Number(rating)),
      reviewCount: sdk.increment(1),
      jobsDone: sdk.increment(1),
    })
  },
}

/* --------------------------------------------------------------------------
   Profile & favourites
   -------------------------------------------------------------------------- */

export const profile = {
  async get() {
    const uid = fb.auth.currentUser?.uid
    if (!uid) return null
    const snap = await sdk.getDoc(docRef('users', uid))
    return snap.exists() ? withId(snap) : null
  },

  subscribe(cb) {
    const uid = fb.auth.currentUser?.uid
    if (!uid) {
      cb(null)
      return () => {}
    }
    return sdk.onSnapshot(docRef('users', uid), (snap) => cb(snap.exists() ? withId(snap) : null))
  },

  async update(patch) {
    const uid = requireUid()
    await sdk.setDoc(docRef('users', uid), patch, { merge: true })
    return this.get()
  },
}

export const favorites = {
  subscribe(cb) {
    const uid = fb.auth.currentUser?.uid
    if (!uid) {
      cb([])
      return () => {}
    }
    return sdk.onSnapshot(docRef('users', uid), (snap) => cb(snap.data()?.favorites || []))
  },

  async toggle(providerId) {
    const uid = requireUid()
    const ref = docRef('users', uid)
    const snap = await sdk.getDoc(ref)
    const has = (snap.data()?.favorites || []).includes(providerId)
    await sdk.updateDoc(ref, {
      favorites: has ? sdk.arrayRemove(providerId) : sdk.arrayUnion(providerId),
    })
    return !has
  },

  async list() {
    return (await profile.get())?.favorites || []
  },
}
