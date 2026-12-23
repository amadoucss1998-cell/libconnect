/**
 * Job detail: status, what was asked for, and the quotes coming in.
 * Accepting a quote is the moment money is agreed, so it confirms first.
 */

import {
  h, ic, haptic, toast, money, moneyAlt, avatar, ratingRow, badge,
  emptyState, confirmSheet, lightbox, skeletonCards, agoPhrase, sheet, starRow,
} from '../ui.js'
import { api } from '../backend/index.js'
import { state } from '../state.js'
import { navigate } from '../router.js'
import { appbar, categoryById, paymentById, jobStatusBadge, JOB_STATUS } from '../components.js'

const STAGES = [
  { id: 'open', label: 'Posted', hint: 'Servicemen can see your job' },
  { id: 'assigned', label: 'Serviceman assigned', hint: 'Price agreed' },
  { id: 'in_progress', label: 'Work in progress', hint: 'On site' },
  { id: 'completed', label: 'Completed', hint: 'Job closed and paid' },
]

export default async function jobView({ id }) {
  const node = h('div', { class: 'view--job' })
  const body = h('div', { class: 'screen' }, skeletonCards(2))
  node.append(appbar({ title: 'Job', back: '/jobs' }), body)

  let job = null
  let quotes = []
  let actionBar = null

  const unsubJob = api.jobs.subscribeOne(id, (next) => {
    job = next
    draw()
  })
  const unsubQuotes = api.jobs.subscribeQuotes(id, (next) => {
    quotes = next
    draw()
  })

  function draw() {
    if (!job) return
    const cat = categoryById(job.categoryId)
    const cur = state.prefs.currency
    const stageIndex = STAGES.findIndex((s) => s.id === job.status)

    /* --- Header ---------------------------------------------------------- */
    const header = h(
      'section',
      { class: 'card stack gap-3' },
      h(
        'div',
        { class: 'row gap-3' },
        h('span', { class: 'row-icon', style: { '--hue': cat?.hue ?? 220 } }, ic(cat?.icon || 'clipboard')),
        h(
          'div',
          { class: 'stack grow' },
          h('h1', { class: 'h3' }, job.title),
          h('span', { class: 'small dim' }, `${cat?.name || 'Job'} · posted ${agoPhrase(job.createdAt)}`)
        )
      ),
      h('div', { class: 'row gap-2 wrap' }, jobStatusBadge(job.status),
        job.urgency === 'now' ? badge('Emergency', 'danger', 'flame') : null,
        badge(job.area, '', 'mapPin')),
      h('p', { class: 'small muted' }, job.description)
    )

    /* --- Photos ---------------------------------------------------------- */
    const photos = job.photos?.length
      ? h(
          'div',
          { class: 'photo-grid' },
          ...job.photos.map((url) =>
            h(
              'button',
              { class: 'photo', style: { '--hue': cat?.hue ?? 220 }, onclick: () => lightbox(url) },
              h('img', { src: url, alt: 'Job photo', loading: 'lazy' })
            )
          )
        )
      : null

    /* --- Progress -------------------------------------------------------- */
    const timeline = h(
      'section',
      { class: 'card' },
      h(
        'div',
        { class: 'timeline' },
        ...STAGES.map((s, i) =>
          h(
            'div',
            {
              class: `timeline__item ${
                job.status === 'cancelled' ? '' : i < stageIndex ? 'timeline__item--done' : i === stageIndex ? 'timeline__item--active' : ''
              }`,
            },
            h('span', { class: 'timeline__dot' }, ic(i < stageIndex ? 'check' : 'clock')),
            h(
              'span',
              { class: 'stack grow' },
              h('span', { class: i <= stageIndex ? 'strong small' : 'small dim' }, s.label),
              h('span', { class: 'tiny dim' }, s.hint)
            )
          )
        )
      )
    )

    /* --- Details --------------------------------------------------------- */
    const details = h(
      'section',
      { class: 'list' },
      row('mapPin', 220, 'Directions', job.landmark || job.area),
      row('phone', 300, 'Contact', job.phone || 'Not provided'),
      row('wallet', paymentById(job.paymentMethod)?.hue ?? 150, 'Payment', paymentById(job.paymentMethod)?.name || 'Cash'),
      job.budgetLRD
        ? row('money', 150, 'Your budget', `${money(job.budgetLRD, cur)} · ${moneyAlt(job.budgetLRD, cur)}`)
        : null,
      job.agreedLRD
        ? row('checkCircle', 150, 'Agreed price', `${money(job.agreedLRD, cur)} · ${moneyAlt(job.agreedLRD, cur)}`)
        : null
    )

    /* --- Quotes ---------------------------------------------------------- */
    const quotesSection = h('section', { class: 'stack gap-3' })
    if (job.status === 'open') {
      quotesSection.append(
        h(
          'div',
          { class: 'row between' },
          h('h2', { class: 'h4' }, `Quotes (${quotes.length})`),
          quotes.length ? null : h('span', { class: 'small dim' }, 'Waiting for replies…')
        )
      )
      if (!quotes.length) {
        quotesSection.append(
          h(
            'div',
            { class: 'card row gap-3' },
            h('span', { class: 'typing' }, h('i'), h('i'), h('i')),
            h('span', { class: 'small dim' }, 'Your job is out to servicemen in ' + job.area + '. Quotes usually arrive within the hour.')
          )
        )
      } else {
        quotesSection.append(...quotes.map(quoteCard))
      }
    } else if (job.providerId) {
      quotesSection.append(h('h2', { class: 'h4' }, 'Your serviceman'), assignedCard())
    }

    body.replaceChildren(
      // On a phone the two groups dissolve into one column; see .split in app.css.
      h(
        'div',
        { class: 'stack gap-5 split' },
        h('div', { class: 'split__main' }, header, photos, h('div', { class: 'split__late' }, quotesSection)),
        h('div', { class: 'split__side' }, timeline, details)
      )
    )
    body.style.paddingBottom = 'calc(var(--tabbar-h) + var(--safe-bottom) + 92px)'

    drawActions()
  }

  function row(iconName, hue, label, value) {
    return h(
      'div',
      { class: 'list__row list__row--static' },
      h('span', { class: 'row-icon', style: { '--hue': hue } }, ic(iconName)),
      h('span', { class: 'stack grow' }, h('span', { class: 'small dim' }, label), h('span', { class: 'strong small' }, value))
    )
  }

  function quoteCard(q) {
    const cur = state.prefs.currency
    return h(
      'article',
      { class: 'card stack gap-3' },
      h(
        'div',
        { class: 'row gap-3' },
        avatar({ id: q.providerId, name: q.providerName }),
        h(
          'div',
          { class: 'stack grow' },
          h('span', { class: 'strong' }, q.providerName),
          h('span', { class: 'tiny dim' }, `Can start in about ${q.etaMins} minutes`)
        ),
        h(
          'div',
          { class: 'stack', style: { alignItems: 'flex-end' } },
          h('span', { class: 'strong num' }, money(q.amountLRD, cur)),
          h('span', { class: 'tiny dim num' }, moneyAlt(q.amountLRD, cur))
        )
      ),
      q.message ? h('p', { class: 'small muted quote' }, q.message) : null,
      h(
        'div',
        { class: 'row gap-2' },
        h(
          'button',
          {
            class: 'btn btn--outline btn--sm grow',
            onclick: async () => {
              haptic()
              try {
                const thread = await api.chat.ensureThread(q.providerId, { jobId: job.id, jobTitle: job.title })
                navigate(`/chat/${thread.id}`)
              } catch (err) {
                toast(err?.message || 'Could not open chat', 'err')
              }
            },
          },
          ic('chat'),
          'Message'
        ),
        h(
          'button',
          {
            class: 'btn btn--primary btn--sm grow',
            onclick: async () => {
              haptic()
              const ok = await confirmSheet({
                title: `Accept ${money(q.amountLRD, state.prefs.currency)}?`,
                message: `${q.providerName} will be assigned to this job at the agreed price. You pay when the work is done.`,
                confirmLabel: 'Accept quote',
              })
              if (!ok) return
              try {
                await api.jobs.acceptQuote(job.id, q.providerId)
                haptic(20)
                toast('Quote accepted — say hello to your serviceman', 'ok')
              } catch (err) {
                toast(err?.message || 'Could not accept the quote', 'err')
              }
            },
          },
          ic('check'),
          'Accept'
        )
      )
    )
  }

  function assignedCard() {
    const cur = state.prefs.currency
    return h(
      'div',
      { class: 'card row gap-3' },
      avatar({ id: job.providerId, name: job.providerName || 'Serviceman' }, { verified: true }),
      h(
        'div',
        { class: 'stack grow' },
        h('span', { class: 'strong' }, job.providerName || 'Your serviceman'),
        job.agreedLRD ? h('span', { class: 'small dim num' }, `Agreed ${money(job.agreedLRD, cur)}`) : null
      ),
      h(
        'button',
        {
          class: 'icon-btn icon-btn--filled',
          'aria-label': 'Message',
          onclick: async () => {
            const thread = await api.chat.ensureThread(job.providerId, { jobId: job.id, jobTitle: job.title })
            navigate(`/chat/${thread.id}`)
          },
        },
        ic('chat')
      )
    )
  }

  /* --- Sticky actions per status ----------------------------------------- */
  function drawActions() {
    actionBar?.remove()
    const buttons = []

    if (job.status === 'assigned') {
      buttons.push(
        h(
          'button',
          {
            class: 'btn btn--primary btn--block',
            onclick: async () => {
              haptic()
              await api.jobs.update(job.id, { status: 'in_progress' })
              toast('Marked as started', 'ok')
            },
          },
          ic('hammer'),
          'Work has started'
        )
      )
    } else if (job.status === 'in_progress') {
      buttons.push(
        h(
          'button',
          { class: 'btn btn--primary btn--block', onclick: () => finishJob() },
          ic('checkCircle'),
          'Mark completed & pay'
        )
      )
    } else if (job.status === 'open') {
      buttons.push(
        h(
          'button',
          {
            class: 'btn btn--outline btn--block',
            onclick: async () => {
              const ok = await confirmSheet({
                title: 'Cancel this job?',
                message: 'Servicemen who quoted will be told it is no longer open.',
                confirmLabel: 'Cancel job',
                danger: true,
              })
              if (!ok) return
              await api.jobs.update(job.id, { status: 'cancelled' })
              toast('Job cancelled')
            },
          },
          'Cancel job'
        )
      )
    }

    if (!buttons.length) return
    actionBar = h('div', { class: 'action-bar' }, ...buttons)
    node.append(actionBar)
  }

  /** Completion asks for the rating while the work is fresh. */
  async function finishJob() {
    const cur = state.prefs.currency
    let stars = 5
    const starBtns = h('div', { class: 'row gap-1 center' })
    const drawStars = () =>
      starBtns.replaceChildren(
        ...[1, 2, 3, 4, 5].map((n) =>
          h(
            'button',
            {
              class: 'icon-btn',
              'aria-label': `${n} star${n > 1 ? 's' : ''}`,
              style: { color: n <= stars ? 'var(--warn-500)' : 'var(--surface-3)' },
              onclick: () => {
                haptic()
                stars = n
                drawStars()
              },
            },
            ic('star', { fill: true })
          )
        )
      )
    drawStars()

    const note = h('textarea', { class: 'textarea', placeholder: 'How did the work go? (optional)' })

    const s = sheet({
      title: 'Job completed',
      body: h(
        'div',
        { class: 'stack gap-4' },
        job.agreedLRD
          ? h(
              'div',
              { class: 'card row between' },
              h('span', { class: 'small dim' }, 'Amount due'),
              h('span', { class: 'h3 num' }, money(job.agreedLRD, cur))
            )
          : null,
        h('p', { class: 'small muted' }, `Pay with ${paymentById(job.paymentMethod)?.name || 'cash'} and rate the work.`),
        starBtns,
        note
      ),
      actions: [
        h(
          'button',
          {
            class: 'btn btn--primary btn--block',
            onclick: async () => {
              try {
                // One call: the server writes the review and closes the job in
                // the same batch, so a rating can never land without moving
                // the serviceman's average.
                await api.jobs.complete(job.id, { rating: stars, text: note.value.trim() })
                s.close()
                haptic(24)
                toast('Job closed — thank you for rating', 'ok')
              } catch (err) {
                console.error(err)
                toast(err?.message || 'Could not close the job', 'err')
              }
            },
          },
          'Confirm & close job'
        ),
      ],
    })
  }

  return {
    node,
    destroy: () => {
      unsubJob?.()
      unsubQuotes?.()
      actionBar?.remove()
    },
  }
}
