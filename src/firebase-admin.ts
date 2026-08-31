/**
 * Firebase Admin, loaded lazily.
 *
 * The app runs fine without it — every admin-only endpoint reports 503 instead
 * of crashing the process — so a fresh clone with no service account still
 * starts. Credentials come from either GOOGLE_APPLICATION_CREDENTIALS (a file
 * path, the usual local setup) or FIREBASE_SERVICE_ACCOUNT (the JSON itself,
 * which is how you pass it to Vercel).
 */

type DecodedToken = {
  uid: string
  email?: string
  name?: string
  firebase?: { sign_in_provider?: string }
}

let adminPromise: Promise<any | null> | null = null

async function getAdmin(): Promise<any | null> {
  adminPromise ??= (async () => {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT
    const hasAdc = !!process.env.GOOGLE_APPLICATION_CREDENTIALS
    if (!raw && !hasAdc) return null

    try {
      const appMod = await import('firebase-admin/app')
      const authMod = await import('firebase-admin/auth')

      const existing = appMod.getApps()
      const instance = existing.length
        ? existing[0]!
        : appMod.initializeApp(
            raw
              ? { credential: appMod.cert(JSON.parse(raw)) }
              : { credential: appMod.applicationDefault() }
          )

      return { auth: authMod.getAuth(instance) }
    } catch (err) {
      console.warn('[firebase-admin] unavailable:', (err as Error).message)
      return null
    }
  })()

  return adminPromise
}

/** Returns the decoded token, or null when Admin is not configured. */
export async function verifyIdToken(token: string): Promise<DecodedToken | null> {
  const admin = await getAdmin()
  if (!admin) return null
  return admin.auth.verifyIdToken(token) as Promise<DecodedToken>
}

export async function isAdminConfigured(): Promise<boolean> {
  return (await getAdmin()) !== null
}
