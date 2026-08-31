/**
 * Sign-in screen. Google is the primary path; a guest option exists because
 * plenty of users will want to look around before handing over an account.
 */

import { h, ic, toast, haptic } from '../ui.js'
import { api } from '../backend/index.js'
import { navigate } from '../router.js'
import { icon } from '../icons.js'

export default async function authView() {
  const node = h('div', { class: 'screen', style: { paddingBottom: 'var(--s-6)' } })

  const googleBtn = h(
    'button',
    { class: 'btn btn--block btn--lg', style: { background: 'var(--surface)', boxShadow: 'var(--sh-2)' } },
    h('span', { style: { display: 'contents' }, html: icon('google') }),
    'Continue with Google'
  )

  googleBtn.addEventListener('click', async () => {
    haptic()
    googleBtn.disabled = true
    googleBtn.textContent = 'Signing in…'
    try {
      await api.auth.signInWithGoogle()
      // A successful sign-in fires the auth listener in main.js, which routes on.
    } catch (err) {
      console.error(err)
      toast(err?.message || 'Sign-in failed. Try again.', 'err')
      googleBtn.disabled = false
      googleBtn.replaceChildren(
        h('span', { style: { display: 'contents' }, html: icon('google') }),
        document.createTextNode('Continue with Google')
      )
    }
  })

  const guestBtn = h(
    'button',
    {
      class: 'btn btn--block btn--ghost',
      onclick: async () => {
        haptic()
        try {
          await api.auth.signInAsGuest()
        } catch (err) {
          toast('Could not continue as guest', 'err')
        }
      },
    },
    'Look around first'
  )

  const perk = (iconName, title, text) =>
    h(
      'div',
      { class: 'row gap-3' },
      h('span', { class: 'row-icon', style: { '--hue': 220 } }, ic(iconName)),
      h('span', { class: 'stack grow' }, h('span', { class: 'strong' }, title), h('span', { class: 'small dim' }, text))
    )

  node.append(
    h(
      'div',
      { class: 'hero', style: { padding: 'var(--s-6) var(--s-5)', marginTop: 'var(--s-5)' } },
      h('img', { src: '/icon.svg', alt: '', width: '56', height: '56', style: { borderRadius: '16px' } }),
      h('p', { class: 'hero__eyebrow mt-4' }, 'Liberia'),
      h('h1', { class: 'hero__title' }, 'Find a serviceman you can trust'),
      h(
        'p',
        { class: 'hero__sub mt-2' },
        'Generator men, electricians, plumbers, welders and more — verified, rated, and ready across Monrovia and up-country.'
      )
    ),

    h(
      'div',
      { class: 'stack gap-4 mt-6' },
      perk('badge', 'Verified servicemen', 'ID checked, skills tested, work photos on file'),
      perk('money', 'Agree the price first', 'Quotes in Liberian Dollars or USD before anyone starts'),
      perk('chat', 'Talk before you book', 'Message and send photos so they arrive with the right parts'),
      perk('wallet', 'Pay how you pay', 'MTN Mobile Money, Orange Money or cash on completion')
    ),

    h('div', { class: 'stack gap-2 mt-6' }, googleBtn, guestBtn),

    h(
      'p',
      { class: 'tiny dim mt-4', style: { textAlign: 'center' } },
      'By continuing you agree to the FixitLIB terms and privacy notice.'
    ),

    api.mode === 'demo'
      ? h(
          'div',
          { class: 'banner banner--info mt-5', style: { borderRadius: 'var(--r-lg)' } },
          ic('info'),
          h('span', {}, 'Demo mode — no Firebase project connected yet. Everything is saved on this device only.')
        )
      : null
  )

  return { node }
}
