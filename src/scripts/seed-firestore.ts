/**
 * Seeds the trades into Firestore.
 *
 * Run once after creating the project:
 *   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run seed
 *
 * This writes the category taxonomy and nothing else. Servicemen, reviews and
 * conversations are created by real users through the app — the database ships
 * empty of people on purpose.
 *
 * Safe to re-run: every document is written by a stable id, so this updates
 * rather than duplicates.
 */

// The browser and the seeder share one source of truth for the trades.
import { CATEGORIES } from '../../public/js/data/catalog.js'

type AnyRecord = Record<string, unknown>

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  const hasAdc = !!process.env.GOOGLE_APPLICATION_CREDENTIALS
  // The emulator accepts anything; credentials are only needed for a real project.
  const emulated = !!process.env.FIRESTORE_EMULATOR_HOST

  if (!raw && !hasAdc && !emulated) {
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
        emulated && !raw && !hasAdc
          ? { projectId: process.env.FIREBASE_PROJECT_ID || 'demo-fixitlib' }
          : raw
            ? { credential: appMod.cert(JSON.parse(raw)) }
            : { credential: appMod.applicationDefault() }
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

  console.log(
    'Done. The trades are live.\n' +
      'Servicemen appear once real people register through the app ' +
      '(Profile → Register as a serviceman).'
  )
}

main().catch((err) => {
  console.error('Seeding failed:', err)
  process.exit(1)
})
