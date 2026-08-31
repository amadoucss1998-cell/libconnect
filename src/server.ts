/** Local development entry point. On Vercel, api/index.ts is used instead. */

import app from './app.ts'

const port = Number(process.env.PORT) || 3000

app.listen(port, () => {
  const mode = process.env.FIREBASE_API_KEY ? 'Firebase' : 'demo (no Firebase config)'
  console.log(`FixitLIB running on http://localhost:${port} — backend: ${mode}`)
})
