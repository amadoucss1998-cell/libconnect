/** Local development entry point. On Vercel, api/index.ts is used instead. */

import app from './app.ts'

const port = Number(process.env.PORT) || 3000

app.listen(port, () => {
  const db = process.env.TURSO_DATABASE_URL ? 'Turso' : 'local.db (no TURSO_DATABASE_URL set)'
  console.log(`FixitLIB on http://localhost:${port} — database: ${db}`)
})
