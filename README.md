# 🔧 FixIt

A mobile-first marketplace for finding vetted local pros to repair and fix your broken stuff. Built with Next.js 14 (App Router) — deployable to Vercel as-is.

## Features

- **Home** — search, 8 service categories, top-rated pros, quick-book banner
- **Browse** — filter pros by trade, availability, and rating (server-side filtering via `/api/pros`)
- **Bookings** — create real bookings, track them through a 4-step timeline, cancel, and rate completed jobs
- **Messages** — inbox that receives a confirmation message from the pro when you book
- **Profile** — live stats driven by your actual bookings

Every visitor gets an anonymous account (a UUID stored in `localStorage`), so bookings and messages are scoped per user with no login required.

## API

| Route | Methods | Purpose |
|---|---|---|
| `/api/pros` | GET | List pros; `?filter=Plumber\|Available\|Top&q=search` |
| `/api/bookings` | GET, POST | List (`?userId=`) / create a booking |
| `/api/bookings/[id]` | PATCH | Update status (`confirmed → accepted → en_route → in_progress → completed`, or `cancelled`) or set a 1–5 rating |
| `/api/messages` | GET, POST, PATCH | Inbox list / send / mark all read |

## Deploy on Vercel

1. Push this branch (or merge it into `main`).
2. Import the repo at [vercel.com/new](https://vercel.com/new) — no configuration needed. Build command and framework are auto-detected.
3. Done. The app works immediately with an in-memory store.

### Optional: persistent storage

Without a database, bookings live in serverless memory and reset when instances recycle. To make them durable, add an Upstash Redis database (Vercel Marketplace → Upstash, free tier is fine). It injects these env vars automatically:

- `UPSTASH_REDIS_REST_URL` (or `KV_REST_API_URL`)
- `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_TOKEN`)

Redeploy and the data layer (`lib/db.ts`) switches to Redis automatically — no code changes.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000.
