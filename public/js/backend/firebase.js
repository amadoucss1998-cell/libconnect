/**
 * Firebase backend — Google auth, Firestore realtime data, Storage photos.
 *
 * The SDK is loaded from gstatic on demand so the app shell paints before any
 * of it downloads. Pin the version: an unpinned URL is a silent 404 waiting
 * to happen. Bump SDK_VERSION deliberately.
 */

import { compressImage } from '../lib/image.js'

const SDK_VERSION = '10.14.1'
const cdn = (m) => `https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-${m}.js`

let sdk = null
let app = null
let fb = null // { auth, db, storage }

/* --------------------------------------------------------------------------
   Bootstrap
   -------------------------------------------------------------------------- */

export async function init(config) {
  const [appMod, authMod, storeMod, storageMod] = await Promise.all([
    import(cdn('app')),
    import(cdn('auth')),
    import(cdn('firestore')),
    import(cdn('storage')),
  ])
  sdk = { ...appMod, ...authMod, ...storeMod, ...storageMod }

  app = sdk.initializeApp(config)
  fb = {
    auth: sdk.getAuth(app),
    db: sdk.getFirestore(app),
    storage: sdk.getStorage(app),
  }

  // Keep working through the outages and dead spots that come with the territory.
  try {
    await sdk.enableIndexedDbPersistence(fb.db)
  } catch (err) {
    // Fails on multi-tab or unsupported browsers; the app is fine without it.
    console.info('[firebase] offline persistence unavailable:', err?.code || err)
  }

  await sdk.setPersistence(fb.auth, sdk.browserLocalPersistence).catch(() => {})
  return true
}

const col = (...path) => sdk.collection(fb.db, ...path)
const docRef = (...path) => sdk.doc(fb.db, ...path)
const withId = (snap) => ({ id: snap.id, ...snap.data() })
const millis = (v) => (v?.toMillis ? v.toMillis() : typeof v === 'number' ? v : Date.now())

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
      // In-app browsers and locked-down mobile Safari block popups — redirect instead.
      if (
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/popup-closed-by-user' ||
        err?.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        await sdk.signInWithRedirect(fb.auth, provider)
        return null
      }
      throw err
    }
  },

  async signInAsGuest() {
    const cred = await sdk.signInAnonymously(fb.auth)
    return shapeUser(cred.user)
  },

  signOut: () => sdk.signOut(fb.auth),
}

/** Creates the user's profile document the first time they sign in. */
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
   * Firestore cannot express every filter this screen offers (text search,
   * "verified", multi-field sorts) without an index per combination, so the
   * category/area narrowing happens server-side and the rest in memory.
   */
  async providers(filters = {}) {
    const { category, area, availableNow, verifiedOnly, maxRateLRD, query: text, sort } = filters
    const clauses = []
    if (category) clauses.push(sdk.where('categories', 'array-contains', category))
    if (area) clauses.push(sdk.where('area', '==', area))

    const snap = await sdk.getDocs(sdk.query(col('providers'), ...clauses, sdk.limit(200)))
    let list = snap.docs.map(withId)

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
      fastest: (a, b) => a.responseMins - b.responseMins,
      jobs: (a, b) => b.jobsDone - a.jobsDone,
    }
    return list.sort(sorters[sort] || sorters.rating)
  },

  async provider(id) {
    const snap = await sdk.getDoc(docRef('providers', id))
    return snap.exists() ? withId(snap) : null
  },

  async reviews(providerId) {
    const snap = await sdk.getDocs(
      sdk.query(col('reviews'), sdk.where('providerId', '==', providerId), sdk.limit(50))
    )
    return snap.docs.map(withId).sort((a, b) => (a.date < b.date ? 1 : -1))
  },
}

/* --------------------------------------------------------------------------
   Jobs
   -------------------------------------------------------------------------- */

function requireUid() {
  const uid = fb.auth.currentUser?.uid
  if (!uid) throw new Error('Please sign in first')
  return uid
}

export const jobs = {
  async create(job) {
    const uid = requireUid()
    const ref = await sdk.addDoc(col('jobs'), {
      ...job,
      customerId: uid,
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

  async acceptQuote(jobId, quoteId) {
    const snap = await sdk.getDoc(docRef('jobs', jobId, 'quotes', quoteId))
    if (!snap.exists()) return null
    const quote = withId(snap)
    await this.update(jobId, {
      status: 'assigned',
      providerId: quote.providerId,
      agreedLRD: quote.amountLRD,
    })
    return quote
  },
}

/* --------------------------------------------------------------------------
   Messaging — realtime via onSnapshot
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

  /** One thread per (customer, provider, job) triple; id is deterministic. */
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
        unread: 0,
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
            // A message written locally shows immediately, greyed, until the
            // server timestamp lands — the standard optimistic-send pattern.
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

  async markRead(threadId) {
    await sdk.updateDoc(docRef('threads', threadId), { unread: 0 }).catch(() => {})
  },
}

/* --------------------------------------------------------------------------
   Photos — compressed client-side, then uploaded to Storage
   -------------------------------------------------------------------------- */

export const photos = {
  async upload(file, { folder = 'jobs', onProgress } = {}) {
    const uid = requireUid()
    const { blob } = await compressImage(file, { maxDim: 1280, quality: 0.72 })
    const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
    const ref = sdk.ref(fb.storage, `${folder}/${uid}/${name}`)

    const task = sdk.uploadBytesResumable(ref, blob, { contentType: 'image/jpeg' })
    await new Promise((resolve, reject) => {
      task.on(
        'state_changed',
        (snap) => onProgress?.(snap.bytesTransferred / snap.totalBytes),
        reject,
        resolve
      )
    })
    return sdk.getDownloadURL(ref)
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
    const list = snap.data()?.favorites || []
    const has = list.includes(providerId)
    await sdk.updateDoc(ref, {
      favorites: has ? sdk.arrayRemove(providerId) : sdk.arrayUnion(providerId),
    })
    return !has
  },

  async list() {
    const p = await profile.get()
    return p?.favorites || []
  },
}

export const mode = 'firebase'
