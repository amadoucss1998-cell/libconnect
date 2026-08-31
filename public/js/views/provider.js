/**
 * Serviceman profile: the screen that has to earn the booking. Verification,
 * real numbers, work photos and reviews, with the two actions people want
 * (message, hire) pinned where a thumb lands.
 */

import {
  h, ic, haptic, toast, money, moneyAlt, avatar, ratingRow, starRow, badge,
  photoTile, lightbox, sheet, emptyState, plural,
} from '../ui.js'
import { api } from '../backend/index.js'
import { state } from '../state.js'
import { navigate } from '../router.js'
import { appbar, categoryById, paymentById, verificationLevel } from '../components.js'

export default async function providerView({ id }) {
  const provider = await api.catalogue.provider(id)
  const node = h('div', {})

  if (!provider) {
    node.append(
      appbar({ title: 'Not found', back: true }),
      h('div', { class: 'screen' }, emptyState({ iconName: 'search', title: 'Serviceman not found' }))
    )
    return { node }
  }

  const cur = state.prefs.currency
  const level = verificationLevel(provider)

  /* --- Favourite --------------------------------------------------------- */
  let isFav = (await api.favorites.list().catch(() => [])).includes(provider.id)
  const favBtn = h(
    'button',
    { class: 'icon-btn', 'aria-label': 'Save serviceman', 'aria-pressed': String(isFav) },
    ic('heart', { fill: isFav })
  )
  favBtn.addEventListener('click', async () => {
    haptic()
    try {
      isFav = await api.favorites.toggle(provider.id)
      favBtn.replaceChildren(ic('heart', { fill: isFav }))
      favBtn.setAttribute('aria-pressed', String(isFav))
      toast(isFav ? 'Saved to your list' : 'Removed from your list', 'ok')
    } catch {
      toast('Sign in to save servicemen', 'err')
    }
  })

  const shareBtn = h(
    'button',
    { class: 'icon-btn', 'aria-label': 'Share' },
    ic('share')
  )
  shareBtn.addEventListener('click', async () => {
    haptic()
    const url = location.href
    const text = `${provider.name} on FixitLIB — ${provider.headline}`
    try {
      if (navigator.share) await navigator.share({ title: 'FixitLIB', text, url })
      else {
        await navigator.clipboard.writeText(url)
        toast('Link copied', 'ok')
      }
    } catch {
      /* user cancelled the share sheet */
    }
  })

  node.append(appbar({ back: true, transparent: true, actions: [shareBtn, favBtn] }))

  /* --- Header ------------------------------------------------------------ */
  const head = h(
    'header',
    { class: 'profile-head' },
    h(
      'div',
      { class: 'row gap-4' },
      avatar(provider, { size: 'avatar--xl', verified: level.key !== 'none' }),
      h(
        'div',
        { class: 'stack grow gap-1' },
        h('h1', { class: 'h2' }, provider.name),
        h('p', { class: 'small', style: { opacity: '0.9' } }, provider.headline),
        h(
          'div',
          { class: 'row gap-2 wrap mt-2' },
          ratingRow(provider.rating, provider.reviewCount),
          h('span', { class: 'badge' }, ic('mapPin'), provider.area)
        )
      )
    ),
    h(
      'div',
      { class: 'row gap-2 mt-5' },
      h('div', { class: 'stat' }, h('b', { class: 'num' }, String(provider.jobsDone)), h('span', {}, 'Jobs done')),
      h('div', { class: 'stat' }, h('b', { class: 'num' }, `${provider.yearsExperience}y`), h('span', {}, 'Experience')),
      h('div', { class: 'stat' }, h('b', { class: 'num' }, `${provider.responseMins}m`), h('span', {}, 'Replies in'))
    )
  )

  /* --- Verification ------------------------------------------------------ */
  const checks = [
    ['id', 'Government ID verified', provider.verification?.id],
    ['skills', 'Skills assessed by FixitLIB', provider.verification?.skills],
    ['background', 'Background & references checked', provider.verification?.background],
  ]
  const verificationCard = h(
    'section',
    { class: 'card stack gap-3' },
    h(
      'div',
      { class: 'row between' },
      h('h2', { class: 'h4' }, 'Verification'),
      level.key !== 'none' ? badge(level.label, level.kind, level.icon) : null
    ),
    h(
      'div',
      { class: 'stack gap-2' },
      ...checks.map(([, label, done]) =>
        h(
          'div',
          { class: 'row gap-2 small' },
          h(
            'span',
            { style: { color: done ? 'var(--ok-500)' : 'var(--text-3)', display: 'flex' } },
            ic(done ? 'checkCircle' : 'x')
          ),
          h('span', { class: done ? '' : 'dim' }, label)
        )
      )
    )
  )

  /* --- About ------------------------------------------------------------- */
  const aboutCard = h(
    'section',
    { class: 'card stack gap-3' },
    h('h2', { class: 'h4' }, 'About'),
    h('p', { class: 'small muted' }, provider.bio),
    h(
      'div',
      { class: 'row gap-2 wrap' },
      ...(provider.skills || []).map((s) => h('span', { class: 'chip chip--outline', style: { cursor: 'default' } }, s))
    ),
    h('hr', { class: 'divider', style: { margin: 'var(--s-1) 0' } }),
    h(
      'div',
      { class: 'stack gap-2 small' },
      h('div', { class: 'row gap-2' }, ic('globe'), h('span', { class: 'muted' }, (provider.languages || []).join(', '))),
      h(
        'div',
        { class: 'row gap-2' },
        ic('wallet'),
        h('span', { class: 'muted' }, (provider.payments || []).map((p) => paymentById(p)?.short || p).join(' · '))
      ),
      h(
        'div',
        { class: 'row gap-2' },
        ic('clipboard'),
        h(
          'span',
          { class: 'muted' },
          (provider.categories || []).map((c) => categoryById(c)?.name || c).join(', ')
        )
      )
    )
  )

  /* --- Portfolio --------------------------------------------------------- */
  const portfolio = provider.portfolio?.length
    ? h(
        'section',
        { class: 'stack gap-3' },
        h('h2', { class: 'h4' }, `Recent work (${provider.portfolio.length})`),
        h(
          'div',
          { class: 'photo-grid' },
          ...provider.portfolio.map((item) =>
            photoTile({
              url: item.url,
              caption: item.caption,
              hue: item.hue ?? 220,
              onClick: (url, caption) => {
                if (url) lightbox(url, caption)
                else toast(caption || 'Photo not uploaded yet')
              },
            })
          )
        )
      )
    : null

  /* --- Reviews ----------------------------------------------------------- */
  const reviewsWrap = h('section', { class: 'stack gap-3' }, h('h2', { class: 'h4' }, 'Reviews'))
  const reviewList = h('div', { class: 'stack gap-3' }, h('div', { class: 'skel skel--card' }))
  reviewsWrap.append(reviewList)

  api.catalogue
    .reviews(provider.id)
    .then((reviews) => {
      if (!reviews.length) {
        reviewList.replaceChildren(h('p', { class: 'small dim' }, 'No reviews yet — be the first to hire.'))
        return
      }
      reviewList.replaceChildren(
        ...reviews.map((r) =>
          h(
            'article',
            { class: 'card stack gap-2' },
            h(
              'div',
              { class: 'row gap-3' },
              avatar({ id: r.author, name: r.author }, { size: 'avatar--sm' }),
              h(
                'div',
                { class: 'stack grow' },
                h('span', { class: 'strong small' }, r.author),
                h('span', { class: 'tiny dim' }, new Date(r.date).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }))
              ),
              starRow(r.rating)
            ),
            h('p', { class: 'small muted' }, r.text),
            r.tags?.length
              ? h('div', { class: 'row gap-1 wrap' }, ...r.tags.map((t) => badge(t)))
              : null
          )
        )
      )
    })
    .catch(() => reviewList.replaceChildren(h('p', { class: 'small dim' }, 'Reviews unavailable offline.')))

  const screen = h(
    'div',
    { class: 'screen', style: { paddingBottom: 'calc(var(--tabbar-h) + var(--safe-bottom) + 92px)' } },
    head,
    h('div', { class: 'stack gap-5 mt-5' }, verificationCard, aboutCard, portfolio, reviewsWrap)
  )
  node.append(screen)

  /* --- Sticky actions ---------------------------------------------------- */
  const messageBtn = h(
    'button',
    { class: 'icon-btn icon-btn--filled', 'aria-label': `Message ${provider.name}` },
    ic('chat')
  )
  messageBtn.addEventListener('click', async () => {
    haptic()
    try {
      const thread = await api.chat.ensureThread(provider.id, {})
      navigate(`/chat/${thread.id}`)
    } catch (err) {
      toast(err?.message || 'Sign in to send messages', 'err')
    }
  })

  const hireBtn = h(
    'button',
    { class: 'btn btn--primary grow' },
    ic('plus'),
    'Request job'
  )
  hireBtn.addEventListener('click', () => {
    haptic()
    navigate(`/post?provider=${provider.id}&category=${provider.categories?.[0] || ''}`)
  })

  const bar = h(
    'div',
    { class: 'action-bar' },
    h(
      'div',
      { class: 'stack', style: { flex: 'none' } },
      h('span', { class: 'strong num' }, `${money(provider.hourlyRateLRD, cur)}`),
      h('span', { class: 'tiny dim num' }, `${moneyAlt(provider.hourlyRateLRD, cur)} / hour`)
    ),
    messageBtn,
    hireBtn
  )
  node.append(bar)

  return { node, destroy: () => bar.remove() }
}
