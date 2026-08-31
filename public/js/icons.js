/**
 * Inline icon set — stroke-based, 24px grid, inherits `currentColor`.
 * Kept local rather than pulled from a CDN so the app still renders on a
 * bad connection (and inside the PWA cache).
 */

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  clipboard:
    '<path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1Z"/><path d="M8 6H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-2"/><path d="M9 12h6M9 16h4"/>',
  chat: '<path d="M21 12a8 8 0 0 1-8 8H4l1.6-3.2A8 8 0 1 1 21 12Z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  users:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6"/><path d="M17.5 14.5A6.5 6.5 0 0 1 21.5 20"/>',
  star: '<path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.8l5.9-.9z"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.8 2.8L16 9.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevronRight: '<path d="m9 5 7 7-7 7"/>',
  chevronLeft: '<path d="m15 5-7 7 7 7"/>',
  chevronDown: '<path d="m5 9 7 7 7-7"/>',
  arrowLeft: '<path d="M20 12H4"/><path d="m10 6-6 6 6 6"/>',
  arrowRight: '<path d="M4 12h16"/><path d="m14 6 6 6-6 6"/>',
  arrowUp: '<path d="M12 20V4"/><path d="m6 10 6-6 6 6"/>',

  /* Trades */
  bolt: '<path d="M13.5 2 4 14h7l-.5 8L20 10h-7z"/>',
  plug: '<path d="M9 3v6M15 3v6"/><path d="M6 9h12v2a6 6 0 0 1-6 6 6 6 0 0 1-6-6z"/><path d="M12 17v4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
  droplet: '<path d="M12 3s6 6.2 6 10.2A6 6 0 0 1 6 13.2C6 9.2 12 3 12 3Z"/>',
  snow: '<path d="M12 2v20M4.2 6.5l15.6 9M19.8 6.5l-15.6 9"/><path d="m9 4 3 2 3-2M9 20l3-2 3 2"/>',
  hammer: '<path d="m14 6 4-4 4 4-4 4z"/><path d="m15.5 7.5-9 9"/><path d="M8 15 3.5 19.5a2.1 2.1 0 0 0 3 3L11 18z"/>',
  sparks: '<path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><path d="m5.6 5.6 3.2 3.2M15.2 15.2l3.2 3.2M18.4 5.6l-3.2 3.2M8.8 15.2l-3.2 3.2"/>',
  brick: '<rect x="3" y="5" width="18" height="6" rx="1"/><rect x="3" y="13" width="18" height="6" rx="1"/><path d="M9 5v6M15 13v6"/>',
  roller: '<rect x="4" y="3" width="14" height="6" rx="1.5"/><path d="M18 6h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-8a1 1 0 0 0-1 1v2"/><rect x="9.5" y="15" width="5" height="6" rx="1.5"/>',
  spray: '<path d="M9 8h6a2 2 0 0 1 2 2v10a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V10a2 2 0 0 1 2-2Z"/><path d="M9 8V4h4"/><path d="M18 4h.01M21 6h.01M18 8h.01M21 10h.01"/>',
  bug: '<path d="M8 8a4 4 0 0 1 8 0"/><rect x="6" y="8" width="12" height="11" rx="6"/><path d="M2 12h4M18 12h4M4 7l2.5 2M20 7l-2.5 2M4 18l2.5-2M20 18l-2.5-2"/>',
  car: '<path d="M4 16v3M20 16v3"/><path d="M3 16v-3.2a2 2 0 0 1 .3-1L5.6 8a2 2 0 0 1 1.7-1h9.4a2 2 0 0 1 1.7 1l2.3 3.8a2 2 0 0 1 .3 1V16z"/><path d="M6.5 13h.01M17.5 13h.01"/>',
  phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>',
  truck: '<path d="M3 6h10v11H3z"/><path d="M13 9h4l4 3.5V17h-8z"/><circle cx="7" cy="18.5" r="2"/><circle cx="17" cy="18.5" r="2"/>',

  /* Trust & meta */
  shield: '<path d="M12 2.8 20 6v6c0 4.6-3.3 8-8 9.4C7.3 20 4 16.6 4 12V6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
  badge: '<path d="m12 2.5 2.4 1.8 3 .1.9 2.8 2.4 1.8-1 2.8 1 2.8-2.4 1.8-.9 2.8-3 .1L12 21.5l-2.4-1.8-3-.1-.9-2.8L3.3 15l1-2.8-1-2.8 2.4-1.8.9-2.8 3-.1z"/><path d="m9.2 12 1.9 1.9 3.7-3.9"/>',
  mapPin: '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.2 2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  image: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="8.5" cy="10" r="1.7"/><path d="m4 17 5-5 4.5 4.5L16 14l4 4"/>',
  send: '<path d="M21 3 10.5 13.5"/><path d="M21 3 14.5 21l-4-7.5L3 9.5z"/>',
  wallet: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18v3"/><rect x="3" y="7.5" width="18" height="12.5" rx="2.5"/><path d="M16.5 13.8h.01"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.01M18 12h.01"/>',
  alert: '<path d="M12 3.5 21 19H3z"/><path d="M12 9.5v4M12 16.5h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="M6 7v13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7"/><path d="M10 11v6M14 11v6"/>',
  edit: '<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z"/><path d="m15 6 3 3"/>',
  logout: '<path d="M15 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h9"/><path d="M18 12H9"/><path d="m15 8 4 4-4 4"/>',
  bell: '<path d="M6 10a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 14 6 10Z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3.5 9.5h17M3.5 14.5h17"/><path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>',
  wifiOff: '<path d="m3 3 18 18"/><path d="M9.5 16.5a3.5 3.5 0 0 1 5 0"/><path d="M6 13.2a8 8 0 0 1 3-1.9M18 13.2a8 8 0 0 0-6.6-2.1"/><path d="M2.5 9.5a13 13 0 0 1 4.2-2.6M21.5 9.5a13 13 0 0 0-9.6-3.4"/><path d="M12 20h.01"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  heart: '<path d="M12 20s-7-4.4-7-9.4A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7 2.6C19 15.6 12 20 12 20Z"/>',
  share: '<circle cx="17" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="18.5" r="2.5"/><path d="m8.3 10.8 6.4-3.6M8.3 13.2l6.4 3.6"/>',
  phoneCall:
    '<path d="M6 3.5h3l1.5 4-2 1.5a12 12 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4 5.7 2 2 0 0 1 6 3.5Z"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-.7 4.5"/><path d="M20 4.5V11h-6.5"/>',
  lock: '<rect x="4.5" y="10" width="15" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  award: '<circle cx="12" cy="9" r="5.5"/><path d="m8.5 13.5-1.5 8 5-2.5 5 2.5-1.5-8"/>',
  trending: '<path d="m3 16 5.5-5.5 3.5 3.5L21 5"/><path d="M15 5h6v6"/>',
  flame: '<path d="M12 22a6 6 0 0 0 6-6c0-4-4-5.5-4-9 0 0-3 1.5-3 5 0 1.4-1 2-1.6 1.2A3.6 3.6 0 0 1 8.8 11 7.4 7.4 0 0 0 6 16a6 6 0 0 0 6 6Z"/>',
  google: '', // rendered separately — it is the only multi-colour mark
  filter: '<path d="M3 5.5h18l-7 8v6l-4-2v-4z"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 5.5v-1a1 1 0 0 0-1-1h-10a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h1"/>',
  gift: '<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M4.5 13v7a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-7M12 9v12"/><path d="M12 9S10.5 3.5 8 4.5 9.5 9 12 9Zm0 0s1.5-5.5 4-4.5S14.5 9 12 9Z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  headset:
    '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 13h2.5a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM20 13h-2.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1H19a1 1 0 0 0 1-1z"/><path d="M18 19v.5a2.5 2.5 0 0 1-2.5 2.5H13"/>',
}

/** Google's mark keeps its own colours; it must not inherit currentColor. */
const GOOGLE_MARK = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
  <path fill="#4285F4" d="M21.6 12.23c0-.7-.06-1.4-.18-2.06H12v3.9h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.74 2.98-4.3 2.98-7.36Z"/>
  <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.24-2.5c-.9.6-2.04.96-3.38.96-2.6 0-4.8-1.75-5.6-4.11H3.06v2.58A10 10 0 0 0 12 22Z"/>
  <path fill="#FBBC05" d="M6.4 13.93a6 6 0 0 1 0-3.85V7.5H3.06a10 10 0 0 0 0 9l3.34-2.57Z"/>
  <path fill="#EA4335" d="M12 5.98c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 2.98 14.7 2 12 2a10 10 0 0 0-8.94 5.5L6.4 10.07C7.2 7.72 9.4 5.98 12 5.98Z"/>
</svg>`

/**
 * Returns an icon as an SVG string.
 * @param {string} name key in the set
 * @param {{size?: number, fill?: boolean, cls?: string}} [opts]
 */
export function icon(name, opts = {}) {
  if (name === 'google') return GOOGLE_MARK
  const d = P[name]
  if (!d) return ''
  const { size, fill = false, cls = '' } = opts
  const dim = size ? ` width="${size}" height="${size}"` : ''
  return `<svg viewBox="0 0 24 24"${dim} class="ico ${cls}" fill="${fill ? 'currentColor' : 'none'}"
    stroke="${fill ? 'none' : 'currentColor'}" stroke-width="1.9" stroke-linecap="round"
    stroke-linejoin="round" aria-hidden="true">${d}</svg>`
}

export const ICON_NAMES = Object.keys(P)
