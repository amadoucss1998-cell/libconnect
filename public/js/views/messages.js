/**
 * Thread list. Providers are looked up once and cached so each row can show a
 * name and face rather than an id.
 */

import { h, ic, emptyState, skeletonCards } from '../ui.js'
import { api } from '../backend/index.js'
import { navigate } from '../router.js'
import { appbar, threadRow, offlineBanner } from '../components.js'

export default async function messagesView() {
  const node = h('div', {})
  const list = h('div', { class: 'stack gap-3' }, skeletonCards(3))
  node.append(
    appbar({ title: 'Messages' }),
    offlineBanner(),
    h('div', { class: 'screen' }, list)
  )

  const providerCache = new Map()

  const unsub = api.chat.subscribeThreads(async (threads) => {
    if (!threads.length) {
      list.replaceChildren(
        emptyState({
          iconName: 'chat',
          title: 'No messages yet',
          text: 'Message a serviceman from their profile, or post a job and talk to whoever quotes.',
          action: h('button', { class: 'btn btn--primary', onclick: () => navigate('/browse') }, 'Find a serviceman'),
        })
      )
      return
    }

    await Promise.all(
      threads.map(async (t) => {
        if (providerCache.has(t.providerId)) return
        providerCache.set(t.providerId, await api.catalogue.provider(t.providerId).catch(() => null))
      })
    )

    list.replaceChildren(
      h('div', { class: 'list' }, ...threads.map((t) => threadRow(t, providerCache.get(t.providerId))))
    )
  })

  return { node, destroy: () => unsub?.() }
}
