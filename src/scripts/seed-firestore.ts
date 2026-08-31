/**
 * Seeds the catalogue into Firestore: categories, providers and reviews.
 *
 * Run once after creating the project:
 *   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run seed
 *
 * Safe to re-run — every document is written by a stable id, so this updates
 * rather than duplicates. It never touches users, jobs or messages.
 */

// The browser and the seeder share one source of truth for the catalogue.
import { CATEGORIES, PROVIDERS, REVIEWS } from '../../public/js/data/seed.js'

type AnyRecord = Record<string, unknown>

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  const hasAdc = !!process.env.GOOGLE_APPLICATION_CREDENTIALS

  if (!raw && !hasAdc) {
    console.error(
      'No credentials found.\n' +
        'Set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON path, or\n' +
        'put the JSON itself in FIREBASE_SERVICE_ACCOUNT, then run again.'
    )
    process.exit(1)
  }

  const appMod = await import('firebase-admin/app')
  const storeMod = await import('firebase-admin/firestore')

  const app = appMod.getApps().length
    ? appMod.getApps()[0]!
    : appMod.initializeApp(
        raw ? { credential: appMod.cert(JSON.parse(raw)) } : { credential: appMod.applicationDefault() }
      )

  const db = storeMod.getFirestore(app)

  /** Firestore caps a batch at 500 writes; the catalogue is far smaller, but
   *  chunking keeps this correct if the seed data grows. */
  async function writeAll(collection: string, docs: AnyRecord[], idKey = 'id') {
    for (let i = 0; i < docs.length; i += 400) {
      const batch = db.batch()
      for (const doc of docs.slice(i, i + 400)) {
        const id = String(doc[idKey])
        batch.set(db.collection(collection).doc(id), doc, { merge: true })
      }
      await batch.commit()
    }
    console.log(`  ${collection}: ${docs.length} documents`)
  }

  console.log(`Seeding project ${process.env.FIREBASE_PROJECT_ID || '(from credentials)'}…`)

  await writeAll(
    'categories',
    CATEGORIES.map((c: AnyRecord, order: number) => ({ ...c, order }))
  )
  await writeAll('providers', PROVIDERS as AnyRecord[])
  await writeAll('reviews', REVIEWS as AnyRecord[])

  console.log('Done. The catalogue is live; jobs and messages are created by the app.')
}

main().catch((err) => {
  console.error('Seeding failed:', err)
  process.exit(1)
})
