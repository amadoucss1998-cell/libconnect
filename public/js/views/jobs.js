/**
 * My jobs — active work first, history behind a segment.
 * Subscribes rather than fetches, so a quote landing updates the list live.
 */

import { h, ic, haptic, emptyState, skeletonCards } from '../ui.js'
import { api } from '../backend/index.js'
import { navigate } from '../router.js'
import { appbar, jobCard, offlineBanner } from '../components.js'

const ACTIVE = ['open', 'assigned', 'in_progress']

export default async function jobsView({ query }) {
  let tab = query.tab === 'past' ? 'past' : 'active'
  let jobs = null

  const node = h('div', {})
  const list = h('div', { class: 'stack gap-3 card-grid' }, skeletonCards(3))

  const segmented = h(
    'div',
    { class: 'segmented' },
    ...[
      ['active', 'Active'],
      ['past', 'History'],
    ].map(([id, label]) =>
      h(
        'button',
        {
          'aria-selected': String(tab === id),
          onclick: (e) => {
            haptic()
            tab = id
            segmented.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', 'false'))
            e.currentTarget.setAttribute('aria-selected', 'true')
            draw()
          },
        },
        label
      )
    )
  )

  node.append(
    appbar({ title: 'My jobs' }),
    offlineBanner(),
    h('div', { class: 'screen' }, segmented, h('div', { class: 'mt-4' }, list))
  )

  function draw() {
    if (jobs === null) {
      list.replaceChildren(skeletonCards(3))
      return
    }
    const shown = jobs.filter((j) => (tab === 'active' ? ACTIVE.includes(j.status) : !ACTIVE.includes(j.status)))
    if (!shown.length) {
      list.replaceChildren(
        tab === 'active'
          ? emptyState({
              iconName: 'clipboard',
              title: 'No active jobs',
              text: 'Post a job and servicemen nearby will send you quotes.',
              action: h(
                'button',
                { class: 'btn btn--primary', onclick: () => navigate('/post') },
                ic('plus'),
                'Post a job'
              ),
            })
          : emptyState({
              iconName: 'checkCircle',
              title: 'Nothing here yet',
              text: 'Completed and cancelled jobs will show up here.',
            })
      )
      return
    }
    list.replaceChildren(...shown.map((j) => jobCard(j)))
  }

  const unsub = api.jobs.subscribeMine((next) => {
    jobs = next
    draw()
  })

  return { node, destroy: () => unsub?.() }
}
