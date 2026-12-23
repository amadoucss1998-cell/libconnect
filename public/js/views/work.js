/**
 * Serviceman view: open jobs in your trades, and the quote you send back.
 *
 * This is the other half of the marketplace. Without it a customer posts a
 * job and waits forever, because nothing else in the app creates a quote.
 */

import {
  h, ic, haptic, toast, sheet, field, money, moneyAlt, agoPhrase,
  emptyState, skeletonCards, lightbox, switchRow, badge, plural,
} from '../ui.js'
import { api } from '../backend/index.js'
import { state } from '../state.js'
import { navigate } from '../router.js'
import { appbar, categoryById, offlineBanner } from '../components.js'

export default async function workView() {
  const me = await api.providers.mine().catch(() => null)
  const node = h('div', {})

  /* --- Not registered yet -------------------------------------------------- */
  if (!me) {
    node.append(
      appbar({ title: 'Work' }),
      h(
        'div',
        { class: 'screen' },
        emptyState({
          iconName: 'hammer',
          title: 'List your trade to get jobs',
          text: 'Register as a serviceman and customers in your area will send you work.',
          action: h(
            'button',
            { class: 'btn btn--primary', onclick: () => navigate('/register') },
            ic('plus'),
            'Register as a serviceman'
          ),
        })
      )
    )
    return { node }
  }

  /* --- Registered ---------------------------------------------------------- */
  const list = h('div', { class: 'stack gap-3' }, skeletonCards(3))
  const countLine = h('p', { class: 'small dim' }, 'Looking for jobs…')
  let onlyMyArea = false
  let unsubJobs = null

  const availability = h(
    'div',
    { class: 'list' },
    switchRow({
      title: 'Available now',
      subtitle: 'Show customers you can take work today',
      iconName: 'bolt',
      hue: 42,
      checked: me.availableNow,
      onChange: async (v) => {
        try {
          await api.providers.setAvailability(v)
          toast(v ? 'You are showing as available' : 'Marked unavailable', 'ok')
        } catch (err) {
          toast('Could not update availability', 'err')
        }
      },
    }),
    switchRow({
      title: `Only ${me.area}`,
      subtitle: 'Hide jobs outside your area',
      iconName: 'mapPin',
      hue: 220,
      checked: onlyMyArea,
      onChange: (v) => {
        onlyMyArea = v
        subscribe()
      },
    })
  )

  const header = h(
    'section',
    { class: 'card stack gap-3' },
    h(
      'div',
      { class: 'row gap-3' },
      h('span', { class: 'row-icon', style: { '--hue': 150 } }, ic('badge')),
      h(
        'div',
        { class: 'stack grow' },
        h('span', { class: 'strong' }, me.name),
        h('span', { class: 'small dim' }, me.headline)
      ),
      h(
        'button',
        { class: 'icon-btn icon-btn--filled', 'aria-label': 'Edit listing', onclick: () => navigate('/register') },
        ic('edit')
      )
    ),
    h(
      'div',
      { class: 'row gap-2' },
      h('div', { class: 'stat' }, h('b', { class: 'num' }, String(me.jobsDone || 0)), h('span', {}, 'Jobs done')),
      h(
        'div',
        { class: 'stat' },
        h('b', { class: 'num' }, me.reviewCount ? me.rating.toFixed(1) : '—'),
        h('span', {}, 'Rating')
      ),
      h('div', { class: 'stat' }, h('b', { class: 'num' }, money(me.hourlyRateLRD, state.prefs.currency)), h('span', {}, 'Per hour'))
    ),
    me.verification?.id
      ? null
      : h(
          'div',
          { class: 'row gap-2 small dim' },
          ic('info'),
          h('span', {}, 'Your listing is live but unverified. Verified servicemen get more work.')
        )
  )

  node.append(
    appbar({ title: 'Work', subtitle: `${me.area} · ${plural(me.categories.length, 'trade')}` }),
    offlineBanner(),
    h(
      'div',
      { class: 'screen stack gap-4 work' },
      h('div', { class: 'work__side stack gap-4' }, header, availability),
      h(
        'div',
        { class: 'work__main stack gap-4' },
        h('div', { class: 'section' }, h('h2', { class: 'h3' }, 'Open jobs'), countLine),
        list
      )
    )
  )

  /* --- Feed ---------------------------------------------------------------- */
  function subscribe() {
    unsubJobs?.()
    list.replaceChildren(skeletonCards(3))
    countLine.textContent = 'Looking for jobs…'
    unsubJobs = api.jobs.subscribeOpen(
      { categories: me.categories, area: onlyMyArea ? me.area : null },
      (jobs) => draw(jobs)
    )
  }

  async function draw(jobs) {
    if (!jobs.length) {
      countLine.textContent = ''
      list.replaceChildren(
        emptyState({
          iconName: 'clipboard',
          title: 'No open jobs right now',
          text: onlyMyArea
            ? `Nothing in ${me.area} yet. Turn off the area filter to see more.`
            : 'When a customer posts a job in your trade it appears here straight away.',
        })
      )
      return
    }
    countLine.textContent = `${jobs.length} open`

    // Which of these have I already quoted?
    const quoted = new Set()
    await Promise.all(
      jobs.map(async (j) => {
        if (await api.jobs.myQuote(j.id).catch(() => null)) quoted.add(j.id)
      })
    )

    list.replaceChildren(...jobs.map((j) => jobRow(j, quoted.has(j.id))))
  }

  function jobRow(job, alreadyQuoted) {
    const cat = categoryById(job.categoryId)
    const cur = state.prefs.currency
    return h(
      'article',
      { class: 'card stack gap-3' },
      h(
        'div',
        { class: 'row gap-3' },
        h('span', { class: 'row-icon', style: { '--hue': cat?.hue ?? 220 } }, ic(cat?.icon || 'clipboard')),
        h(
          'div',
          { class: 'stack grow' },
          h('span', { class: 'strong' }, job.title),
          h('span', { class: 'small dim' }, `${cat?.name || 'Job'} · ${job.area} · ${agoPhrase(job.createdAt)}`)
        ),
        job.urgency === 'now' ? badge('Now', 'danger', 'flame') : null
      ),
      h('p', { class: 'small muted clamp-2' }, job.description),
      job.photos?.length
        ? h(
            'div',
            { class: 'row gap-2' },
            ...job.photos.slice(0, 4).map((url) =>
              h('img', {
                src: url,
                alt: 'Job photo',
                loading: 'lazy',
                onclick: () => lightbox(url),
                style: { width: '52px', height: '52px', objectFit: 'cover', borderRadius: '10px', cursor: 'pointer' },
              })
            )
          )
        : null,
      h(
        'div',
        { class: 'row between' },
        job.budgetLRD
          ? h('span', { class: 'small dim num' }, `Budget ${money(job.budgetLRD, cur)}`)
          : h('span', { class: 'small dim' }, 'No budget set'),
        alreadyQuoted
          ? badge('Quote sent', 'ok', 'check')
          : h(
              'button',
              { class: 'btn btn--primary btn--sm', onclick: () => quoteSheet(job) },
              ic('send'),
              'Send quote'
            )
      )
    )
  }

  /* --- Quoting ------------------------------------------------------------- */
  function quoteSheet(job) {
    haptic()
    const cur = state.prefs.currency
    const amount = h('input', {
      class: 'input',
      type: 'number',
      inputmode: 'numeric',
      step: '100',
      min: '0',
      placeholder: 'Amount in Liberian Dollars',
      value: job.budgetLRD || '',
    })
    const amountHint = h('span', { class: 'field__hint' }, 'The customer sees this before accepting')
    amount.addEventListener('input', () => {
      const v = Number(amount.value)
      amountHint.textContent = v > 0 ? `${money(v, cur)} · about ${moneyAlt(v, cur)}` : 'The customer sees this before accepting'
    })

    const eta = h('select', { class: 'select' },
      ...[
        [30, 'Within 30 minutes'],
        [60, 'Within the hour'],
        [180, 'Later today'],
        [1440, 'Tomorrow'],
        [4320, 'Within three days'],
      ].map(([v, label]) => h('option', { value: String(v) }, label))
    )

    const message = h('textarea', {
      class: 'textarea',
      maxlength: '400',
      placeholder: 'What the price covers, what you will bring, anything the customer should know.',
    })

    const send = h('button', { class: 'btn btn--primary btn--block' }, ic('send'), 'Send quote')
    const s = sheet({
      title: 'Quote for this job',
      body: h(
        'div',
        { class: 'stack gap-4' },
        h('p', { class: 'small muted' }, job.title),
        h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Your price'), amount, amountHint),
        field('When can you start?', eta),
        field('Message', message)
      ),
      actions: [send],
    })

    send.addEventListener('click', async () => {
      if (!(Number(amount.value) > 0)) return toast('Enter your price', 'err')
      send.disabled = true
      send.replaceChildren(document.createTextNode('Sending…'))
      try {
        await api.jobs.sendQuote(job.id, {
          amountLRD: amount.value,
          etaMins: eta.value,
          message: message.value.trim(),
        })
        // Open the conversation so the customer can ask questions straight away.
        await api.chat.ensureThread(job.customerId, { jobId: job.id, jobTitle: job.title })
        s.close()
        haptic(24)
        toast('Quote sent', 'ok')
        subscribe()
      } catch (err) {
        console.error(err)
        toast(err?.message || 'Could not send the quote', 'err')
        send.disabled = false
        send.replaceChildren(ic('send'), document.createTextNode('Send quote'))
      }
    })
  }

  subscribe()
  return { node, destroy: () => unsubJobs?.() }
}
