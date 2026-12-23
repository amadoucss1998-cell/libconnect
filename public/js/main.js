/**
 * FixitLIB — boot.
 *
 * Chooses a backend, gates on auth, mounts the router and keeps the tab bar
 * in sync with the current route.
 */

import { h, ic, haptic, toast } from './ui.js'
import { icon } from './icons.js'
import { state, setState, subscribe, applyTheme } from './state.js'
import { initBackend, api, NotConfiguredError } from './backend/index.js'
import { route, mount, navigate, currentPath } from './router.js'
import { brandMark } from './components.js'
import { clearInbox } from './inbox.js'

const TABS = [
  { path: '/', label: 'Home', icon: 'home' },
  { path: '/jobs', label: 'Jobs', icon: 'clipboard' },
  { path: '/post', label: 'Post', icon: 'plus', primary: true },
  { path: '/messages', label: 'Chats', icon: 'chat' },
  { path: '/profile', label: 'Profile', icon: 'user' },
]

const appEl = document.getElementById('app')
let outlet = null
let tabbar = null
let unsubUnread = null
let unsubArea = null

/* ==========================================================================
   Routes
   ========================================================================== */

function registerRoutes() {
  const view = (name) => async (params) => (await import(`./views/${name}.js`)).default(params)

  route('/', view('home'))
  route('/browse', view('browse'))
  route('/provider/:id', view('provider'))
  route('/post', view('post'))
  route('/work', view('work'))
  route('/register', view('register'))
  route('/jobs', view('jobs'))
  route('/job/:id', view('job'))
  route('/messages', view('messages'))
  route('/chat/:id', view('chat'))
  route('/profile', view('profile'))
}

/* ==========================================================================
   Chrome
   ========================================================================== */

function buildTabbar() {
  const bar = h('nav', { class: 'tabbar', 'aria-label': 'Main' })

  // Brand and alerts sit in each screen's app bar on a phone. The web layout
  // turns this bar into the site header, so they live here instead.
  const area = h('span', { class: 'appbar__sub' })
  unsubArea?.()
  unsubArea = subscribe((s) => (area.textContent = `${s.prefs.area}, Liberia`))
  bar.append(
    h(
      'button',
      { class: 'web-only nav__brand', 'aria-label': 'FixitLIB home', onclick: () => navigate('/') },
      brandMark(),
      h('span', { class: 'stack' }, h('span', { class: 'nav__name' }, 'FixitLIB'), area)
    )
  )

  for (const tab of TABS) {
    const btn = h(
      'button',
      {
        class: `tab ${tab.primary ? 'tab--primary' : ''}`,
        'aria-label': tab.label,
        dataset: { path: tab.path },
        onclick: () => {
          haptic()
          navigate(tab.path)
        },
      },
      tab.primary
        ? h('span', { class: 'tab__ring' }, ic(tab.icon))
        : h('span', { style: { display: 'contents' }, html: icon(tab.icon) }),
      h('span', {}, tab.label)
    )
    bar.append(btn)
  }

  bar.append(
    h(
      'button',
      { class: 'web-only icon-btn nav__alerts', 'aria-label': 'Notifications', onclick: () => navigate('/jobs') },
      ic('bell')
    )
  )
  return bar
}

function syncTabs() {
  const path = currentPath().split('?')[0]
  for (const btn of tabbar.querySelectorAll('.tab')) {
    const tabPath = btn.dataset.path
    const active = tabPath === '/' ? path === '/' : path.startsWith(tabPath) || (tabPath === '/messages' && path.startsWith('/chat/'))
    if (active) btn.setAttribute('aria-current', 'page')
    else btn.removeAttribute('aria-current')
  }
}

/** Unread count on the Chats tab. */
function watchUnread() {
  unsubUnread?.()
  unsubUnread = api.chat.subscribeThreads((threads) => {
    const total = threads.reduce((n, t) => n + (t.unread || 0), 0)
    setState({ unreadThreads: total })
    const chatsTab = tabbar?.querySelector('[data-path="/messages"]')
    if (!chatsTab) return
    chatsTab.querySelector('.tab__badge')?.remove()
    if (total > 0) chatsTab.append(h('span', { class: 'tab__badge' }, total > 9 ? '9+' : String(total)))
  })
}

/* ==========================================================================
   Screens
   ========================================================================== */

async function showAuth() {
  unsubUnread?.()
  unsubUnread = null
  clearInbox()
  const { default: authView } = await import('./views/auth.js')
  const { node } = await authView()
  appEl.replaceChildren(node)
}

function showApp() {
  outlet = h('div', { class: 'outlet grow' })
  tabbar = buildTabbar()
  appEl.replaceChildren(tabbar, outlet)

  document.addEventListener('route:changed', syncTabs)
  mount(outlet)
  syncTabs()
  watchUnread()
}

/* ==========================================================================
   Boot
   ========================================================================== */

async function boot() {
  applyTheme()
  document.documentElement.classList.toggle('lite', !!state.prefs.liteMode)

  registerRoutes()

  try {
    await initBackend()
  } catch (err) {
    // Nothing works without Firebase, so say exactly what is missing rather
    // than leaving a half-alive app on screen.
    console.error('[boot] backend failed', err)
    showSetup(err)
    return
  }

  let started = false
  api.auth.onChange(async (user) => {
    setState({ user })

    if (!user) {
      started = false
      await showAuth()
      return
    }

    setState({ profile: await api.profile.get().catch(() => null) })

    if (!started) {
      started = true
      showApp()
      // A deep link (a shared provider, a chat) survives the sign-in round trip.
      if (!location.hash || location.hash === '#/') navigate('/', { replace: true })
    } else {
      watchUnread()
    }
  })

  registerServiceWorker()
}

/** Shown instead of the app when Firebase is not configured. */
function showSetup(err) {
  const missing = err instanceof NotConfiguredError ? err.missing : null
  appEl.replaceChildren(
    h(
      'div',
      { class: 'screen setup', style: { paddingBottom: 'var(--s-6)' } },
      h(
        'div',
        { class: 'hero mt-5', style: { padding: 'var(--s-6) var(--s-5)' } },
        h('img', { src: '/icon.svg', alt: '', width: '48', height: '48', style: { borderRadius: '14px' } }),
        h('h1', { class: 'hero__title mt-4' }, 'Server not configured'),
        h('p', { class: 'hero__sub mt-2' }, 'FixitLIB needs its database and a sign-in method before it can open.')
      ),
      missing?.length
        ? h(
            'div',
            { class: 'card mt-5 stack gap-2' },
            h('span', { class: 'strong small' }, 'Missing configuration'),
            ...missing.map((k) => h('code', { class: 'small dim' }, k))
          )
        : h('p', { class: 'muted small mt-5' }, String(err?.message || err)),
      h(
        'div',
        { class: 'card mt-4 stack gap-3' },
        h('span', { class: 'strong small' }, 'What to do'),
        h('p', { class: 'small muted' }, '1. Copy .env.example to .env (or set the same variables in Vercel).'),
        h('p', { class: 'small muted' }, '2. Add TURSO_DATABASE_URL, TURSO_AUTH_TOKEN and SESSION_SECRET.'),
        h('p', { class: 'small muted' }, '3. Run npm run seed to create the tables and trades.'),
        h('p', { class: 'small muted' }, '4. Reload this page.'),
        h('p', { class: 'small dim' }, 'The README has the full checklist.')
      ),
      h('button', { class: 'btn btn--primary btn--block mt-5', onclick: () => location.reload() }, 'Reload')
    )
  )
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return
  // Only on https / localhost, which is where a service worker is allowed anyway.
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.info('[sw] not registered', err))
  })
}

window.addEventListener('offline', () => toast('You are offline — some things will wait', 'err'))
window.addEventListener('online', () => toast('Back online', 'ok'))

boot()
