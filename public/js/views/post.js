/**
 * Post a job — a three-step flow.
 *
 * Location is captured as an area plus a landmark description rather than a
 * street address: outside a few blocks of central Monrovia, that is how people
 * actually direct a serviceman to their gate.
 */

import {
  h, ic, haptic, toast, sheet, field, optionRow, money, moneyAlt,
  photoTile, lightbox, spinnerRow,
} from '../ui.js'
import { CATEGORIES, AREAS, PAYMENT_METHODS } from '../data/catalog.js'
import { pickImages, bytes } from '../lib/image.js'
import { api } from '../backend/index.js'
import { state } from '../state.js'
import { navigate } from '../router.js'
import { appbar, categoryById } from '../components.js'

const URGENCY = [
  { id: 'now', title: 'Emergency — now', subtitle: 'Within the hour, surge rate applies', icon: 'flame', hue: 0 },
  { id: 'today', title: 'Today', subtitle: 'Any time before evening', icon: 'bolt', hue: 42 },
  { id: 'week', title: 'This week', subtitle: 'Flexible — best price', icon: 'calendar', hue: 220 },
]

export default async function postView({ query }) {
  const draft = {
    categoryId: query.category || null,
    preferredProviderId: query.provider || null,
    title: '',
    description: '',
    photos: [],
    area: state.prefs.area || 'Sinkor',
    landmark: '',
    phone: state.profile?.phone || '',
    urgency: query.urgency || 'today',
    budgetLRD: null,
    paymentMethod: 'momo-mtn',
  }

  let step = draft.categoryId ? 1 : 0
  const node = h('div', { class: 'view--narrow view--post' })
  const body = h('div', { class: 'screen' })
  const fill = h('div', { class: 'steps__fill', style: { width: '33%' } })
  const stepLabel = h('span', { class: 'tiny dim', style: { flex: 'none' } }, 'Step 1 of 3')

  const bar = appbar({
    title: 'Post a job',
    back: true,
    actions: [],
  })
  node.append(
    bar,
    h('div', { class: 'row gap-3 steps-row' },
      h('span', { class: 'steps__bar' }, fill), stepLabel),
    body
  )

  /* --- Sticky next / submit --------------------------------------------- */
  const nextBtn = h('button', { class: 'btn btn--primary btn--block btn--lg' }, 'Continue')
  const actionBar = h('div', { class: 'action-bar' }, nextBtn)
  node.append(actionBar)

  nextBtn.addEventListener('click', async () => {
    haptic()
    if (!validate()) return
    if (step < 2) {
      step++
      renderStep()
    } else {
      await submit()
    }
  })

  /* ======================================================================
     Step 0 — trade
     ====================================================================== */

  function stepTrade() {
    const grid = h('div', { class: 'stack gap-2 option-grid' })
    const draw = () =>
      grid.replaceChildren(
        ...CATEGORIES.map((c) =>
          optionRow({
            title: c.name,
            subtitle: c.tagline,
            iconName: c.icon,
            hue: c.hue,
            selected: draft.categoryId === c.id,
            onSelect: () => {
              draft.categoryId = c.id
              draw()
            },
          })
        )
      )
    draw()
    return h(
      'div',
      { class: 'stack gap-4' },
      h('h2', { class: 'h2' }, 'What kind of work?'),
      h('p', { class: 'muted small' }, 'Pick the trade closest to your job. You can describe the details next.'),
      grid
    )
  }

  /* ======================================================================
     Step 1 — details & photos
     ====================================================================== */

  function stepDetails() {
    const cat = categoryById(draft.categoryId)

    const titleInput = h('input', {
      class: 'input',
      placeholder: 'e.g. Generator cutting off under load',
      value: draft.title,
      maxlength: '80',
    })
    titleInput.addEventListener('input', () => (draft.title = titleInput.value))

    const descInput = h('textarea', {
      class: 'textarea',
      placeholder: 'What is happening? How long has it been like this? Any make or model?',
      value: draft.description,
      maxlength: '900',
    })
    descInput.addEventListener('input', () => (draft.description = descInput.value))

    /* Photos ------------------------------------------------------------- */
    const photoGrid = h('div', { class: 'photo-grid' })
    const savingsLine = h('span', { class: 'field__hint' })

    const drawPhotos = () => {
      photoGrid.replaceChildren(
        ...draft.photos.map((p, i) =>
          photoTile({
            url: p.url,
            hue: cat?.hue ?? 220,
            onClick: () => lightbox(p.url),
            onRemove: () => {
              draft.photos.splice(i, 1)
              drawPhotos()
            },
          })
        ),
        draft.photos.length < 6
          ? h(
              'button',
              { type: 'button', class: 'uploader', onclick: addPhotos },
              ic('camera'),
              h('span', {}, 'Add photo')
            )
          : null
      )
      const saved = draft.photos.reduce((n, p) => n + (p.originalSize - p.size), 0)
      savingsLine.textContent = draft.photos.length
        ? `${draft.photos.length} of 6 · compressed, saving ${bytes(Math.max(0, saved))} of data`
        : 'Photos help a serviceman arrive with the right parts.'
    }

    async function addPhotos() {
      haptic()
      const files = await pickImages({ multiple: true })
      if (!files.length) return
      const busy = spinnerRow('Preparing photos…')
      photoGrid.append(busy)
      for (const file of files.slice(0, 6 - draft.photos.length)) {
        try {
          const url = await api.photos.upload(file, { folder: 'jobs' })
          draft.photos.push({
            url,
            originalSize: file.size,
            size: Math.round(file.size * 0.25), // post-compression estimate for the hint
          })
        } catch (err) {
          console.error(err)
          toast('That photo could not be added', 'err')
        }
      }
      busy.remove()
      drawPhotos()
    }

    drawPhotos()

    return h(
      'div',
      { class: 'stack gap-5' },
      h(
        'div',
        { class: 'row gap-3' },
        h('span', { class: 'row-icon', style: { '--hue': cat?.hue ?? 220 } }, ic(cat?.icon || 'clipboard')),
        h(
          'div',
          { class: 'stack grow' },
          h('span', { class: 'strong' }, cat?.name || 'Job'),
          h('span', { class: 'small dim' }, cat?.tagline || '')
        ),
        h(
          'button',
          {
            class: 'btn btn--sm btn--ghost',
            onclick: () => {
              step = 0
              renderStep()
            },
          },
          'Change'
        )
      ),
      field('Job title', titleInput, 'A short line the serviceman sees first'),
      field('Describe the problem', descInput),
      h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Photos'), photoGrid, savingsLine)
    )
  }

  /* ======================================================================
     Step 2 — where, when, price
     ====================================================================== */

  function stepLogistics() {
    const areaSelect = h(
      'select',
      { class: 'select' },
      ...AREAS.map((a) => h('option', { value: a, selected: draft.area === a }, a))
    )
    areaSelect.addEventListener('change', () => (draft.area = areaSelect.value))

    const landmark = h('textarea', {
      class: 'textarea',
      style: { minHeight: '84px' },
      placeholder: 'e.g. Behind ELWA Junction, blue gate opposite the pharmacy — ask for Ma Musu',
      value: draft.landmark,
    })
    landmark.addEventListener('input', () => (draft.landmark = landmark.value))

    const phone = h('input', {
      class: 'input',
      type: 'tel',
      inputmode: 'tel',
      placeholder: '077 000 0000',
      value: draft.phone,
    })
    phone.addEventListener('input', () => (draft.phone = phone.value))

    const urgencyWrap = h('div', { class: 'stack gap-2 option-grid' })
    const drawUrgency = () =>
      urgencyWrap.replaceChildren(
        ...URGENCY.map((u) =>
          optionRow({
            title: u.title,
            subtitle: u.subtitle,
            iconName: u.icon,
            hue: u.hue,
            selected: draft.urgency === u.id,
            onSelect: () => {
              draft.urgency = u.id
              drawUrgency()
            },
          })
        )
      )
    drawUrgency()

    const cur = state.prefs.currency
    const budget = h('input', {
      class: 'input',
      type: 'number',
      inputmode: 'numeric',
      min: '0',
      step: '100',
      placeholder: cur === 'USD' ? 'Amount in USD' : 'Amount in Liberian Dollars',
      value: draft.budgetLRD ? String(cur === 'USD' ? Math.round(draft.budgetLRD / 192) : draft.budgetLRD) : '',
    })
    const budgetHint = h('span', { class: 'field__hint' }, 'Optional — servicemen will quote against it')
    budget.addEventListener('input', () => {
      const raw = Number(budget.value)
      draft.budgetLRD = raw > 0 ? (cur === 'USD' ? Math.round(raw * 192) : raw) : null
      budgetHint.textContent = draft.budgetLRD
        ? `${money(draft.budgetLRD, cur)} · about ${moneyAlt(draft.budgetLRD, cur)}`
        : 'Optional — servicemen will quote against it'
    })

    const payWrap = h('div', { class: 'stack gap-2 option-grid' })
    const drawPay = () =>
      payWrap.replaceChildren(
        ...PAYMENT_METHODS.map((p) =>
          optionRow({
            title: p.name,
            iconName: p.id === 'cash' ? 'money' : 'wallet',
            hue: p.hue,
            selected: draft.paymentMethod === p.id,
            onSelect: () => {
              draft.paymentMethod = p.id
              drawPay()
            },
          })
        )
      )
    drawPay()

    return h(
      'div',
      { class: 'stack gap-5' },
      h('h2', { class: 'h2' }, 'Where and when'),
      field('Area', areaSelect),
      field('Directions to the place', landmark, 'Landmarks work better than an address here'),
      field('Phone number', phone, 'Shared only with the serviceman you accept'),
      h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'How soon?'), urgencyWrap),
      h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Your budget'), budget, budgetHint),
      h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Payment method'), payWrap)
    )
  }

  /* ======================================================================
     Flow
     ====================================================================== */

  function validate() {
    if (step === 0 && !draft.categoryId) {
      toast('Pick a trade to continue', 'err')
      return false
    }
    if (step === 1) {
      if (draft.title.trim().length < 5) {
        toast('Give the job a short title', 'err')
        return false
      }
      if (draft.description.trim().length < 12) {
        toast('Describe the problem so people can quote', 'err')
        return false
      }
    }
    if (step === 2 && draft.landmark.trim().length < 6) {
      toast('Add directions so the serviceman can find you', 'err')
      return false
    }
    return true
  }

  function renderStep() {
    const views = [stepTrade, stepDetails, stepLogistics]
    body.replaceChildren(views[step]())
    fill.style.width = `${((step + 1) / 3) * 100}%`
    stepLabel.textContent = `Step ${step + 1} of 3`
    nextBtn.replaceChildren(
      ...(step === 2 ? [ic('check'), document.createTextNode('Post job & get quotes')] : [document.createTextNode('Continue')])
    )
    window.scrollTo({ top: 0 })
  }

  async function submit() {
    nextBtn.disabled = true
    nextBtn.replaceChildren(document.createTextNode('Posting…'))
    try {
      const job = await api.jobs.create({
        categoryId: draft.categoryId,
        title: draft.title.trim(),
        description: draft.description.trim(),
        photos: draft.photos.map((p) => p.url),
        area: draft.area,
        landmark: draft.landmark.trim(),
        phone: draft.phone.trim(),
        urgency: draft.urgency,
        budgetLRD: draft.budgetLRD,
        paymentMethod: draft.paymentMethod,
        preferredProviderId: draft.preferredProviderId,
      })
      haptic(20)
      toast('Job posted — quotes are on the way', 'ok')
      navigate(`/job/${job.id}`, { replace: true })
    } catch (err) {
      console.error(err)
      toast(err?.message || 'Could not post the job', 'err')
      nextBtn.disabled = false
      nextBtn.replaceChildren(ic('check'), document.createTextNode('Post job & get quotes'))
    }
  }

  renderStep()
  return { node, destroy: () => actionBar.remove() }
}
