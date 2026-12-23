/**
 * The web layout switch.
 *
 * Phones get the original single-column app; from 768px up, styles/web.css
 * lays the same screens out for a computer. Layout is CSS wherever possible —
 * this query is only for the few places that load different data.
 * Keep it in step with the media queries in web.css.
 */
export const webLayout = window.matchMedia('(min-width: 768px)')
