/**
 * Hash router.
 *
 * Hash routing keeps the app deployable as plain static files and makes the
 * back button behave the way it does in a native app — which matters more
 * here than pretty URLs.
 */

const routes = []
let current = null
let outlet = null

/**
 * @param {string} pattern e.g. '/provider/:id'
 * @param {(params: object) => Promise<{node: Node, destroy?: Function, onShow?: Function}>} loader
 */
export function route(pattern, loader) {
  const keys = []
  const rx = new RegExp(
    '^' +
      pattern
        .replace(/\/:([^/]+)/g, (_, k) => {
          keys.push(k)
          return '/([^/]+)'
        })
        .replace(/\//g, '\\/') +
      '$'
  )
  routes.push({ rx, keys, loader, pattern })
}

export function mount(el) {
  outlet = el
  window.addEventListener('hashchange', resolve)
  return resolve()
}

export function navigate(path, { replace = false } = {}) {
  const target = '#' + path
  if (location.hash === target) return
  if (replace) history.replaceState(null, '', target)
  else location.hash = path
  if (replace) resolve()
}

export function back(fallback = '/') {
  if (history.length > 1) history.back()
  else navigate(fallback, { replace: true })
}

export function currentPath() {
  return location.hash.slice(1) || '/'
}

let token = 0

export async function resolve() {
  const path = currentPath()
  const [pathname, search = ''] = path.split('?')
  const query = Object.fromEntries(new URLSearchParams(search))

  for (const r of routes) {
    const m = r.rx.exec(pathname)
    if (!m) continue

    const params = { query }
    r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])))

    const mine = ++token
    let view
    try {
      view = await r.loader(params)
    } catch (err) {
      console.error('[router] view failed', err)
      view = { node: errorView(err) }
    }
    // A newer navigation started while this view was loading — drop this one.
    if (mine !== token) {
      view.destroy?.()
      return
    }

    current?.destroy?.()
    current = view
    outlet.replaceChildren(view.node)
    window.scrollTo({ top: 0 })
    view.onShow?.()
    document.dispatchEvent(new CustomEvent('route:changed', { detail: { pathname, params } }))
    return
  }

  navigate('/', { replace: true })
}

function errorView(err) {
  const div = document.createElement('div')
  div.className = 'screen'
  div.innerHTML = `<div class="empty"><h3 class="h3">Something went wrong</h3>
    <p class="muted small">${String(err?.message || err)}</p></div>`
  return div
}
