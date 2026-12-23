# FixitLIB

**Find a serviceman you can trust — anywhere in Liberia.**

FixitLIB connects households and businesses with verified servicemen: generator
technicians, electricians, plumbers, welders, solar installers, masons, AC
engineers and more. Post a job, compare quotes, chat and share photos before
anyone leaves their shop, agree the price, then pay by Mobile Money or cash.

One web app for phones and computers (installable as a PWA) on Turso — accounts, live
messaging with photo sharing, and a two-sided marketplace where servicemen
register, see open jobs and send quotes.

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
- Sign up with a phone number (or email) and a password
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
- Turso (libSQL) for everything: users, listings, jobs, quotes, messages, reviews and photos
- Passwords hashed with scrypt — a memory-hard KDF from Node's standard library, so there is no native dependency to build. The session is a signed HttpOnly cookie, so there is no token in the browser and no database credential near the client
- Repeated failed sign-ins lock the account for fifteen minutes, counted in the database so it holds across serverless instances
- Messages update by cursor poll rather than a socket; on an intermittent connection a dropped request just retries and the cursor means nothing is missed or repeated
- Photos are compressed in the browser, then stored as JPEG blobs and served with an immutable cache header
- Installable PWA with an offline shell and app shortcuts

---

## Running it

```bash
npm install
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # SESSION_SECRET
npm run seed        # compiles, applies the schema, writes the 16 trades
npm run dev         # http://localhost:3000
```

The server is TypeScript compiled to `dist/` by `tsc`; every script builds
first. `api/index.ts` imports the compiled `dist/app.js`, **not** the source —
Vercel transpiles the function entry but does not compile the rest of the
project, so a relative import of a `.ts` file resolves to nothing at runtime.
That is why the Vercel build command must stay `npm run build`.

With no `TURSO_DATABASE_URL` the app uses a local `local.db` SQLite file, so a
fresh clone runs with no account anywhere.

To exercise the marketplace, create two accounts in two browser profiles:
register one as a serviceman, post a job as the other.

### Connecting Turso

```bash
turso db create fixitlib
turso db show fixitlib --url          # → TURSO_DATABASE_URL
turso db tokens create fixitlib       # → TURSO_AUTH_TOKEN
npm run seed                          # applies the schema and the trades
```

The schema is applied automatically on the first request of each process, so
there is no separate migration step on deploy. `npm run migrate` does it on
demand.

### Accounts

Sign-up takes a name, a password, and a phone number or an email address —
whichever the person has. Phone leads because that is what people in Liberia
actually hand out, and the app already collects it everywhere else.

Numbers are normalised before they are stored, so `0770 111 222`,
`231770111222` and `+231 770 111 222` are one account and not three. Emails are
lowercased. Either works to sign in.

Passwords need eight characters with letters and a number, are hashed with
scrypt, and five wrong attempts lock the account for fifteen minutes.

There is **no password reset yet** — it needs an SMS or email sender, and
neither is wired up. Until then, a forgotten password is reset by hand:

```sql
-- Clear the password so the person can be given a new one out of band,
-- or set a known hash generated with hashPassword() from src/auth.ts.
update users set password_hash = null, failed_attempts = 0, locked_until = null
where phone_norm = '+231770111222';
```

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

In **Project → Settings → Environment Variables**:

| Variable | Notes |
| --- | --- |
| `TURSO_DATABASE_URL` | `libsql://…` from `turso db show` |
| `TURSO_AUTH_TOKEN` | **Secret.** `turso db tokens create` |
| `SESSION_SECRET` | **Secret.** 32 random bytes; signs the session cookie. Changing it signs everyone out |
| `FIXITLIB_FX_RATE` | Optional, defaults to `192` |

Missing `TURSO_DATABASE_URL` fails the deploy loudly rather than silently
writing to a serverless filesystem that is discarded between requests.
`/api/health` returns 503 with the list of what is missing.

### Deployment checklist

- [ ] Turso URL and token set in Vercel
- [ ] `SESSION_SECRET` set to something random
- [ ] `/api/health` reports `"status": "ok"`
- [ ] `npm run seed` run against the production database
- [ ] An account created and signed back into on the deployed URL
- [ ] One account registered as a serviceman, so browse is not empty

### Notes on the Vercel config

- **Region `iad1`.** The function is deliberately placed next to the database, not next to the user. A request makes several queries, so a serviceman in Monrovia is better served by one slower hop to a function sitting beside the Turso instance in `aws-us-east-1` than by a nearby function making five Atlantic round trips per request. If you move the database, move this too.
- **Caching.** `sw.js`, `index.html` and the manifest revalidate always; JS and CSS revalidate per request (filenames are not content-hashed); photos are immutable and cached for a year.
- **`framework: null`.** A static site plus one function. `npm run typecheck` is the build step, so a type error fails the deploy rather than reaching production.

---

## Project structure

```
public/                  the app — no build step, plain ES modules
  index.html             shell, with a skeleton for the first paint
  sw.js                  offline shell cache
  styles/                tokens.css (colour, type, spacing, motion) + app.css
                         web.css: the computer/tablet layout, from 768px up
  js/
    main.js              boot, auth gate, tab bar
    web.js               the 768px layout switch; keep in step with web.css
    inbox.js             conversation list beside an open chat (web layout)
    router.js            hash router
    state.js             session + device preferences
    ui.js                hyperscript and shared primitives
    components.js        provider cards, job cards, app bar, badges
    icons.js             inline icon set
    lib/image.js         client-side compression and the photo picker
    data/catalog.js      trades, areas, languages, payment methods
    backend/
      index.js           boots, or shows the setup screen
      api.js             REST client and the polling helper
    views/               one module per screen; register.js and work.js are
                         the serviceman side

src/
  app.ts                 Express: pipeline, auth routes, API, static
  db.ts                  libSQL client and the schema
  auth.ts                sign-up, sign-in, scrypt hashing, session cookies
  routes/
    catalog.ts           trades, listings, reviews, profile, favourites
    jobs.ts              jobs, the serviceman feed, quotes, completion
    chat.ts              threads and cursor-polled messages
    photos.ts            upload and serve
  scripts/               migrate.ts, seed.ts
  server.ts              local dev entry

api/index.ts             Vercel entry
vercel.json              build, static root, region, headers
```

Views only ever talk to `api` from `backend/index.js`, so no HTTP detail leaks
into a screen.

### Data model

| Table | Contents |
| --- | --- |
| `users` | One account. Identified by `phone_norm` or `email` (both uniquely indexed where set); `password_hash` is scrypt; `role` flips to `provider` on registration |
| `categories` | The 16 trades. Seeded; read-only to clients |
| `providers` | A listing keyed by the owner's user id. They edit their details; `rating_sum`, `review_count`, `jobs_done` and the `verified_*` flags are only ever written by the server |
| `provider_categories` | Which trades a serviceman works in — what the job feed matches on |
| `jobs`, `job_photos` | A posted job. Visible to its customer, its assigned serviceman, or any signed-in serviceman while open |
| `quotes` | Primary key `(job_id, provider_id)`, so one serviceman cannot quote twice |
| `threads`, `messages` | Conversations. Messages are append-only |
| `reviews` | Id is `<job>__<author>`, so a job can be reviewed once |
| `photos` | Compressed JPEG bytes, served from `/api/photos/<id>` |

Listings are keyed by user id on purpose: it is what lets a customer and a
serviceman share a thread and makes a quote traceable to a real account.

---

## Notes

- **Authorisation is server-side.** Every route checks the session against the row it is about to read or write. The browser holds a cookie and nothing else — there is no database credential in the client, so there are no rules to get wrong.
- **No password reset yet.** It needs an SMS or email sender. Until one exists, reset by hand with the SQL in *Accounts* above.
- **Phone numbers are not verified.** Anyone can register any number. Add an SMS one-time code before that matters — a serviceman's number is what a customer calls.
- **Ratings move with the review.** Closing a job writes the review and updates the serviceman's totals in one batch, so a rating cannot land without changing the average.
- **Messaging is polling, not push.** Three seconds inside an open conversation, ten for lists, paused while the tab is hidden and caught up the moment it returns. If you outgrow it, the cursor API is already the right shape for server-sent events.
- **Photos are database blobs.** Simple, one service, and fine at this size. Nothing outside `routes/photos.ts` knows where the bytes live, so swapping in Vercel Blob or S3 later is a single-file change.
- **Payments are not integrated.** MTN Mobile Money, Orange Money and cash are recorded as the agreed method; no money moves through the app.
- **Verification badges are server-only.** Nothing in the app sets them yet — set the `verified_*` columns directly until there is an admin screen.
