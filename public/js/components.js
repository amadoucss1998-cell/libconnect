/**
 * Composite components — the pieces that appear on more than one screen.
 * Generic primitives live in ui.js; anything that knows about a provider,
 * a job or a thread belongs here.
 */

import { h, ic, avatar, ratingRow, badge, money, moneyAlt, timeAgo, haptic, hueFor } from './ui.js'
import { CATEGORIES, PAYMENT_METHODS } from './data/catalog.js'
import { state } from './state.js'
import { back as goBack, navigate } from './router.js'

export const categoryById = (id) => CATEGORIES.find((c) => c.id === id)
export const paymentById = (id) => PAYMENT_METHODS.find((p) => p.id === id)

/* ==========================================================================
   App bar
   ========================================================================== */

/**
 * @param {{title?: string, subtitle?: string, back?: boolean|string, actions?: Node[],
 *          transparent?: boolean, leading?: Node}} opts
 */
export function appbar({ title, subtitle, back = false, actions = [], transparent = false, leading } = {}) {
  const bar = h(
    'header',
    { class: `appbar ${transparent ? 'appbar--transparent' : ''}` },
    h(
      'div',
      { class: 'appbar__inner' },
      back
        ? h(
            'button',
            {
              class: 'icon-btn',
              'aria-label': 'Go back',
              onclick: () => {
                haptic()
                typeof back === 'string' ? navigate(back) : goBack()
              },
            },
            ic('arrowLeft')
          )
        : leading || null,
      h(
        'div',
        { class: 'appbar__title' },
        title || '',
        subtitle ? h('span', { class: 'appbar__sub' }, subtitle) : null
      ),
      ...actions
    )
  )

  // Hairline appears only once content scrolls beneath the bar.
  const onScroll = () => bar.setAttribute('data-scrolled', String(window.scrollY > 4))
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
  return bar
}

/** The FixitLIB wordmark, used as the home screen's leading element. */
export function brandMark() {
  return h(
    'div',
    { class: 'row gap-2', style: { paddingLeft: 'var(--s-1)' } },
    h('img', { src: '/icon.svg', alt: '', width: '30', height: '30', style: { borderRadius: '9px' } })
  )
}

/* ==========================================================================
   Verification
   ========================================================================== */

/** Highest verification tier a provider has earned. */
export function verificationLevel(p) {
  const v = p?.verification || {}
  if (v.id && v.skills && v.background) return { key: 'top', label: 'Fully verified', kind: 'brand', icon: 'badge' }
  if (v.id && v.skills) return { key: 'skills', label: 'Skills verified', kind: 'ok', icon: 'shield' }
  if (v.id) return { key: 'id', label: 'ID verified', kind: 'info', icon: 'check' }
  return { key: 'none', label: 'Not verified', kind: '', icon: 'info' }
}

export function verificationBadge(p) {
  const level = verificationLevel(p)
  if (level.key === 'none') return null
  return badge(level.label, level.kind, level.icon)
}

/* ==========================================================================
   Provider cards
   ========================================================================== */

/**
 * @param {object} p provider
 * @param {{compact?: boolean, onOpen?: Function}} [opts]
 */
export function providerCard(p, { compact = false, onOpen } = {}) {
  const cur = state.prefs.currency
  const open = () => {
    haptic()
    onOpen ? onOpen(p) : navigate(`/provider/${p.id}`)
  }

  if (compact) {
    // Carousel tile.
    return h(
      'button',
      { class: 'card pressable stack gap-3', onclick: open },
      h(
        'div',
        { class: 'row between' },
        avatar(p, { verified: verificationLevel(p).key !== 'none' }),
        p.availableNow ? h('span', { class: 'badge badge--ok' }, h('i', { class: 'dot' }), 'Now') : null
      ),
      h(
        'div',
        { class: 'stack' },
        h('span', { class: 'strong truncate' }, p.name),
        h('span', { class: 'small dim clamp-2' }, p.headline)
      ),
      h(
        'div',
        { class: 'row between' },
        p.reviewCount ? ratingRow(p.rating, p.reviewCount) : badge('New', 'brand'),
        h('span', { class: 'small strong num' }, `${money(p.hourlyRateLRD, cur)}/hr`)
      )
    )
  }

  return h(
    'button',
    { class: 'card pressable', onclick: open },
    h(
      'div',
      { class: 'provider' },
      avatar(p, { size: 'avatar--lg', verified: verificationLevel(p).key !== 'none' }),
      h(
        'div',
        { class: 'stack grow gap-1' },
        h(
          'div',
          { class: 'row between gap-2' },
          h('span', { class: 'h4 truncate' }, p.name),
          h(
            'span',
            { class: 'provider__price' },
            h('b', { class: 'num' }, money(p.hourlyRateLRD, cur)),
            h('span', { class: 'tiny dim' }, '/hr')
          )
        ),
        h('span', { class: 'small dim clamp-2' }, p.headline),
        h(
          'div',
          { class: 'provider__meta mt-2' },
          p.reviewCount ? ratingRow(p.rating, p.reviewCount) : badge('New on FixitLIB', 'brand', 'star'),
          h('span', { class: 'badge' }, ic('mapPin'), p.area),
          p.availableNow
            ? h('span', { class: 'badge badge--ok' }, h('i', { class: 'dot' }), 'Available')
            : h('span', { class: 'badge' }, ic('clock'), `~${p.responseMins}m reply`)
        )
      )
    )
  )
}

export function providerCardSkeleton() {
  return h(
    'div',
    { class: 'card' },
    h(
      'div',
      { class: 'provider' },
      h('div', { class: 'skel skel--avatar', style: { width: '72px', height: '72px' } }),
      h(
        'div',
        { class: 'stack grow' },
        h('div', { class: 'skel skel--title' }),
        h('div', { class: 'skel skel--text' }),
        h('div', { class: 'skel skel--text', style: { width: '45%' } })
      )
    )
  )
}

/* ==========================================================================
   Category tile
   ========================================================================== */

export function categoryTile(cat, onOpen) {
  return h(
    'button',
    {
      class: 'cat',
      onclick: () => {
        haptic()
        onOpen ? onOpen(cat) : navigate(`/browse?category=${cat.id}`)
      },
      'aria-label': cat.name,
    },
    h('span', { class: 'cat__icon', style: { '--hue': cat.hue } }, ic(cat.icon)),
    h('span', { class: 'cat__label' }, cat.name)
  )
}

/* ==========================================================================
   Jobs
   ========================================================================== */

export const JOB_STATUS = {
  open: { label: 'Getting quotes', kind: 'info', icon: 'clock' },
  assigned: { label: 'Serviceman assigned', kind: 'brand', icon: 'user' },
  in_progress: { label: 'Work in progress', kind: 'warn', icon: 'hammer' },
  completed: { label: 'Completed', kind: 'ok', icon: 'checkCircle' },
  cancelled: { label: 'Cancelled', kind: 'danger', icon: 'x' },
}

export function jobStatusBadge(status) {
  const s = JOB_STATUS[status] || JOB_STATUS.open
  return badge(s.label, s.kind, s.icon)
}

export function jobCard(job) {
  const cat = categoryById(job.categoryId)
  const cur = state.prefs.currency
  return h(
    'button',
    {
      class: 'card pressable stack gap-3',
      onclick: () => {
        haptic()
        navigate(`/job/${job.id}`)
      },
    },
    h(
      'div',
      { class: 'row gap-3' },
      h('span', { class: 'row-icon', style: { '--hue': cat?.hue ?? 220 } }, ic(cat?.icon || 'clipboard')),
      h(
        'div',
        { class: 'stack grow' },
        h('span', { class: 'strong truncate' }, job.title),
        h('span', { class: 'small dim' }, `${cat?.name || 'Job'} · ${job.area}`)
      ),
      h('span', { class: 'tiny dim' }, timeAgo(job.createdAt))
    ),
    job.photos?.length
      ? h(
          'div',
          { class: 'row gap-2' },
          job.photos.slice(0, 3).map((url) =>
            h('img', {
              src: url,
              alt: '',
              loading: 'lazy',
              style: { width: '46px', height: '46px', objectFit: 'cover', borderRadius: '10px' },
            })
          ),
          job.photos.length > 3 ? h('span', { class: 'tiny dim' }, `+${job.photos.length - 3}`) : null
        )
      : null,
    h(
      'div',
      { class: 'row between' },
      jobStatusBadge(job.status),
      job.agreedLRD
        ? h('span', { class: 'small strong num' }, money(job.agreedLRD, cur))
        : job.budgetLRD
          ? h('span', { class: 'small dim num' }, `Budget ${money(job.budgetLRD, cur)}`)
          : null
    )
  )
}

/* ==========================================================================
   Threads
   ========================================================================== */

export function threadRow(thread, provider) {
  const last = thread.messages?.[thread.messages.length - 1]
  const preview = thread.lastMessage || last?.text || (last?.photoURL ? '📷 Photo' : 'Say hello')
  return h(
    'button',
    {
      class: 'list__row',
      onclick: () => {
        haptic()
        navigate(`/chat/${thread.id}`)
      },
    },
    avatar(provider || { id: thread.providerId, name: thread.providerName || '?' }),
    h(
      'span',
      { class: 'stack grow', style: { textAlign: 'left', minWidth: 0 } },
      h(
        'span',
        { class: 'row between gap-2' },
        h('span', { class: 'strong truncate' }, provider?.name || thread.providerName || 'Serviceman'),
        h('span', { class: 'tiny dim' }, timeAgo(thread.updatedAt))
      ),
      h('span', { class: 'small dim truncate' }, preview),
      thread.jobTitle ? h('span', { class: 'tiny dim truncate' }, `Re: ${thread.jobTitle}`) : null
    ),
    thread.unread ? h('span', { class: 'badge badge--brand' }, String(thread.unread)) : null
  )
}

/* ==========================================================================
   Money line — primary currency with the other underneath
   ========================================================================== */

export function priceBlock(lrd, suffix = '') {
  const cur = state.prefs.currency
  return h(
    'div',
    { class: 'stack', style: { alignItems: 'flex-end' } },
    h('span', { class: 'h3 num' }, money(lrd, cur) + suffix),
    h('span', { class: 'tiny dim num' }, moneyAlt(lrd, cur) + suffix)
  )
}

/* ==========================================================================
   Connection banner
   ========================================================================== */

export function offlineBanner() {
  const node = h('div', { class: 'banner hidden' }, ic('wifiOff'), 'You are offline — showing saved data')
  const sync = () => node.classList.toggle('hidden', navigator.onLine)
  window.addEventListener('online', sync)
  window.addEventListener('offline', sync)
  sync()
  return node
}

export { hueFor }
