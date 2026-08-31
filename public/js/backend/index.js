/**
 * Backend bootstrap — Firebase, or nothing.
 *
 * There is no local fallback: an app that quietly runs on device storage
 * looks fine in testing and loses every customer's job the moment they open
 * it on another phone. If Firebase is not configured, boot fails loudly and
 * main.js shows the setup screen.
 */

export const api = {
  ready: false,
  auth: null,
  catalogue: null,
  providers: null,
  jobs: null,
  chat: null,
  photos: null,
  profile: null,
  favorites: null,
  reviews: null,
}

export class NotConfiguredError extends Error {
  constructor(missing) {
    super('Firebase is not configured')
    this.name = 'NotConfiguredError'
    this.missing = missing
  }
}

const REQUIRED = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'appId']

export async function initBackend() {
  let config = {}
  try {
    const res = await fetch('/api/config', { headers: { accept: 'application/json' } })
    if (res.ok) config = await res.json()
  } catch (err) {
    throw new NotConfiguredError(['could not reach /api/config'])
  }

  if (config.fxRate) {
    const { FX } = await import('../ui.js')
    FX.rate = config.fxRate
  }

  const fb = config.firebase || {}
  const missing = REQUIRED.filter((k) => !fb[k])
  if (missing.length) throw new NotConfiguredError(missing)

  const impl = await import('./firebase.js')
  await impl.init(fb, config.emulators)

  Object.assign(api, {
    ready: true,
    auth: impl.auth,
    catalogue: impl.catalogue,
    providers: impl.providers,
    jobs: impl.jobs,
    chat: impl.chat,
    photos: impl.photos,
    profile: impl.profile,
    favorites: impl.favorites,
    reviews: impl.reviews,
  })
  return api
}
