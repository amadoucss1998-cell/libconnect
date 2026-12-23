/**
 * Realtime chat with photo sharing.
 *
 * Messages stream in over a live subscription; photos are compressed on the
 * device before upload and appear immediately, greyed, until they land.
 */

import { h, ic, haptic, toast, avatar, clockTime, dayLabel, lightbox, spinnerRow } from '../ui.js'
import { pickImages } from '../lib/image.js'
import { api } from '../backend/index.js'
import { state } from '../state.js'
import { navigate } from '../router.js'
import { appbar, categoryById } from '../components.js'
import { inboxPane } from '../inbox.js'

export default async function chatView({ id }) {
  const thread = await api.chat.thread(id)
  const node = h('div', {})

  if (!thread) {
    node.append(
      appbar({ title: 'Conversation', back: '/messages' }),
      h('div', { class: 'screen' }, h('p', { class: 'muted' }, 'This conversation is no longer available.'))
    )
    return { node }
  }

  // The other party is a serviceman one way round and a customer the other,
  // so the name travels on the thread rather than being looked up.
  const otherName = thread.otherName || 'Conversation'
  const iAmCustomer = thread.customerId === state.user?.uid
  const log = h('div', { class: 'chat-log' })

  /* --- App bar with who you are talking to ------------------------------- */
  const bar = appbar({
    back: '/messages',
    title: otherName,
    subtitle: thread.jobTitle ? `Re: ${thread.jobTitle}` : null,
    actions: [
      h(
        'button',
        {
          class: 'icon-btn',
          'aria-label': 'Call',
          onclick: () => {
            haptic()
            toast('Phone numbers are shared once you accept a quote')
          },
        },
        ic('phoneCall')
      ),
      iAmCustomer
        ? h(
            'button',
            {
              class: 'icon-btn',
              'aria-label': 'View profile',
              onclick: () => navigate(`/provider/${thread.providerId}`),
            },
            ic('user')
          )
        : null,
    ],
  })

  /* --- Composer ---------------------------------------------------------- */
  const input = h('textarea', {
    rows: '1',
    placeholder: 'Write a message…',
    'aria-label': 'Message',
    enterkeyhint: 'send',
  })

  // Grow with the text, up to the CSS max-height.
  input.addEventListener('input', () => {
    input.style.height = 'auto'
    input.style.height = Math.min(input.scrollHeight, 120) + 'px'
  })
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(min-width: 700px)').matches) {
      e.preventDefault()
      send()
    }
  })

  const photoBtn = h('button', { class: 'icon-btn icon-btn--filled', 'aria-label': 'Send a photo' }, ic('image'))
  photoBtn.addEventListener('click', sendPhoto)

  const sendBtn = h('button', { class: 'icon-btn icon-btn--send', 'aria-label': 'Send' }, ic('send'))
  sendBtn.addEventListener('click', send)

  const composer = h('div', { class: 'composer' }, photoBtn, input, sendBtn)

  const screen = h('div', { class: 'screen screen--chat' }, log, composer)
  const inbox = inboxPane(thread.id)
  node.className = 'view--chat'
  node.append(inbox.node, bar, screen)

  // The chat screen owns the viewport: the tab bar would sit on top of the
  // composer, so it is hidden for as long as this view is mounted.
  screen.style.minHeight = 'calc(100dvh - var(--appbar-h) - var(--safe-top))'
  document.body.classList.add('no-tabs')

  /* --- Live messages ----------------------------------------------------- */
  let lastCount = 0
  const unsub = api.chat.subscribeMessages(thread.id, (messages) => {
    const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 90
    render(messages)
    if (messages.length !== lastCount) {
      lastCount = messages.length
      if (atBottom || messages.length <= 1) scrollToEnd()
    }
  })

  api.chat.markRead(thread.id).catch(() => {})

  function render(messages) {
    const nodes = []
    let lastDay = null

    for (const m of messages) {
      const day = dayLabel(m.createdAt)
      if (day !== lastDay) {
        nodes.push(h('span', { class: 'chat-day' }, day))
        lastDay = day
      }
      const mine = m.from === state.user?.uid
      const bubble = h('div', {
        class: `bubble ${mine ? 'bubble--me' : 'bubble--them'} ${m.photoURL ? 'bubble--photo' : ''} ${
          m.pending ? 'bubble__pending' : ''
        }`,
      })

      if (m.photoURL) {
        bubble.append(
          h('img', {
            src: m.photoURL,
            alt: 'Shared photo',
            loading: 'lazy',
            onclick: () => lightbox(m.photoURL),
          })
        )
      }
      if (m.text) bubble.append(h('span', {}, m.text))
      bubble.append(h('span', { class: 'bubble__time' }, m.pending ? 'sending…' : clockTime(m.createdAt)))
      nodes.push(bubble)
    }

    if (!messages.length) {
      nodes.push(
        h(
          'div',
          { class: 'empty' },
          h('div', { class: 'empty__icon' }, ic('chat')),
          h('h3', { class: 'h4' }, `Say hello to ${otherName}`),
          h('p', { class: 'small dim' }, 'Describe the problem and send a photo — it saves a trip.')
        )
      )
    }

    log.replaceChildren(...nodes)
  }

  function scrollToEnd() {
    requestAnimationFrame(() => {
      log.scrollTop = log.scrollHeight
    })
  }

  async function send() {
    const text = input.value.trim()
    if (!text) return
    input.value = ''
    input.style.height = 'auto'
    haptic()
    try {
      await api.chat.send(thread.id, { text })
      scrollToEnd()
    } catch (err) {
      console.error(err)
      toast('Message not sent — check your connection', 'err')
      input.value = text
    }
  }

  async function sendPhoto() {
    haptic()
    const [file] = await pickImages({ multiple: false })
    if (!file) return

    const busy = spinnerRow('Compressing and sending…')
    log.append(busy)
    scrollToEnd()
    try {
      const url = await api.photos.upload(file, { folder: 'chat' })
      await api.chat.send(thread.id, { photoURL: url })
      scrollToEnd()
    } catch (err) {
      console.error(err)
      toast('Photo not sent', 'err')
    } finally {
      busy.remove()
    }
  }

  return {
    node,
    onShow: scrollToEnd,
    destroy: () => {
      unsub?.()
      inbox.destroy()
      document.body.classList.remove('no-tabs')
    },
  }
}
