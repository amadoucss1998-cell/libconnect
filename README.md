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
- Google sign-in
- Browse 16 trades; filter by area, availability, verification, price ceiling; sort by rating, speed, price or jobs done
- Serviceman profiles: verification tiers, reviews, work photos, skills, languages, payment methods
- Post a job in three steps — trade, description with photos, then where/when/budget/payment
- Compare quotes, accept one, track the job through posted → assigned → in progress → completed
- Realtime chat with photo sharing
- Rate the work at completion; the review is written to Firestore and moves the serviceman's rating
- Saved servicemen, emergency call-outs, LRD/USD toggle, light/dark/system themes

**For servicemen**
- Register a listing: trades, hourly rate, area, skills, languages, payments
- A live feed of open jobs in your trades, filterable to your area
- Send a quote with a price, a start time and a message — which opens the chat with the customer
- Availability toggle so customers see who can work today
- Rating, jobs done and verification badges are server-controlled and cannot be self-assigned

**Under the hood**
- Firebase Auth (Google), Firestore realtime subscriptions, Cloud Storage
- Security rules separating what a serviceman may edit about themselves from the fields that decide trust
- Optimistic sends: a message appears immediately, greyed, until the server timestamp lands
- Installable PWA with an offline shell and app shortcuts
- Client-side photo compression before every upload

## Running it

FixitLIB requires Firebase. There is no local fallback — an app that quietly
runs on device storage looks fine in testing and loses every customer's job
the moment they open it on another phone. Without configuration the app shows
a setup screen naming exactly what is missing.

```bash
npm install
cp .env.example .env     # fill in the six FIREBASE_ values
npm run dev              # http://localhost:3000
```

### Setting up the Firebase project

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. **Authentication** → Sign-in method → enable **Google**.
3. **Firestore Database** → create in production mode.
4. **Storage** → get started.
5. Add a **Web app** and copy its config into `.env`.
6. Publish the rules and indexes:

   ```bash
   cp .firebaserc.example .firebaserc   # set your project id
   npm run deploy:rules
   ```

7. Seed the trades:

   ```bash
   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run seed
   ```

   This writes the 16 trade categories and nothing else. **The database ships
   with no servicemen in it** — they appear when real people register through
   the app (Profile → Register as a serviceman). Register one account as a
   serviceman and another as a customer to walk the full loop.

8. Check `/api/health` reports `"status": "ok"`.

### Emulators

```bash
npm run emulators                               # auth :9099, firestore :8080, storage :9199
FIREBASE_EMULATORS=1 npm run dev                # point the app at them
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
  FIREBASE_PROJECT_ID=demo-fixitlib npm run seed
```

`FIREBASE_EMULATORS=1` is the only thing that connects the client to a local
database, and it is never set in production.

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

**If any of these are missing the app will not start** — it shows a setup
screen naming the missing keys, and `/api/health` returns 503. That is
deliberate: a marketplace that silently falls back to device storage is worse
than one that refuses to open. Check `https://your-app.vercel.app/api/health`
after deploying; it must report `"status": "ok"`.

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

### 4. Publish rules, indexes and the trades

```bash
npm run deploy:rules   # firestore rules + indexes + storage rules
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run seed
```

The seed writes the trade categories only. Your first servicemen are real
people registering through the app.

### Deployment checklist

- [ ] Six `FIREBASE_*` variables set in Vercel
- [ ] `/api/health` reports `"mode": "firebase"`
- [ ] Vercel domain added to Firebase authorized domains
- [ ] Bucket CORS updated for the deployed origin
- [ ] Rules and indexes deployed, trades seeded
- [ ] One account registered as a serviceman, so browse is not empty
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
    backend/
      index.js           boots Firebase, or fails loudly
      firebase.js        Auth + Firestore + Storage
    data/catalog.js      trades, areas, languages, payment methods
    views/               one module per screen (register.js and work.js are
                         the serviceman side)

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

Views only ever talk to `api` from `backend/index.js`, so no Firebase call
leaks into a screen.

### Data model

| Collection | Contents |
| --- | --- |
| `categories` | The 16 trades. Seeded by the server, read-only to clients |
| `providers/{uid}` | A serviceman's listing, keyed by their own uid. They edit their details; `verification`, `ratingSum`, `reviewCount` and `jobsDone` are locked away from them |
| `users/{uid}` | Profile, area, favourites, role |
| `jobs/{jobId}` | A posted job. Readable by the customer, the assigned serviceman, or any signed-in user while `status == 'open'` so quotes can come in |
| `jobs/{jobId}/quotes/{uid}` | One quote per serviceman — the document id is their uid, so a second quote is an update, not a duplicate |
| `reviews/{jobId}__{authorId}` | Written when a customer closes a job; the id makes a second review for the same job impossible |
| `threads/{threadId}` | Members, job reference, last message |
| `threads/{threadId}/messages/{msgId}` | Immutable — messages are the record of what was agreed |

Provider listings are keyed by uid on purpose: it is what lets a customer and
a serviceman share a chat thread and what makes a quote traceable to a real
account.

---

## Notes

- The Firebase **web config is public by design**; it identifies the project and grants nothing. Access is enforced by the rules in this repo. The service account is the secret, and it is gitignored.
- **Ratings are incremented from the client.** When a customer closes a job, their review updates the serviceman's running totals directly, and the rules can only check that the caller is signed in and touched no other field. Move that increment into a Cloud Function before the app has users worth cheating for.
- **Payments are not integrated.** MTN Mobile Money, Orange Money and cash are recorded as the agreed method; no money moves through the app.
- **Verification badges are server-only.** Nothing in the app sets them yet — award them from the Admin SDK or a console until there is an admin screen.
- The Firebase SDK version is pinned in `public/js/backend/firebase.js`. Bump it deliberately; an unpinned gstatic URL is a silent 404 waiting to happen.
- `npm run typecheck` type-checks the server; the client is plain JS by design, so it stays inspectable on a phone with no toolchain.
