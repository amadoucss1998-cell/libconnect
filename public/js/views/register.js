/**
 * Register as a serviceman.
 *
 * Writes a real provider listing keyed by the signed-in user's uid, which is
 * what makes them findable in browse and reachable in chat. Rating, jobs done
 * and verification are not in this form — the rules reject them, because a
 * serviceman must not be able to award themselves a badge.
 */

import { h, ic, haptic, toast, field, money, moneyAlt } from '../ui.js'
import { CATEGORIES, AREAS, COUNTIES, LANGUAGES, PAYMENT_METHODS } from '../data/catalog.js'
import { api } from '../backend/index.js'
import { state } from '../state.js'
import { navigate } from '../router.js'
import { appbar } from '../components.js'

export default async function registerView() {
  const existing = await api.providers.mine().catch(() => null)

  const draft = {
    name: existing?.name || state.profile?.name || state.user?.name || '',
    headline: existing?.headline || '',
    bio: existing?.bio || '',
    categories: existing?.categories || [],
    skills: (existing?.skills || []).join(', '),
    languages: existing?.languages || ['English'],
    payments: existing?.payments || ['momo-mtn', 'cash'],
    area: existing?.area || state.prefs.area,
    county: existing?.county || 'Montserrado',
    hourlyRateLRD: existing?.hourlyRateLRD || '',
    yearsExperience: existing?.yearsExperience || '',
    phone: existing?.phone || state.profile?.phone || '',
  }

  const node = h('div', { class: 'view--narrow' })
  const body = h('div', { class: 'screen stack gap-5' })
  node.append(appbar({ title: existing ? 'Edit my listing' : 'Register as a serviceman', back: true }), body)

  /* --- Text fields -------------------------------------------------------- */
  const bind = (el, key) => {
    el.addEventListener('input', () => (draft[key] = el.value))
    return el
  }

  const name = bind(h('input', { class: 'input', value: draft.name, placeholder: 'Your full name' }), 'name')
  const headline = bind(
    h('input', {
      class: 'input',
      value: draft.headline,
      maxlength: '70',
      placeholder: 'e.g. Generator technician — Perkins specialist',
    }),
    'headline'
  )
  const bio = bind(
    h('textarea', {
      class: 'textarea',
      value: draft.bio,
      maxlength: '600',
      placeholder: 'What you do, what you bring with you, how you work.',
    }),
    'bio'
  )
  const skills = bind(
    h('input', { class: 'input', value: draft.skills, placeholder: 'Rewinding, AVR replacement, Load testing' }),
    'skills'
  )
  const phone = bind(
    h('input', { class: 'input', type: 'tel', inputmode: 'tel', value: draft.phone, placeholder: '077 000 0000' }),
    'phone'
  )
  const years = bind(
    h('input', { class: 'input', type: 'number', inputmode: 'numeric', min: '0', max: '60', value: draft.yearsExperience, placeholder: 'Years' }),
    'yearsExperience'
  )

  /* --- Rate, shown in both currencies ------------------------------------- */
  const cur = state.prefs.currency
  const rate = h('input', {
    class: 'input',
    type: 'number',
    inputmode: 'numeric',
    min: '0',
    step: '100',
    value: draft.hourlyRateLRD,
    placeholder: 'Liberian Dollars per hour',
  })
  const rateHint = h('span', { class: 'field__hint' }, 'Customers see this before they message you')
  rate.addEventListener('input', () => {
    draft.hourlyRateLRD = rate.value
    const v = Number(rate.value)
    rateHint.textContent = v > 0 ? `${money(v, cur)} · about ${moneyAlt(v, cur)} per hour` : 'Customers see this before they message you'
  })

  /* --- Selects ------------------------------------------------------------ */
  const area = h('select', { class: 'select' }, ...AREAS.map((a) => h('option', { value: a, selected: draft.area === a }, a)))
  area.addEventListener('change', () => (draft.area = area.value))

  const county = h('select', { class: 'select' }, ...COUNTIES.map((c) => h('option', { value: c, selected: draft.county === c }, c)))
  county.addEventListener('change', () => (draft.county = county.value))

  /* --- Multi-select chip groups ------------------------------------------- */
  const chipGroup = (items, selected, { max = Infinity, getId = (i) => i.id, getLabel = (i) => i.name } = {}) => {
    const wrap = h('div', { class: 'row gap-2 wrap' })
    const draw = () =>
      wrap.replaceChildren(
        ...items.map((item) => {
          const id = getId(item)
          const on = selected.includes(id)
          return h(
            'button',
            {
              type: 'button',
              class: 'chip',
              'aria-pressed': String(on),
              onclick: () => {
                haptic()
                const i = selected.indexOf(id)
                if (i >= 0) selected.splice(i, 1)
                else if (selected.length < max) selected.push(id)
                else toast(`Pick up to ${max}`, 'err')
                draw()
              },
            },
            item.icon ? ic(item.icon) : null,
            getLabel(item)
          )
        })
      )
    draw()
    return wrap
  }

  // Firestore's `in` query caps at 10 values, and the job feed filters on
  // exactly this list — so the cap here is a real constraint, not a style rule.
  const trades = chipGroup(CATEGORIES, draft.categories, { max: 10 })
  const langs = chipGroup(
    LANGUAGES.map((l) => ({ id: l, name: l })),
    draft.languages
  )
  const pays = chipGroup(PAYMENT_METHODS, draft.payments)

  /* --- Submit -------------------------------------------------------------- */
  const submit = h(
    'button',
    { class: 'btn btn--primary btn--block btn--lg' },
    ic('check'),
    existing ? 'Save changes' : 'Publish my listing'
  )

  submit.addEventListener('click', async () => {
    haptic()
    if (draft.name.trim().length < 3) return toast('Enter your full name', 'err')
    if (draft.headline.trim().length < 8) return toast('Add a short headline', 'err')
    if (!draft.categories.length) return toast('Pick at least one trade', 'err')
    if (!(Number(draft.hourlyRateLRD) > 0)) return toast('Set your hourly rate', 'err')
    if (draft.phone.trim().length < 7) return toast('Add a phone number', 'err')

    submit.disabled = true
    submit.replaceChildren(document.createTextNode('Publishing…'))
    try {
      await api.providers.save({
        ...draft,
        skills: draft.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      })
      await api.profile.update({ phone: draft.phone.trim(), area: draft.area })
      haptic(24)
      toast(existing ? 'Listing updated' : 'You are live on FixitLIB', 'ok')
      navigate('/work', { replace: true })
    } catch (err) {
      console.error(err)
      toast(err?.message || 'Could not save your listing', 'err')
      submit.disabled = false
      submit.replaceChildren(ic('check'), document.createTextNode(existing ? 'Save changes' : 'Publish my listing'))
    }
  })

  body.append(
    existing
      ? null
      : h(
          'div',
          { class: 'hero', style: { padding: 'var(--s-5)' } },
          h('p', { class: 'hero__eyebrow' }, 'Earn on FixitLIB'),
          h('h1', { class: 'hero__title mt-1' }, 'List your trade'),
          h('p', { class: 'hero__sub mt-2' }, 'Customers in your area will see you and send you jobs. It is free to list.')
        ),
    field('Your name', name),
    field('Headline', headline, 'One line — the first thing a customer reads'),
    h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Trades you work in'), trades),
    field('Hourly rate', rate, null),
    rateHint,
    h('div', { class: 'row gap-3' }, h('div', { class: 'grow' }, field('Area', area)), h('div', { class: 'grow' }, field('County', county))),
    field('Years of experience', years),
    field('Phone number', phone, 'Shared with a customer once they accept your quote'),
    field('Skills', skills, 'Separate with commas'),
    h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Languages you speak'), langs),
    h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Payments you accept'), pays),
    field('About your work', bio),
    h(
      'div',
      { class: 'banner banner--info', style: { borderRadius: 'var(--r-lg)' } },
      ic('info'),
      h('span', {}, 'New listings start unverified. FixitLIB checks ID and skills separately — you cannot set those yourself.')
    ),
    submit
  )

  return { node }
}
