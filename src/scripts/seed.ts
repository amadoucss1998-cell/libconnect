/**
 * Writes the trade categories.
 *
 * That is all this seeds. Servicemen, jobs, reviews and conversations are
 * created by real people through the app — the database ships with no
 * fabricated users in it.
 */

import { migrate, batch, isTurso } from '../db.js'

/**
 * The browser and the seeder share one list of trades. It is loaded at runtime
 * rather than imported, so `public/` stays out of the TypeScript program while
 * remaining the single source of truth.
 */
const catalogUrl = new URL('../../public/js/data/catalog.js', import.meta.url).href
const { CATEGORIES } = (await import(catalogUrl)) as { CATEGORIES: any[] }

await migrate()

await batch(
  CATEGORIES.map((c: any, position: number) => ({
    sql: `insert into categories (id, name, icon, hue, tagline, base_rate_lrd, urgent, position)
          values (?, ?, ?, ?, ?, ?, ?, ?)
          on conflict(id) do update set
            name = excluded.name, icon = excluded.icon, hue = excluded.hue,
            tagline = excluded.tagline, base_rate_lrd = excluded.base_rate_lrd,
            urgent = excluded.urgent, position = excluded.position`,
    args: [c.id, c.name, c.icon, c.hue, c.tagline ?? '', c.baseRateLRD ?? 0, c.urgent ? 1 : 0, position],
  }))
)

console.log(
  `Seeded ${CATEGORIES.length} trades into ${isTurso() ? 'Turso' : 'local.db'}.\n` +
    'Servicemen appear once real people register through the app (Profile → Register as a serviceman).'
)
