# FixitLIB

**Find a serviceman you can trust — anywhere in Liberia.**

FixitLIB connects households and businesses with verified servicemen: generator
technicians, electricians, plumbers, welders, solar installers, masons, AC
engineers and more. Post a job, compare quotes, chat and share photos before
anyone leaves their shop, agree the price, then pay by Mobile Money or cash.

A mobile-first web app (installable as a PWA) on a Firebase backend — Google
sign-in, realtime Firestore messaging and Cloud Storage photo sharing.

---

## Built for Liberia

The decisions that make this a Liberian app rather than a translated one:

| Decision | Why |
| --- | --- |
| **Landmark directions, not street addresses** | Outside a few blocks of central Monrovia, "behind ELWA Junction, blue gate opposite the pharmacy" is how you actually get a serviceman to your gate. The job form asks for that, not a house number. |
| **LRD and USD side by side** | Both currencies circulate. Every price is stored in Liberian Dollars and shown in whichever the user prefers, with the other underneath. The rate is configurable (`FIXITLIB_FX_RATE`). |
| **Generators and solar are first-class trades** | Grid power is unreliable, so generator repair, solar and inverter work lead the catalogue rather than sitting under "other". |
| **MTN Mobile Money, Orange Money, cash** | The payment methods people have, in that order. |
| **Photos compressed on the device** | A 4MB phone photo is real money on a data bundle and fails on a weak signal. Every upload is resized and re-encoded in the browser first. |
| **Lite mode + offline shell** | A service worker caches the app shell so it opens with no signal, Firestore keeps an offline cache, and Lite mode holds photos back until tapped. |
| **Welding, burglar-proof, zinc roofing, pehn-pehn repair** | The catalogue names the work as it is named here. |
| **Trade languages listed on profiles** | English, Kolokwa, Bassa, Kpelle, Mandingo, Vai, Gio, Lorma — so you can find someone you can talk to. |

Coverage in the seed data spans Monrovia (Sinkor, Paynesville, Congo Town, Red
Light, Bushrod Island, Gardnersville and more) plus Kakata, Buchanan, Gbarnga
and Ganta.

---

## Features

**For customers**
- Google sign-in, or look around as a guest first
- Browse 16 trades; filter by area, availability, verification, price ceiling; sort by rating, speed, price or jobs done
- Serviceman profiles: verification tiers, ratings and reviews, work photos, skills, languages, accepted payment methods
- Post a job in three steps — trade, description with photos, then where/when/budget/payment
- Receive and compare quotes, accept one, and watch the job move through posted → assigned → in progress → completed
- Realtime chat with photo sharing
- Rate the work at completion
- Saved servicemen, emergency call-outs, LRD/USD toggle, light/dark/system themes

**Under the hood**
- Firebase Auth (Google + anonymous), Firestore realtime subscriptions, Cloud Storage
- Security rules that keep the catalogue public, personal data private, and verification/ratings server-controlled
- Optimistic sends: a message appears immediately, greyed, until the server timestamp lands
- Installable PWA with an offline shell and app shortcuts
- **Demo mode**: with no Firebase project configured the app runs entirely on-device, so a fresh clone is usable in one command

---

## Running it

```bash
npm install
npm run dev          # http://localhost:3000
```

With no `.env` this starts in **demo mode** — local storage stands in for
Firebase, seeded servicemen and conversations are already there, and posted jobs
attract simulated quotes. Everything except real Google sign-in works.

### Connecting Firebase

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. **Authentication** → Sign-in method → enable **Google** (and **Anonymous** for the guest option).
3. **Firestore Database** → create in production mode.
4. **Storage** → get started.
5. Add a **Web app** and copy its config into `.env`:

   ```bash
   cp .env.example .env
   # fill in FIREBASE_API_KEY, FIREBASE_PROJECT_ID, …
   ```

6. Publish the rules and indexes:

   ```bash
   cp .firebaserc.example .firebaserc   # then set your project id
   npm run deploy:rules
   ```

7. Seed the catalogue (needs a service account — see `.env.example`):

   ```bash
   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run seed
   ```

8. Restart. `/api/health` should now report `"mode": "firebase"`.

Add your deployed domain under **Authentication → Settings → Authorized
domains**, or Google sign-in will be rejected in production.

### Emulators

```bash
npm run emulators    # auth :9099, firestore :8080, storage :9199, UI :4000
```

---

## Deploying to Vercel

The repo is configured for it: `vercel.json` sets the build, the static root,
the function region, caching and security headers; `api/index.ts` is the
serverless entry that hands Vercel the same Express app.

```bash
npm i -g vercel
vercel link          # first time only
vercel --prod
```

Static files are served from `public/` by Vercel's CDN. Only `/api/*` is
rewritten to the function, so the app itself never pays for a cold start.

### 1. Environment variables

In **Project → Settings → Environment Variables**, add the six web-config
values from `.env.example` (Production, Preview and Development):

| Variable | Where it comes from |
| --- | --- |
| `FIREBASE_API_KEY` | Firebase console → Project settings → Your apps → Web app |
| `FIREBASE_AUTH_DOMAIN` | same |
| `FIREBASE_PROJECT_ID` | same |
| `FIREBASE_STORAGE_BUCKET` | same |
| `FIREBASE_MESSAGING_SENDER_ID` | same |
| `FIREBASE_APP_ID` | same |
| `FIXITLIB_FX_RATE` | optional, defaults to `192` |
| `FIREBASE_SERVICE_ACCOUNT` | optional — the service-account JSON as one value, only needed for `/api/me` |

**If these are missing the deployment still builds and runs — in demo mode, on
local device storage.** That is deliberate (a preview deploy works with no
setup), but it means a misspelled variable degrades quietly instead of
failing loudly. Check `https://your-app.vercel.app/api/health` after deploying:
it must report `"mode": "firebase"`.

### 2. Authorise the domain for Google sign-in

Firebase console → **Authentication → Settings → Authorized domains** → add:

- `your-app.vercel.app`
- your custom domain, if you add one

Without this, Google sign-in fails on the deployed site while working fine on
localhost. It is the single most common thing to forget.

### 3. Allow photo uploads from the browser

Cloud Storage rejects cross-origin uploads until the bucket says otherwise.
Edit the origins in `storage.cors.json` to match your domains, then:

```bash
gcloud storage buckets update gs://YOUR-BUCKET --cors-file=storage.cors.json
```

Skip this and photo sharing fails in production with an opaque CORS error
while everything else works.

### 4. Publish rules, indexes and the catalogue

```bash
npm run deploy:rules   # firestore rules + indexes + storage rules
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run seed
```

### Deployment checklist

- [ ] Six `FIREBASE_*` variables set in Vercel
- [ ] `/api/health` reports `"mode": "firebase"`
- [ ] Vercel domain added to Firebase authorized domains
- [ ] Bucket CORS updated for the deployed origin
- [ ] Rules and indexes deployed, catalogue seeded
- [ ] Google sign-in tested on the deployed URL, not just localhost
- [ ] A photo sent in chat from a phone on mobile data

### Notes on the Vercel config

- **Region `cdg1` (Paris)** — the closest Vercel function region to Liberia. Static assets come from the global CDN regardless; this only affects `/api/*`.
- **Caching** — `sw.js`, `index.html` and the manifest are `no-cache`; JS and CSS revalidate on every request (filenames are not content-hashed, so a long cache would strand users on an old build); SVGs cache for a day.
- **Service worker** — it serves cached files first and refreshes in the background, so a returning user sees the previous build once, then the new one. To force an immediate update, bump `CACHE` in `public/sw.js` when you deploy.
- **`framework: null`** — this is a plain static site plus one function, not a framework build. `npm run typecheck` runs as the build step so a type error fails the deploy rather than reaching production.

Firebase Hosting also works (`firebase.json` is configured for it), but the
`/api/*` routes would then need Cloud Functions or a separate host.

## Project structure

```
public/                  the app — no build step, plain ES modules
  index.html             shell, with a skeleton for the first paint
  manifest.webmanifest   PWA manifest and shortcuts
  sw.js                  offline shell cache
  styles/
    tokens.css           colour, type, spacing, elevation, motion — light + dark
    app.css              components
  js/
    main.js              boot, auth gate, tab bar
    router.js            hash router
    state.js             session + device preferences
    ui.js                hyperscript and shared primitives
    components.js        provider cards, job cards, app bar, badges
    icons.js             inline icon set
    lib/image.js         client-side compression and the photo picker
    data/seed.js         the Liberian catalogue (shared with the seeder)
    backend/
      index.js           picks an adapter at boot
      firebase.js        Auth + Firestore + Storage
      demo.js            the same interface, backed by localStorage
    views/               one module per screen

src/
  app.ts                 Express: /api/config, /api/health, /api/me, static
  firebase-admin.ts      lazily loaded Admin SDK (optional)
  server.ts              local dev entry
  scripts/seed-firestore.ts

api/index.ts             Vercel entry
vercel.json              build, static root, function region, headers
.vercelignore            what stays out of the deployment
firestore.rules          who can read and write what
storage.rules            photo upload limits
storage.cors.json        origins allowed to upload photos from the browser
```

Views only ever talk to `api` from `backend/index.js`, so neither adapter leaks
into the screens — which is what lets demo mode be a genuine fallback rather
than a stub.

### Data model

| Collection | Contents |
| --- | --- |
| `categories`, `providers`, `reviews` | Public catalogue, seeded and server-written |
| `users/{uid}` | Profile, area, favourites; `verification` and `payoutAccount` are server-only |
| `jobs/{jobId}` | A posted job; readable by the customer, the assigned serviceman, or any signed-in user while `status == 'open'` so quotes can come in |
| `jobs/{jobId}/quotes/{quoteId}` | One quote per serviceman |
| `threads/{threadId}` | Members, job reference, last message |
| `threads/{threadId}/messages/{msgId}` | Immutable — messages are the record of what was agreed |

---

## Notes

- The Firebase **web config is public by design**; it identifies the project and grants nothing. Access is enforced by the rules in this repo. The service account is the secret, and it is gitignored.
- Provider onboarding is mapped out in the UI but not wired up — the flow is documented on the Profile screen.
- The Firebase SDK version is pinned in `public/js/backend/firebase.js`. Bump it deliberately; an unpinned gstatic URL is a silent 404 waiting to happen.
- `npm run typecheck` type-checks the server; the client is plain JS by design, so it stays inspectable on a phone with no toolchain.
