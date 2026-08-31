/**
 * Writes the trade categories.
 *
 * That is all this seeds. Servicemen, jobs, reviews and conversations are
 * created by real people through the app — the database ships with no
 * fabricated users in it.
 */

import { migrate, batch, isTurso } from '../db.ts'
import { CATEGORIES } from '../../public/js/data/catalog.js'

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
