/**
 * Thread list. Each thread arrives with the other party's name already on it,
 * which matters because that party is a serviceman in one direction and a
 * customer in the other.
 */

import { h, ic, emptyState, skeletonCards } from '../ui.js'
import { api } from '../backend/index.js'
import { navigate } from '../router.js'
import { appbar, threadRow, offlineBanner } from '../components.js'

export default async function messagesView() {
  const node = h('div', { class: 'view--messages' })
  const list = h('div', { class: 'stack gap-3' }, skeletonCards(3))
  node.append(
    appbar({ title: 'Messages' }),
    offlineBanner(),
    h('div', { class: 'screen' }, list),
    h(
      'div',
      { class: 'web-only inbox-empty' },
      emptyState({ iconName: 'chat', title: 'Pick a conversation', text: 'Your messages and photos open here.' })
    )
  )

  const unsub = api.chat.subscribeThreads((threads) => {
    node.classList.toggle('is-empty', !threads.length)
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

    list.replaceChildren(h('div', { class: 'list' }, ...threads.map((t) => threadRow(t))))
  })

  return { node, destroy: () => unsub?.() }
}
