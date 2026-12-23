/**
 * Home / discover.
 *
 * Ordered by how urgently a person needs it: emergency call-out first, then
 * browse by trade, then the people who are free right now.
 */

import { h, ic, haptic, sectionHeader, money, avatar, ratingRow } from '../ui.js'
import { CATEGORIES } from '../data/catalog.js'
import { api } from '../backend/index.js'
import { state } from '../state.js'
import { navigate } from '../router.js'
import { webLayout } from '../web.js'
import {
  appbar,
  brandMark,
  categoryTile,
  providerCard,
  providerCardSkeleton,
  offlineBanner,
} from '../components.js'

export default async function homeView() {
  const node = h('div', { class: 'view--home' })
  const body = h('div', { class: 'screen home' })

  const bar = appbar({
    title: 'FixitLIB',
    subtitle: `${state.prefs.area}, Liberia`,
    leading: brandMark(),
    actions: [
      h(
        'button',
        {
          class: 'icon-btn',
          'aria-label': 'Notifications',
          onclick: () => {
            haptic()
            navigate('/jobs')
          },
        },
        ic('bell')
      ),
    ],
  })

  node.append(bar, offlineBanner(), body)

  const firstName = (state.user?.name || 'there').split(' ')[0]

  /* --- Search ----------------------------------------------------------- */
  const search = h('input', {
    type: 'search',
    placeholder: 'Search generator, plumber, welder…',
    'aria-label': 'Search servicemen',
    enterkeyhint: 'search',
  })
  const searchBar = h(
    'form',
    {
      class: 'searchbar',
      onsubmit: (e) => {
        e.preventDefault()
        const q = search.value.trim()
        navigate(q ? `/browse?q=${encodeURIComponent(q)}` : '/browse')
      },
    },
    ic('search'),
    search
  )

  /* --- Hero ------------------------------------------------------------- */
  const hero = h(
    'section',
    { class: 'hero' },
    h('p', { class: 'hero__eyebrow' }, `Good ${partOfDay()}, ${firstName}`),
    h('h1', { class: 'hero__title mt-1' }, 'What needs fixing today?'),
    h(
      'div',
      { class: 'row gap-2 mt-4' },
      h(
        'button',
        {
          class: 'btn btn--sm',
          style: { background: 'rgba(255,255,255,0.18)', color: '#fff', backdropFilter: 'blur(6px)' },
          onclick: () => {
            haptic()
            navigate('/post')
          },
        },
        ic('plus'),
        'Post a job'
      ),
      h(
        'button',
        {
          class: 'btn btn--sm',
          style: { background: 'rgba(255,255,255,0.18)', color: '#fff', backdropFilter: 'blur(6px)' },
          onclick: () => {
            haptic()
            navigate('/browse?availableNow=1')
          },
        },
        ic('bolt'),
        'Available now'
      )
    )
  )

  /* --- Emergency -------------------------------------------------------- */
  const urgent = h(
    'button',
    {
      class: 'card pressable row gap-3',
      style: { borderColor: 'color-mix(in srgb, var(--star-red) 35%, var(--border))' },
      onclick: () => {
        haptic(14)
        navigate('/post?urgency=now')
      },
    },
    h(
      'span',
      {
        class: 'row-icon',
        style: { '--hue': 0, background: 'var(--danger-bg)', color: 'var(--star-red)' },
      },
      ic('flame')
    ),
    h(
      'span',
      { class: 'stack grow', style: { textAlign: 'left' } },
      h('span', { class: 'strong' }, 'Need someone right now?'),
      h('span', { class: 'small dim' }, 'Power out, pipe burst, car stuck — get an emergency call-out')
    ),
    h('span', { class: 'chevron' }, ic('chevronRight'))
  )

  /* --- Categories ------------------------------------------------------- */
  const catSection = h(
    'section',
    {},
    sectionHeader('Browse by trade', 'See all', () => navigate('/browse')),
    h('div', { class: 'cat-grid' }, CATEGORIES.slice(0, 8).map((c) => categoryTile(c)))
  )

  /* --- Available now carousel ------------------------------------------- */
  const availableRow = h('div', { class: 'carousel' }, [1, 2].map(() => providerCardSkeleton()))
  const availableSection = h(
    'section',
    {},
    sectionHeader('Available now', 'More', () => navigate('/browse?availableNow=1')),
    availableRow
  )

  /* --- Top rated -------------------------------------------------------- */
  const topList = h('div', { class: 'stack gap-3 card-grid' }, [1, 2, 3].map(() => providerCardSkeleton()))
  const topSection = h(
    'section',
    {},
    sectionHeader('Top rated in Liberia', 'See all', () => navigate('/browse?sort=rating')),
    topList
  )

  /* --- Trust promo ------------------------------------------------------ */
  const promo = h(
    'section',
    { class: 'card mt-6', style: { background: 'var(--brand-50)', borderColor: 'transparent' } },
    h(
      'div',
      { class: 'row gap-3' },
      h('span', { class: 'row-icon', style: { '--hue': 150 } }, ic('shield')),
      h(
        'div',
        { class: 'stack grow' },
        h('span', { class: 'strong' }, 'FixitPay protection'),
        h(
          'span',
          { class: 'small dim' },
          'Agree the price in the app and hold payment until the work is done. MTN Mobile Money, Orange Money or cash.'
        )
      )
    )
  )

  body.append(hero, h('div', { class: 'mt-4 home__search' }, searchBar), h('div', { class: 'mt-4 home__urgent' }, urgent), catSection, availableSection, topSection, promo)

  /* --- Data ------------------------------------------------------------- */
  ;(async () => {
    try {
      const [available, top] = await Promise.all([
        api.catalogue.providers({ availableNow: true, sort: 'fastest' }),
        api.catalogue.providers({ sort: 'rating' }),
      ])
      availableRow.replaceChildren(
        ...available.slice(0, 8).map((p) => providerCard(p, { compact: true }))
      )
      if (!available.length) availableRow.append(h('p', { class: 'small dim' }, 'Nobody is marked available right now.'))
      topList.replaceChildren(...top.slice(0, webLayout.matches ? 6 : 5).map((p) => providerCard(p)))
    } catch (err) {
      console.error(err)
      topList.replaceChildren(h('p', { class: 'small dim' }, 'Could not load servicemen. Pull down to retry.'))
      availableRow.replaceChildren()
    }
  })()

  return { node }
}

function partOfDay() {
  const hr = new Date().getHours()
  if (hr < 12) return 'morning'
  if (hr < 17) return 'afternoon'
  return 'evening'
}
