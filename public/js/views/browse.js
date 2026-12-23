/**
 * Browse & search results, with the filter set people actually reach for:
 * trade, area, who is free now, verification, price ceiling and sort order.
 */

import { h, ic, haptic, sheet, toast, money, debounce, emptyState, optionRow, switchRow, field } from '../ui.js'
import { CATEGORIES, AREAS } from '../data/catalog.js'
import { api } from '../backend/index.js'
import { state } from '../state.js'
import { navigate } from '../router.js'
import { appbar, providerCard, providerCardSkeleton } from '../components.js'

const SORTS = [
  { id: 'rating', label: 'Top rated' },
  { id: 'fastest', label: 'Fastest reply' },
  { id: 'priceLow', label: 'Price: low to high' },
  { id: 'priceHigh', label: 'Price: high to low' },
  { id: 'jobs', label: 'Most jobs done' },
]

export default async function browseView({ query }) {
  const filters = {
    category: query.category || null,
    query: query.q || '',
    area: query.area || null,
    availableNow: query.availableNow === '1',
    verifiedOnly: query.verified === '1',
    maxRateLRD: query.maxRate ? Number(query.maxRate) : null,
    sort: query.sort || 'rating',
  }

  const node = h('div', { class: 'view--browse' })
  const results = h('div', { class: 'stack gap-3 card-grid' }, [1, 2, 3, 4].map(() => providerCardSkeleton()))
  const countLine = h('p', { class: 'small dim' }, 'Searching…')

  /* --- Search field lives in the app bar -------------------------------- */
  const input = h('input', {
    type: 'search',
    placeholder: 'Search servicemen…',
    value: filters.query,
    'aria-label': 'Search servicemen',
    enterkeyhint: 'search',
  })
  input.addEventListener(
    'input',
    debounce(() => {
      filters.query = input.value.trim()
      load()
    }, 260)
  )

  const filterBtn = h(
    'button',
    { class: 'icon-btn icon-btn--filled', 'aria-label': 'Filters', onclick: openFilters },
    ic('sliders')
  )

  const bar = appbar({
    back: true,
    leading: null,
    title: '',
    actions: [],
  })
  // Replace the title slot with the search field.
  const titleSlot = bar.querySelector('.appbar__title')
  titleSlot.replaceChildren(h('div', { class: 'searchbar', style: { height: '40px' } }, ic('search'), input))
  bar.querySelector('.appbar__inner').append(filterBtn)

  /* --- Category chips ---------------------------------------------------- */
  const chipRow = h('div', { class: 'chip-row' })
  const renderChips = () => {
    chipRow.replaceChildren(
      h(
        'button',
        {
          class: 'chip',
          'aria-pressed': String(!filters.category),
          onclick: () => {
            haptic()
            filters.category = null
            renderChips()
            load()
          },
        },
        'All trades'
      ),
      ...CATEGORIES.map((c) =>
        h(
          'button',
          {
            class: 'chip',
            'aria-pressed': String(filters.category === c.id),
            onclick: () => {
              haptic()
              filters.category = filters.category === c.id ? null : c.id
              renderChips()
              load()
            },
          },
          ic(c.icon),
          c.name
        )
      )
    )
  }
  renderChips()

  /* --- Active filter summary -------------------------------------------- */
  const activeRow = h('div', { class: 'row gap-2 wrap' })
  const renderActive = () => {
    const pills = []
    if (filters.availableNow) pills.push(['Available now', () => (filters.availableNow = false)])
    if (filters.verifiedOnly) pills.push(['Verified only', () => (filters.verifiedOnly = false)])
    if (filters.area) pills.push([filters.area, () => (filters.area = null)])
    if (filters.maxRateLRD)
      pills.push([`Under ${money(filters.maxRateLRD, state.prefs.currency)}/hr`, () => (filters.maxRateLRD = null)])
    if (filters.sort !== 'rating')
      pills.push([SORTS.find((s) => s.id === filters.sort)?.label, () => (filters.sort = 'rating')])

    activeRow.replaceChildren(
      ...pills.map(([label, clear]) =>
        h(
          'button',
          {
            class: 'chip chip--outline',
            onclick: () => {
              haptic()
              clear()
              refresh()
            },
          },
          label,
          ic('x')
        )
      )
    )
    activeRow.classList.toggle('hidden', !pills.length)
  }
  renderActive()

  const screen = h(
    'div',
    { class: 'screen' },
    chipRow,
    h('div', { class: 'mt-3 stack gap-2' }, activeRow, countLine),
    h('div', { class: 'mt-2' }, results)
  )
  // The web layout keeps the filters open beside the results and applies each
  // change as it is made; a phone uses the sheet below.
  const side = h('aside', { class: 'web-only filters', 'aria-label': 'Filters' })
  node.append(bar, side, screen)

  const loadSoon = debounce(() => load(), 200)
  const renderSide = () =>
    side.replaceChildren(
      h(
        'div',
        { class: 'row between' },
        h('h2', { class: 'h3' }, 'Filters'),
        h('button', { class: 'section__link', onclick: clearAll }, 'Clear all')
      ),
      filterFields(filters, () => {
        renderActive()
        loadSoon()
      })
    )

  function clearAll() {
    Object.assign(filters, { area: null, availableNow: false, verifiedOnly: false, maxRateLRD: null, sort: 'rating' })
    refresh()
  }

  /** After a change made outside the side panel, which then has to catch up. */
  function refresh() {
    renderActive()
    renderSide()
    load()
  }

  /* --- Filter controls ---------------------------------------------------- */
  /** Edits `draft` in place, calling `onChange` after each edit. */
  function filterFields(draft, onChange = () => {}) {
    const sortWrap = h(
      'div',
      { class: 'stack gap-2' },
      ...SORTS.map((s) =>
        optionRow({
          title: s.label,
          selected: draft.sort === s.id,
          onSelect: (btn) => {
            draft.sort = s.id
            sortWrap.querySelectorAll('.option').forEach((o) => o.setAttribute('aria-pressed', 'false'))
            btn.setAttribute('aria-pressed', 'true')
            onChange()
          },
        })
      )
    )

    const areaSelect = h(
      'select',
      { class: 'select' },
      h('option', { value: '' }, 'Anywhere in Liberia'),
      ...AREAS.map((a) => h('option', { value: a, selected: draft.area === a }, a))
    )
    areaSelect.addEventListener('change', () => {
      draft.area = areaSelect.value || null
      onChange()
    })

    const rate = h('input', {
      type: 'range',
      min: '800',
      max: '3000',
      step: '100',
      value: String(draft.maxRateLRD || 3000),
      style: { width: '100%', accentColor: 'var(--brand-600)' },
    })
    const rateLabel = h('span', { class: 'field__hint num' }, rateText(draft.maxRateLRD))
    rate.addEventListener('input', () => {
      draft.maxRateLRD = Number(rate.value) >= 3000 ? null : Number(rate.value)
      rateLabel.textContent = rateText(draft.maxRateLRD)
      onChange()
    })

    const toggles = h(
      'div',
      { class: 'list' },
      switchRow({
        title: 'Available now',
        subtitle: 'Only servicemen marked free today',
        iconName: 'bolt',
        hue: 42,
        checked: draft.availableNow,
        onChange: (v) => {
          draft.availableNow = v
          onChange()
        },
      }),
      switchRow({
        title: 'Verified only',
        subtitle: 'ID checked and skills tested',
        iconName: 'shield',
        hue: 150,
        checked: draft.verifiedOnly,
        onChange: (v) => {
          draft.verifiedOnly = v
          onChange()
        },
      })
    )

    return h(
      'div',
      { class: 'stack gap-5' },
      toggles,
      field('Area', areaSelect),
      h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Maximum hourly rate'), rate, rateLabel),
      h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Sort by'), sortWrap)
    )
  }

  /* --- Filter sheet ------------------------------------------------------ */
  function openFilters() {
    haptic()
    const draft = { ...filters }

    const s = sheet({
      title: 'Filters',
      body: filterFields(draft),
      actions: [
        h(
          'button',
          {
            class: 'btn btn--primary btn--block',
            onclick: () => {
              Object.assign(filters, draft)
              refresh()
              s.close()
            },
          },
          'Show results'
        ),
        h(
          'button',
          {
            class: 'btn btn--ghost btn--block',
            onclick: () => {
              clearAll()
              s.close()
            },
          },
          'Clear all'
        ),
      ],
    })
  }

  const rateText = (v) => (v ? `Up to ${money(v, state.prefs.currency)} per hour` : 'Any rate')

  /* --- Load -------------------------------------------------------------- */
  let seq = 0
  async function load() {
    const mine = ++seq
    countLine.textContent = 'Searching…'
    try {
      const list = await api.catalogue.providers(filters)
      if (mine !== seq) return
      countLine.textContent = list.length
        ? `${list.length} ${list.length === 1 ? 'serviceman' : 'servicemen'} found`
        : ''
      results.replaceChildren(
        ...(list.length
          ? list.map((p) => providerCard(p))
          : [
              emptyState({
                iconName: 'search',
                title: 'No one matches yet',
                text: 'Try a wider area, or clear a filter or two.',
                action: h(
                  'button',
                  {
                    class: 'btn btn--outline',
                    onclick: () => {
                      Object.assign(filters, { area: null, availableNow: false, verifiedOnly: false, maxRateLRD: null })
                      refresh()
                    },
                  },
                  'Clear filters'
                ),
              }),
            ])
      )
    } catch (err) {
      console.error(err)
      if (mine !== seq) return
      countLine.textContent = ''
      results.replaceChildren(
        emptyState({ iconName: 'wifiOff', title: 'Could not load', text: 'Check your connection and try again.' })
      )
      toast('Search failed', 'err')
    }
  }

  refresh()
  return { node }
}
