/**
 * Profile & settings.
 *
 * Currency, theme and lite mode live here because all three change how the
 * rest of the app renders — and lite mode in particular is what makes the app
 * usable on a squeezed data bundle.
 */

import {
  h, ic, haptic, toast, avatar, sheet, field, navRow, switchRow, optionRow,
  confirmSheet, money, FX,
} from '../ui.js'
import { AREAS } from '../data/catalog.js'
import { api } from '../backend/index.js'
import { state, setPref, setState, applyTheme } from '../state.js'
import { navigate } from '../router.js'
import { webLayout } from '../web.js'
import { appbar, providerCard } from '../components.js'

export default async function profileView() {
  const node = h('div', {})
  const body = h('div', { class: 'screen stack gap-5 split profile' })
  const matchLabel = webLayout.matches ? 'Match my device' : 'Match my phone'
  node.append(appbar({ title: 'Profile' }), body)

  const user = state.user
  const profile = state.profile || {}

  /* --- Identity ---------------------------------------------------------- */
  const head = h(
    'section',
    { class: 'card row gap-4' },
    avatar(
      { id: user?.uid || 'me', name: profile.name || user?.name || 'Guest', photoURL: user?.photoURL },
      { size: 'avatar--lg', ring: true }
    ),
    h(
      'div',
      { class: 'stack grow' },
      h('span', { class: 'h3' }, profile.name || user?.name || 'Guest'),
      h('span', { class: 'small dim truncate' }, user?.email || 'Not signed in'),
      profile.area ? h('span', { class: 'tiny dim' }, `${profile.area}, Liberia`) : null
    ),
    h('button', { class: 'icon-btn icon-btn--filled', 'aria-label': 'Edit profile', onclick: editProfile }, ic('edit'))
  )

  /* --- Saved servicemen -------------------------------------------------- */
  const savedWrap = h('section', { class: 'stack gap-3 profile__saved' })
  const savedList = h('div', { class: 'stack gap-3' })
  savedWrap.append(h('h2', { class: 'h4' }, 'Saved servicemen'), savedList)

  const unsubFav = api.favorites.subscribe(async (ids) => {
    if (!ids.length) {
      savedList.replaceChildren(
        h('p', { class: 'small dim' }, 'Tap the heart on a profile to keep a good serviceman close.')
      )
      return
    }
    const people = (await Promise.all(ids.map((id) => api.catalogue.provider(id).catch(() => null)))).filter(Boolean)
    savedList.replaceChildren(...people.map((p) => providerCard(p)))
  })

  /* --- Preferences ------------------------------------------------------- */
  const prefs = h(
    'section',
    { class: 'stack gap-3 profile__prefs' },
    h('h2', { class: 'h4' }, 'Preferences'),
    h(
      'div',
      { class: 'list' },
      navRow({
        title: 'Currency',
        subtitle: state.prefs.currency === 'LRD' ? 'Liberian Dollars (L$)' : 'US Dollars ($)',
        iconName: 'money',
        hue: 150,
        onClick: chooseCurrency,
      }),
      navRow({
        title: 'Appearance',
        subtitle: { system: matchLabel, light: 'Light', dark: 'Dark' }[state.prefs.theme],
        iconName: 'moon',
        hue: 260,
        onClick: chooseTheme,
      }),
      navRow({
        title: 'My area',
        subtitle: state.prefs.area,
        iconName: 'mapPin',
        hue: 220,
        onClick: chooseArea,
      }),
      switchRow({
        title: 'Lite mode',
        subtitle: 'Skip photos and heavy images to save data',
        iconName: 'wifiOff',
        hue: 30,
        checked: state.prefs.liteMode,
        onChange: (v) => {
          setPref('liteMode', v)
          document.documentElement.classList.toggle('lite', v)
          toast(v ? 'Lite mode on — photos will not auto-load' : 'Lite mode off', 'ok')
        },
      }),
      switchRow({
        title: 'Job notifications',
        subtitle: 'Alerts when a quote or message arrives',
        iconName: 'bell',
        hue: 42,
        checked: state.prefs.notifications,
        onChange: (v) => setPref('notifications', v),
      })
    )
  )

  /* --- Serviceman ---------------------------------------------------------- */
  const listing = await api.providers.mine().catch(() => null)

  const provider = h(
    'section',
    { class: 'stack gap-3 profile__listing' },
    h('h2', { class: 'h4' }, listing ? 'My serviceman listing' : 'Earn on FixitLIB'),
    listing
      ? h(
          'div',
          { class: 'card stack gap-3' },
          h(
            'div',
            { class: 'row gap-3' },
            h('span', { class: 'row-icon', style: { '--hue': 150 } }, ic('badge')),
            h(
              'div',
              { class: 'stack grow' },
              h('span', { class: 'strong' }, listing.headline),
              h(
                'span',
                { class: 'small dim' },
                `${listing.area} · ${money(listing.hourlyRateLRD, state.prefs.currency)}/hr · ` +
                  (listing.reviewCount ? `${listing.rating.toFixed(1)}★` : 'no reviews yet')
              )
            )
          ),
          h(
            'div',
            { class: 'row gap-2' },
            h(
              'button',
              { class: 'btn btn--primary btn--sm grow', onclick: () => navigate('/work') },
              ic('hammer'),
              'Go to work'
            ),
            h(
              'button',
              { class: 'btn btn--outline btn--sm grow', onclick: () => navigate('/register') },
              ic('edit'),
              'Edit listing'
            )
          )
        )
      : h(
          'div',
          { class: 'card stack gap-3', style: { background: 'var(--brand-50)', borderColor: 'transparent' } },
          h(
            'div',
            { class: 'row gap-3' },
            h('span', { class: 'row-icon', style: { '--hue': 42 } }, ic('hammer')),
            h(
              'div',
              { class: 'stack grow' },
              h('span', { class: 'strong' }, 'Register as a serviceman'),
              h('span', { class: 'small dim' }, 'List your trade and receive jobs in your area. Free to list.')
            )
          ),
          h('button', { class: 'btn btn--primary btn--block', onclick: () => navigate('/register') }, 'Start registration')
        )
  )

  /* --- Support & account ------------------------------------------------- */
  const support = h(
    'section',
    { class: 'stack gap-3 profile__support' },
    h('h2', { class: 'h4' }, 'Support'),
    h(
      'div',
      { class: 'list' },
      navRow({ title: 'Change password', iconName: 'lock', hue: 200, onClick: changePassword }),
      navRow({ title: 'Safety centre', subtitle: 'Staying safe when hiring', iconName: 'shield', hue: 150, onClick: () => showInfo('Safety centre', SAFETY_TEXT) }),
      navRow({ title: 'How FixitPay works', iconName: 'wallet', hue: 200, onClick: () => showInfo('How FixitPay works', PAY_TEXT) }),
      navRow({ title: 'Contact support', subtitle: 'support@fixitlib.lr', iconName: 'headset', hue: 260, onClick: () => showInfo('Contact support', SUPPORT_TEXT) }),
      navRow({ title: 'About FixitLIB', subtitle: 'Version 1.0', iconName: 'info', hue: 220, onClick: showAbout })
    )
  )

  const signOutBtn = h(
    'button',
    {
      class: 'btn btn--outline btn--block profile__signout',
      onclick: async () => {
        haptic()
        const ok = await confirmSheet({
          title: 'Sign out?',
          message: 'You can sign back in with your phone or email any time.',
          confirmLabel: 'Sign out',
          danger: true,
        })
        if (ok) await api.auth.signOut()
      },
    },
    ic('logout'),
    'Sign out'
  )

  // Two columns on the web, one on a phone — where the order is set in app.css.
  body.append(
    h('div', { class: 'split__main' }, head, savedWrap, provider),
    h('div', { class: 'split__side' }, prefs, support, signOutBtn)
  )

  /* ======================================================================
     Sheets
     ====================================================================== */

  function editProfile() {
    haptic()
    const name = h('input', { class: 'input', value: profile.name || user?.name || '', placeholder: 'Your name' })
    const phone = h('input', {
      class: 'input',
      type: 'tel',
      inputmode: 'tel',
      value: profile.phone || '',
      placeholder: '077 000 0000',
    })
    const area = h(
      'select',
      { class: 'select' },
      ...AREAS.map((a) => h('option', { value: a, selected: (profile.area || state.prefs.area) === a }, a))
    )

    const s = sheet({
      title: 'Edit profile',
      body: h(
        'div',
        { class: 'stack gap-4' },
        field('Name', name),
        field('Phone', phone, 'Shared with a serviceman only after you accept their quote'),
        field('Area', area)
      ),
      actions: [
        h(
          'button',
          {
            class: 'btn btn--primary btn--block',
            onclick: async () => {
              try {
                const next = await api.profile.update({
                  name: name.value.trim() || 'Neighbour',
                  phone: phone.value.trim(),
                  area: area.value,
                })
                setPref('area', area.value)
                setState({ profile: next })
                s.close()
                toast('Profile updated', 'ok')
                navigate('/profile')
              } catch (err) {
                toast(err?.message || 'Could not save', 'err')
              }
            },
          },
          'Save changes'
        ),
      ],
    })
  }

  function chooseCurrency() {
    const wrap = h('div', { class: 'stack gap-2' })
    const draw = () =>
      wrap.replaceChildren(
        ...[
          ['LRD', 'Liberian Dollars', `Prices shown as L$ · rate L$${FX.rate} to $1`],
          ['USD', 'US Dollars', 'Prices converted from Liberian Dollars'],
        ].map(([id, title, subtitle]) =>
          optionRow({
            title,
            subtitle,
            iconName: 'money',
            hue: id === 'LRD' ? 220 : 150,
            selected: state.prefs.currency === id,
            onSelect: () => {
              setPref('currency', id)
              draw()
              toast(`Showing prices in ${id}`, 'ok')
              setTimeout(() => navigate('/profile'), 250)
            },
          })
        )
      )
    draw()
    sheet({ title: 'Currency', body: wrap })
  }

  function chooseTheme() {
    const wrap = h('div', { class: 'stack gap-2' })
    const draw = () =>
      wrap.replaceChildren(
        ...[
          ['system', matchLabel, 'Follow the system setting'],
          ['light', 'Light', 'Always light'],
          ['dark', 'Dark', 'Always dark — easier on data-saving screens'],
        ].map(([id, title, subtitle]) =>
          optionRow({
            title,
            subtitle,
            iconName: id === 'dark' ? 'moon' : 'sun',
            hue: id === 'dark' ? 260 : 42,
            selected: state.prefs.theme === id,
            onSelect: () => {
              setPref('theme', id)
              applyTheme(id)
              draw()
            },
          })
        )
      )
    draw()
    sheet({ title: 'Appearance', body: wrap })
  }

  function chooseArea() {
    const select = h(
      'select',
      { class: 'select' },
      ...AREAS.map((a) => h('option', { value: a, selected: state.prefs.area === a }, a))
    )
    const s = sheet({
      title: 'My area',
      body: h(
        'div',
        { class: 'stack gap-3' },
        h('p', { class: 'small muted' }, 'We use this to show servicemen who can reach you quickly.'),
        select
      ),
      actions: [
        h(
          'button',
          {
            class: 'btn btn--primary btn--block',
            onclick: () => {
              setPref('area', select.value)
              s.close()
              toast(`Area set to ${select.value}`, 'ok')
              navigate('/profile')
            },
          },
          'Save'
        ),
      ],
    })
  }

  function changePassword() {
    haptic()
    const current = h('input', { class: 'input', type: 'password', autocomplete: 'current-password', placeholder: 'Current password' })
    const next = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', placeholder: 'At least 8 characters' })
    const save = h('button', { class: 'btn btn--primary btn--block' }, 'Change password')

    const s = sheet({
      title: 'Change password',
      body: h('div', { class: 'stack gap-4' }, field('Current password', current), field('New password', next)),
      actions: [save],
    })

    save.addEventListener('click', async () => {
      save.disabled = true
      save.textContent = 'Saving…'
      try {
        await api.auth.changePassword(current.value, next.value)
        s.close()
        toast('Password changed', 'ok')
      } catch (err) {
        toast(err.message, 'err')
        save.disabled = false
        save.textContent = 'Change password'
      }
    })
  }

  function showInfo(title, paragraphs) {
    sheet({
      title,
      body: h('div', { class: 'stack gap-3' }, ...paragraphs.map((p) => h('p', { class: 'small muted' }, p))),
    })
  }

  function showAbout() {
    sheet({
      title: 'About FixitLIB',
      body: h(
        'div',
        { class: 'stack gap-3' },
        h('p', { class: 'small muted' }, 'FixitLIB connects households and businesses in Liberia with verified servicemen — generator technicians, electricians, plumbers, welders, solar installers and more.'),
        h(
          'div',
          { class: 'list' },
          h('div', { class: 'list__row list__row--static' },
            h('span', { class: 'stack grow' }, h('span', { class: 'small dim' }, 'Backend'),
              h('span', { class: 'strong small' }, 'Firebase — Auth, Firestore, Storage'))),
          h('div', { class: 'list__row list__row--static' },
            h('span', { class: 'stack grow' }, h('span', { class: 'small dim' }, 'Exchange rate'),
              h('span', { class: 'strong small num' }, `L$${FX.rate} to US$1 (indicative)`)))
        ),
        null
      ),
    })
  }

  return { node, destroy: () => unsubFav?.() }
}

const SAFETY_TEXT = [
  'Keep the conversation and the payment inside FixitLIB. If a job goes wrong, we can only help when there is a record of what was agreed.',
  'Check the verification badges on a profile before you accept a quote. Fully verified means ID checked, skills assessed and references followed up.',
  'Agree the price before work starts, and let someone know when a serviceman is coming to your home.',
]

const PAY_TEXT = [
  'Accept a quote and the amount is locked. Nothing is released until you mark the job completed.',
  'Pay with MTN Mobile Money, Orange Money or cash on completion — whichever you and the serviceman agreed.',
  'If the work is not done as agreed, raise it before closing the job and support will step in.',
]

const SUPPORT_TEXT = [
  'Email support@fixitlib.lr or call 077 000 0000, Monday to Saturday, 8am to 6pm.',
  'For an emergency involving safety, contact the Liberia National Police on 911 first.',
]
