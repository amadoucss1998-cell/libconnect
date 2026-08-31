/**
 * App state: the signed-in user, their profile, and device preferences.
 * A minimal observable store — enough for a handful of screens, nothing more.
 */

const PREFS_KEY = 'fixitlib.prefs.v1'

const defaults = {
  theme: 'system', // 'system' | 'light' | 'dark'
  currency: 'LRD', // 'LRD' | 'USD'
  liteMode: false, // skip photo loading on metered connections
  area: 'Sinkor',
  notifications: true,
}

export const state = {
  user: null,
  profile: null,
  prefs: { ...defaults, ...readPrefs() },
  unreadThreads: 0,
  online: navigator.onLine,
}

const subs = new Set()

export function subscribe(fn) {
  subs.add(fn)
  fn(state)
  return () => subs.delete(fn)
}

export function setState(patch) {
  Object.assign(state, patch)
  for (const fn of subs) {
    try {
      fn(state)
    } catch (err) {
      console.error(err)
    }
  }
}

export function setPref(key, value) {
  state.prefs[key] = value
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs))
  } catch {}
  if (key === 'theme') applyTheme(value)
  setState({})
}

function readPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')
  } catch {
    return {}
  }
}

/** 'system' removes the attribute so the OS preference takes over. */
export function applyTheme(theme = state.prefs.theme) {
  const root = document.documentElement
  if (theme === 'system') {
    delete root.dataset.theme
    localStorage.removeItem('fixitlib.theme')
  } else {
    root.dataset.theme = theme
    try {
      localStorage.setItem('fixitlib.theme', theme)
    } catch {}
  }
}

window.addEventListener('online', () => setState({ online: true }))
window.addEventListener('offline', () => setState({ online: false }))
