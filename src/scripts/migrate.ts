/** Applies the schema. Safe to run repeatedly. */

import { migrate, isTurso } from '../db.js'

await migrate()
console.log(`Schema applied to ${isTurso() ? process.env.TURSO_DATABASE_URL : 'local.db'}`)
