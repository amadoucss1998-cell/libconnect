/**
 * Conversation list shown beside an open chat in the web layout.
 *
 * Phones hide it, so it only polls while the web layout is active — a list
 * nobody can see is not worth anyone's data bundle.
 */

import { h } from './ui.js'
import { api } from './backend/index.js'
import { threadRow } from './components.js'
import { webLayout } from './web.js'

// The last list seen, so moving between chats does not blank the pane.
let cached = []

export function inboxPane(activeId) {
  const list = h('div', { class: 'inbox__list' })
  const node = h('aside', { class: 'inbox', 'aria-label': 'Conversations' }, h('h2', { class: 'inbox__title' }, 'Messages'), list)
  let unsub = null

  const draw = (threads) => {
    cached = threads
    list.replaceChildren(
      ...threads.map((t) => {
        const row = threadRow(t)
        if (t.id === activeId) row.setAttribute('aria-current', 'true')
        return row
      })
    )
  }

  const sync = () => {
    unsub?.()
    unsub = webLayout.matches ? api.chat.subscribeThreads(draw) : null
  }

  draw(cached)
  sync()
  webLayout.addEventListener('change', sync)

  return {
    node,
    destroy: () => {
      unsub?.()
      webLayout.removeEventListener('change', sync)
    },
  }
}

/** Called on sign-out so the next account never sees the last one's list. */
export function clearInbox() {
  cached = []
}
