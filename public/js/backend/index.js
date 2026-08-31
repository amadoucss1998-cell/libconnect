/**
 * Backend bootstrap.
 *
 * One backend: this app's own API, over Turso. The client holds no database
 * credentials — it has a session cookie and nothing else.
 */

import * as impl from './api.js'

export const api = {
  ready: false,
  googleSignIn: false,
  devLogin: false,
  auth: impl.auth,
  catalogue: impl.catalogue,
  providers: impl.providers,
  jobs: impl.jobs,
  chat: impl.chat,
  photos: impl.photos,
  profile: impl.profile,
  favorites: impl.favorites,
  reviews: impl.reviews,
}

export class NotConfiguredError extends Error {
  constructor(message, missing = []) {
    super(message)
    this.name = 'NotConfiguredError'
    this.missing = missing
  }
}

export async function initBackend() {
  let config
  try {
    const res = await fetch('/api/config', { headers: { accept: 'application/json' } })
    if (!res.ok) throw new Error(`/api/config returned ${res.status}`)
    config = await res.json()
  } catch (err) {
    throw new NotConfiguredError('Could not reach the FixitLIB server. Is it running?')
  }

  if (config.fxRate) {
    const { FX } = await import('../ui.js')
    FX.rate = config.fxRate
  }

  if (!config.googleSignIn && !config.devLogin) {
    throw new NotConfiguredError('No sign-in method is configured on the server', [
      'GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_SECRET',
    ])
  }

  api.googleSignIn = config.googleSignIn
  api.devLogin = config.devLogin
  api.ready = true

  // Restores the session from the cookie before the first screen renders.
  await impl.auth.refresh()
  return api
}
