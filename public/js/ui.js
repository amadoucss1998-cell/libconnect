/**
 * FixitLIB UI kit — a thin hyperscript plus the handful of components that
 * appear on more than one screen. No framework: the app is small enough that
 * direct DOM work keeps it fast on the low-end Androids most users carry.
 */

import { icon } from './icons.js'

/* ==========================================================================
   Hyperscript
   ========================================================================== */

/**
 * @param {string} tag
 * @param {object|null} [props] `class`, `html`, `dataset`, `style`, `on*`, attributes
 * @param {...any} kids strings, nodes, arrays; null/false are skipped
 */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue
    if (k === 'class') el.className = v
    else if (k === 'html') el.innerHTML = v
    else if (k === 'dataset') Object.assign(el.dataset, v)
    else if (k === 'style' && typeof v === 'object') setStyle(el, v)
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v)
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v
    else el.setAttribute(k, v === true ? '' : String(v))
  }
  append(el, kids)
  return el
}

/**
 * Object.assign silently drops custom properties, so `--hue` has to go through
 * setProperty — and the whole palette hangs off `--hue`.
 */
function setStyle(el, styles) {
  for (const [prop, value] of Object.entries(styles)) {
    if (value == null) continue
    if (prop.startsWith('--')) el.style.setProperty(prop, String(value))
    else el.style[prop] = value
  }
}

export function append(parent, kids) {
  for (const kid of kids.flat(4)) {
    if (kid == null || kid === false || kid === '') continue
    parent.append(kid instanceof Node ? kid : document.createTextNode(String(kid)))
  }
  return parent
}

/** Replaces a container's contents in one shot. */
export function render(container, ...kids) {
  container.replaceChildren()
  append(container, kids)
  return container
}

/** Icon as a DOM node. */
export function ic(name, opts) {
  const span = document.createElement('span')
  span.style.display = 'contents'
  span.innerHTML = icon(name, opts)
  return span
}

/* ==========================================================================
   Formatting
   ========================================================================== */

export const FX = { rate: 192 } // LRD per USD; overridden at boot from settings

const lrdFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const usdFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * Money always originates in LRD. Liberia runs on both currencies, so the
 * user's preferred one leads and the other is available as a subtitle.
 * @param {number} lrd
 * @param {'LRD'|'USD'} [currency]
 */
export function money(lrd, currency = 'LRD') {
  if (currency === 'USD') return `$${usdFmt.format(lrd / FX.rate)}`
  return `L$${lrdFmt.format(Math.round(lrd))}`
}

/** The same amount in the other currency, for the secondary line. */
export function moneyAlt(lrd, currency = 'LRD') {
  return currency === 'USD' ? `L$${lrdFmt.format(Math.round(lrd))}` : `$${usdFmt.format(lrd / FX.rate)}`
}

export function timeAgo(ts) {
  const mins = Math.max(0, Math.round((Date.now() - ts) / 60000))
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h`
  const days = Math.round(hrs / 24)
  if (days < 7) return `${days}d`
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** "just now" / "5m ago" — timeAgo alone reads badly in a sentence. */
export function agoPhrase(ts) {
  const t = timeAgo(ts)
  return t === 'now' ? 'just now' : `${t} ago`
}

export function clockTime(ts) {
  return new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export function dayLabel(ts) {
  const d = new Date(ts)
  const today = new Date()
  const yday = new Date(Date.now() - 864e5)
  const same = (a, b) => a.toDateString() === b.toDateString()
  if (same(d, today)) return 'Today'
  if (same(d, yday)) return 'Yesterday'
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function initials(name = '?') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase()
}

/** Stable hue from a string, so a person keeps the same avatar colour. */
export function hueFor(str = '') {
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) % 360
  return hash
}

export function plural(n, one, many = one + 's') {
  return `${n} ${n === 1 ? one : many}`
}

/* ==========================================================================
   Feedback
   ========================================================================== */

/** Short haptic tick on supported devices — ignored elsewhere. */
export function haptic(ms = 8) {
  try {
    navigator.vibrate?.(ms)
  } catch {}
}

/**
 * @param {string} message
 * @param {'ok'|'err'|'info'} [kind]
 */
export function toast(message, kind = 'info') {
  const host = document.getElementById('toast-host')
  if (!host) return
  const name = kind === 'ok' ? 'checkCircle' : kind === 'err' ? 'alert' : 'info'
  const node = h('div', { class: `toast toast--${kind}` }, ic(name), h('span', { class: 'grow' }, message))
  host.append(node)
  haptic(kind === 'err' ? 22 : 8)
  setTimeout(() => {
    node.classList.add('toast--out')
    node.addEventListener('animationend', () => node.remove(), { once: true })
  }, 2800)
}

/* ==========================================================================
   Bottom sheet
   ========================================================================== */

/**
 * Opens a bottom sheet. Dismissible by backdrop tap, Escape, or swipe-down.
 * @returns {{close: () => void, body: HTMLElement}}
 */
export function sheet({ title, body, actions = [], dismissible = true } = {}) {
  const content = h('div', { class: 'stack gap-4' })
  if (body) append(content, [body])

  const panel = h(
    'div',
    { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Sheet' },
    h('div', { class: 'sheet__grab' }),
    title ? h('h2', { class: 'h2', style: { marginBottom: 'var(--s-3)' } }, title) : null,
    content,
    actions.length ? h('div', { class: 'stack gap-2 mt-5' }, actions) : null
  )

  // A phone dismisses by swiping; a mouse needs something to click. Last in the
  // panel so it does not take the opening focus from the first real control.
  if (dismissible) {
    panel.append(
      h('button', { class: 'web-only icon-btn sheet__close', 'aria-label': 'Close', onclick: () => close() }, ic('x'))
    )
  }

  const scrim = h('div', { class: 'scrim' }, panel)

  const close = () => {
    scrim.style.animation = 'fade-in var(--t-fast) reverse both'
    panel.style.animation = 'sheet-up var(--t-med) var(--ease-out) reverse both'
    setTimeout(() => scrim.remove(), 180)
    document.removeEventListener('keydown', onKey)
    document.body.style.overflow = ''
  }

  const onKey = (e) => {
    if (e.key === 'Escape' && dismissible) close()
  }

  if (dismissible) {
    scrim.addEventListener('click', (e) => {
      if (e.target === scrim) close()
    })
    document.addEventListener('keydown', onKey)

    // Swipe-down-to-dismiss, the gesture people expect from a sheet.
    let startY = 0
    let dragging = false
    panel.addEventListener('touchstart', (e) => {
      if (panel.scrollTop > 0) return
      startY = e.touches[0].clientY
      dragging = true
    }, { passive: true })
    panel.addEventListener('touchmove', (e) => {
      if (!dragging) return
      const dy = e.touches[0].clientY - startY
      if (dy > 0) {
        panel.style.animation = 'none'
        panel.style.transform = `translateY(${dy}px)`
      }
    }, { passive: true })
    panel.addEventListener('touchend', (e) => {
      if (!dragging) return
      dragging = false
      const dy = e.changedTouches[0].clientY - startY
      panel.style.transform = ''
      if (dy > 110) close()
    })
  }

  document.body.style.overflow = 'hidden'
  document.body.append(scrim)
  panel.querySelector('input, textarea, button')?.focus({ preventScroll: true })
  return { close, body: content, panel }
}

/** Yes/no confirmation as a sheet, resolving to a boolean. */
export function confirmSheet({ title, message, confirmLabel = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    const s = sheet({
      title,
      body: h('p', { class: 'muted' }, message),
      actions: [
        h(
          'button',
          {
            class: `btn btn--block ${danger ? 'btn--urgent' : 'btn--primary'}`,
            onclick: () => {
              s.close()
              resolve(true)
            },
          },
          confirmLabel
        ),
        h(
          'button',
          {
            class: 'btn btn--block btn--ghost',
            onclick: () => {
              s.close()
              resolve(false)
            },
          },
          'Cancel'
        ),
      ],
    })
  })
}

/** Fullscreen photo viewer. */
export function lightbox(src, caption) {
  const close = () => {
    box.remove()
    document.body.style.overflow = ''
    document.removeEventListener('keydown', onKey)
  }
  const onKey = (e) => e.key === 'Escape' && close()
  const box = h(
    'div',
    { class: 'lightbox', onclick: close },
    h('button', { class: 'icon-btn lightbox__close', 'aria-label': 'Close' }, ic('x')),
    h('div', { class: 'stack gap-3', style: { alignItems: 'center' } },
      typeof src === 'string' ? h('img', { src, alt: caption || 'Photo' }) : src,
      caption ? h('p', { class: 'small', style: { color: '#fff', opacity: '0.8' } }, caption) : null
    )
  )
  document.body.style.overflow = 'hidden'
  document.body.append(box)
  document.addEventListener('keydown', onKey)
  return close
}

/* ==========================================================================
   Shared components
   ========================================================================== */

export function avatar(person, { size = '', ring = false, verified = false } = {}) {
  const hue = hueFor(person?.id || person?.name || '')
  const node = h(
    'div',
    { class: `avatar ${size}`, style: { '--hue': hue }, 'aria-hidden': 'true' },
    person?.photoURL ? h('img', { src: person.photoURL, alt: '', loading: 'lazy' }) : initials(person?.name)
  )
  if (verified) node.append(h('span', { class: 'verified-tick' }, ic('check')))
  return ring ? h('div', { class: 'avatar-ring' }, node) : node
}

export function ratingRow(rating, count) {
  return h(
    'span',
    { class: 'rating' },
    ic('star', { fill: true }),
    h('span', {}, rating.toFixed(1)),
    count != null ? h('span', { class: 'dim', style: { fontWeight: '500' } }, `(${count})`) : null
  )
}

export function starRow(rating) {
  const wrap = h('span', { class: 'stars', 'aria-label': `${rating} out of 5` })
  for (let i = 1; i <= 5; i++) {
    const s = ic('star', { fill: true })
    if (i <= Math.round(rating)) s.firstElementChild?.classList.add('on')
    wrap.append(s)
  }
  return wrap
}

export function badge(text, kind = '', iconName) {
  return h('span', { class: `badge ${kind ? 'badge--' + kind : ''}` }, iconName ? ic(iconName) : null, text)
}

export function sectionHeader(title, linkText, onLink) {
  return h(
    'div',
    { class: 'section' },
    h('h2', { class: 'h3' }, title),
    linkText ? h('button', { class: 'section__link', onclick: onLink }, linkText) : null
  )
}

export function emptyState({ iconName = 'clipboard', title, text, action }) {
  return h(
    'div',
    { class: 'empty' },
    h('div', { class: 'empty__icon' }, ic(iconName)),
    h('h3', { class: 'h3' }, title),
    text ? h('p', { class: 'muted small' }, text) : null,
    action || null
  )
}

export function skeletonCards(n = 3) {
  return h(
    'div',
    { class: 'stack gap-3' },
    Array.from({ length: n }, () => h('div', { class: 'skel skel--card' }))
  )
}

export function spinnerRow(label = 'Loading…') {
  return h('div', { class: 'row gap-2 center muted small', style: { padding: 'var(--s-5)' } },
    h('span', { class: 'typing' }, h('i'), h('i'), h('i')), label)
}

/** Field wrapper: label, control, optional hint and error slot. */
export function field(label, control, hint) {
  return h(
    'label',
    { class: 'field' },
    h('span', { class: 'field__label' }, label),
    control,
    hint ? h('span', { class: 'field__hint' }, hint) : null
  )
}

/** Selectable option row used for payment methods, urgency and slots. */
export function optionRow({ title, subtitle, iconName, hue = 220, selected = false, onSelect }) {
  const btn = h(
    'button',
    { type: 'button', class: 'option', 'aria-pressed': String(selected), onclick: () => { haptic(); onSelect?.(btn) } },
    iconName ? h('span', { class: 'row-icon', style: { '--hue': hue } }, ic(iconName)) : null,
    h('span', { class: 'stack grow' },
      h('span', { class: 'strong' }, title),
      subtitle ? h('span', { class: 'small dim' }, subtitle) : null),
    h('span', { class: 'option__check' }, ic('check'))
  )
  return btn
}

/** Toggle switch bound to a callback. */
export function switchRow({ title, subtitle, iconName, hue = 220, checked = false, onChange }) {
  const sw = h('button', {
    class: 'switch',
    role: 'switch',
    'aria-checked': String(checked),
    'aria-label': title,
    onclick: () => {
      const next = sw.getAttribute('aria-checked') !== 'true'
      sw.setAttribute('aria-checked', String(next))
      haptic()
      onChange?.(next)
    },
  })
  return h(
    'div',
    { class: 'list__row list__row--static' },
    iconName ? h('span', { class: 'row-icon', style: { '--hue': hue } }, ic(iconName)) : null,
    h('span', { class: 'stack grow' },
      h('span', { class: 'strong' }, title),
      subtitle ? h('span', { class: 'small dim' }, subtitle) : null),
    sw
  )
}

/** Navigation row with icon, text and chevron. */
export function navRow({ title, subtitle, iconName, hue = 220, trailing, onClick }) {
  return h(
    'button',
    { class: 'list__row', onclick: () => { haptic(); onClick?.() } },
    iconName ? h('span', { class: 'row-icon', style: { '--hue': hue } }, ic(iconName)) : null,
    h('span', { class: 'stack grow', style: { textAlign: 'left' } },
      h('span', { class: 'strong' }, title),
      subtitle ? h('span', { class: 'small dim' }, subtitle) : null),
    trailing ? h('span', { class: 'small dim' }, trailing) : null,
    h('span', { class: 'chevron' }, ic('chevronRight'))
  )
}

/**
 * Portfolio/job photo tile. Real uploads render the image; seeded portfolio
 * entries fall back to a coloured plate so nothing looks broken offline.
 */
export function photoTile({ url, caption, hue = 220, onClick, onRemove }) {
  const tile = h(
    'button',
    { type: 'button', class: 'photo', style: { '--hue': hue }, onclick: () => onClick?.(url, caption) },
    url ? h('img', { src: url, alt: caption || 'Job photo', loading: 'lazy' }) : ic('image'),
    caption ? h('span', { class: 'photo__caption' }, caption) : null
  )
  if (onRemove) {
    tile.append(
      h('span', {
        class: 'photo__remove',
        role: 'button',
        'aria-label': 'Remove photo',
        onclick: (e) => { e.stopPropagation(); onRemove() },
        html: icon('x'),
      })
    )
  }
  return tile
}

/* ==========================================================================
   Misc helpers
   ========================================================================== */

/** Debounce, for search-as-you-type. */
export function debounce(fn, ms = 220) {
  let t
  return (...args) => {
    clearTimeout(t)
    t = setTimeout(() => fn(...args), ms)
  }
}

export function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' })
}
