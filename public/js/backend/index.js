/**
 * Picks a backend at boot.
 *
 * Firebase when the server hands us a web config; otherwise the local demo
 * adapter, so a fresh clone is runnable before anyone has created a project.
 * Views only ever talk to `api` and never know which one they got.
 */

export const api = {
  mode: 'loading',
  /** Set when Firebase was configured but failed to start. */
  fallbackReason: null,
  auth: null,
  catalogue: null,
  jobs: null,
  chat: null,
  photos: null,
  profile: null,
  favorites: null,
  resetDemo: null,
}

function adopt(impl, mode, fallbackReason = null) {
  Object.assign(api, {
    mode,
    fallbackReason,
    auth: impl.auth,
    catalogue: impl.catalogue,
    jobs: impl.jobs,
    chat: impl.chat,
    photos: impl.photos,
    profile: impl.profile,
    favorites: impl.favorites,
    resetDemo: impl.resetDemo || null,
  })
  return api
}

export async function initBackend() {
  let config = {}
  try {
    const res = await fetch('/api/config', { headers: { accept: 'application/json' } })
    if (res.ok) config = await res.json()
  } catch (err) {
    console.info('[backend] config unavailable, using demo mode', err)
  }

  if (config.fxRate) {
    const { FX } = await import('../ui.js')
    FX.rate = config.fxRate
  }

  if (config.firebase?.apiKey && config.firebase?.projectId) {
    try {
      const impl = await import('./firebase.js')
      await impl.init(config.firebase)
      return adopt(impl, 'firebase')
    } catch (err) {
      console.error('[backend] Firebase failed to start, falling back to demo', err)
      const impl = await import('./demo.js')
      return adopt(impl, 'demo', err?.message || 'Firebase unavailable')
    }
  }

  const impl = await import('./demo.js')
  return adopt(impl, 'demo', config.firebase ? 'Firebase config incomplete' : null)
}
