/**
 * Sign in / create account.
 *
 * An account is identified by a phone number or an email address. Phone leads,
 * because that is what people in Liberia actually have and hand out — email is
 * offered for anyone who prefers it.
 */

import { h, ic, toast, haptic, field } from '../ui.js'
import { api } from '../backend/index.js'

export default async function authView() {
  let mode = 'signin' // 'signin' | 'signup'

  const node = h('div', { class: 'screen auth', style: { paddingBottom: 'var(--s-6)' } })
  const formWrap = h('div', { class: 'stack gap-4 mt-5' })

  const segmented = h(
    'div',
    { class: 'segmented mt-6' },
    ...[
      ['signin', 'Sign in'],
      ['signup', 'Create account'],
    ].map(([id, label]) =>
      h(
        'button',
        {
          'aria-selected': String(mode === id),
          onclick: () => {
            haptic()
            mode = id
            segmented.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', 'false'))
            segmented.querySelector(`button:nth-child(${id === 'signin' ? 1 : 2})`).setAttribute('aria-selected', 'true')
            draw()
          },
        },
        label
      )
    )
  )

  /** Shows an inline message rather than only a toast — it stays on screen. */
  const errorLine = h('p', { class: 'field__error hidden' })
  const showError = (msg) => {
    errorLine.textContent = msg
    errorLine.classList.remove('hidden')
  }
  const clearError = () => errorLine.classList.add('hidden')

  function draw() {
    clearError()
    formWrap.replaceChildren(mode === 'signin' ? signInForm() : signUpForm())
  }

  /* --- Sign in ------------------------------------------------------------ */

  function signInForm() {
    const identifier = h('input', {
      class: 'input',
      type: 'text',
      inputmode: 'tel',
      autocomplete: 'username',
      placeholder: '077 000 0000 or you@email.com',
    })
    const password = h('input', {
      class: 'input',
      type: 'password',
      autocomplete: 'current-password',
      placeholder: 'Your password',
    })

    const submit = h('button', { class: 'btn btn--primary btn--block btn--lg', type: 'submit' }, 'Sign in')

    const form = h(
      'form',
      {
        class: 'stack gap-4',
        onsubmit: async (e) => {
          e.preventDefault()
          clearError()
          haptic()
          submit.disabled = true
          submit.textContent = 'Signing in…'
          try {
            await api.auth.signIn({ identifier: identifier.value.trim(), password: password.value })
            // main.js is listening; a successful sign-in swaps the screen.
          } catch (err) {
            showError(err.message)
            submit.disabled = false
            submit.textContent = 'Sign in'
            password.value = ''
            password.focus()
          }
        },
      },
      field('Phone or email', identifier),
      field('Password', password),
      errorLine,
      submit
    )
    return form
  }

  /* --- Create account ------------------------------------------------------ */

  function signUpForm() {
    const name = h('input', { class: 'input', autocomplete: 'name', placeholder: 'Your full name' })
    const phone = h('input', {
      class: 'input',
      type: 'tel',
      inputmode: 'tel',
      autocomplete: 'tel',
      placeholder: '077 000 0000',
    })
    const email = h('input', {
      class: 'input',
      type: 'email',
      autocomplete: 'email',
      placeholder: 'you@email.com (optional)',
    })
    const password = h('input', {
      class: 'input',
      type: 'password',
      autocomplete: 'new-password',
      placeholder: 'At least 8 characters',
    })

    const submit = h('button', { class: 'btn btn--primary btn--block btn--lg', type: 'submit' }, 'Create account')

    return h(
      'form',
      {
        class: 'stack gap-4',
        onsubmit: async (e) => {
          e.preventDefault()
          clearError()
          haptic()
          submit.disabled = true
          submit.textContent = 'Creating…'
          try {
            await api.auth.signUp({
              name: name.value.trim(),
              phone: phone.value.trim(),
              email: email.value.trim(),
              password: password.value,
            })
          } catch (err) {
            showError(err.message)
            submit.disabled = false
            submit.textContent = 'Create account'
          }
        },
      },
      field('Your name', name),
      field('Phone number', phone, 'This is how customers and servicemen reach you'),
      field('Email', email, 'Optional — you can sign in with either'),
      field('Password', password, 'At least 8 characters, with letters and a number'),
      errorLine,
      submit
    )
  }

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
      { class: 'hero auth__hero', style: { padding: 'var(--s-6) var(--s-5)', marginTop: 'var(--s-5)' } },
      h('img', { src: '/icon.svg', alt: '', width: '52', height: '52', style: { borderRadius: '15px' } }),
      h('p', { class: 'hero__eyebrow mt-4' }, 'Liberia'),
      h('h1', { class: 'hero__title' }, 'Find a serviceman you can trust'),
      h(
        'p',
        { class: 'hero__sub mt-2' },
        'Generator men, electricians, plumbers, welders and more — rated, and ready across Monrovia and up-country.'
      )
    ),
    h('div', { class: 'auth__form' }, segmented, formWrap),
    h(
      'div',
      { class: 'stack gap-4 mt-6 auth__perks' },
      perk('money', 'Agree the price first', 'Quotes in Liberian Dollars or USD before anyone starts'),
      perk('chat', 'Talk before you book', 'Message and send photos so they arrive with the right parts'),
      perk('hammer', 'Or earn on FixitLIB', 'List your trade and get jobs in your area')
    ),
    h(
      'p',
      { class: 'tiny dim mt-5 auth__terms', style: { textAlign: 'center' } },
      'By continuing you agree to the FixitLIB terms and privacy notice.'
    )
  )

  draw()
  return { node }
}
