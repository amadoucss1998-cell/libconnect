/**
 * Database — Turso (libSQL) in production, a local SQLite file in development.
 *
 * Same client either way: point TURSO_DATABASE_URL at a `libsql://` URL and it
 * talks to Turso, leave it unset and it uses ./local.db so a fresh clone runs
 * with no account anywhere.
 */

import type { Client, InArgs } from '@libsql/client'

let clientPromise: Promise<Client> | null = null

/**
 * Two different clients, chosen by URL.
 *
 * A remote Turso URL uses `@libsql/client/web`, which talks HTTP through
 * `fetch` and has no native dependency. The default entry pulls in `libsql`,
 * a native module with prebuilt `.node` binaries — on a serverless runtime
 * that is a bundling and platform-mismatch hazard for no benefit, since
 * nothing here needs an embedded database. The native path is loaded only
 * for a local `file:` database, and only on a developer machine.
 */
async function createDbClient(): Promise<Client> {
  const url = process.env.TURSO_DATABASE_URL

  if (url) {
    const { createClient } = await import('@libsql/client/web')
    return createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })
  }

  if (process.env.VERCEL) {
    // A serverless filesystem is read-only and thrown away between requests.
    // Failing here beats writing jobs into a container that is about to die.
    throw new Error(
      'TURSO_DATABASE_URL is not set. Add it (and TURSO_AUTH_TOKEN) to the Vercel project environment variables.'
    )
  }

  const { createClient } = await import('@libsql/client')
  return createClient({ url: 'file:local.db' })
}

export function db(): Promise<Client> {
  clientPromise ??= createDbClient()
  return clientPromise
}

export const isTurso = () => !!process.env.TURSO_DATABASE_URL

/* --------------------------------------------------------------------------
   Query helpers
   -------------------------------------------------------------------------- */

export async function all<T = Record<string, unknown>>(sql: string, args: InArgs = []): Promise<T[]> {
  const res = await (await db()).execute({ sql, args })
  return res.rows as unknown as T[]
}

export async function one<T = Record<string, unknown>>(sql: string, args: InArgs = []): Promise<T | null> {
  const rows = await all<T>(sql, args)
  return rows[0] ?? null
}

export async function run(sql: string, args: InArgs = []) {
  return (await db()).execute({ sql, args })
}

/** Several statements that must land together. */
export async function batch(statements: { sql: string; args?: InArgs }[]) {
  return (await db()).batch(
    statements.map((s) => ({ sql: s.sql, args: s.args ?? [] })),
    'write'
  )
}

/* --------------------------------------------------------------------------
   Schema
   -------------------------------------------------------------------------- */

/**
 * Every statement is idempotent, so this runs on boot and on `npm run migrate`
 * without a migration table. Add columns with a new ALTER guarded by
 * `columnExists` rather than editing a CREATE — existing rows must survive.
 */
const SCHEMA = [
  `create table if not exists users (
     id              text primary key,
     name            text not null,
     email           text,
     phone           text not null default '',
     phone_norm      text,
     password_hash   text,
     photo_url       text,
     area            text not null default '',
     role            text not null default 'customer',
     failed_attempts integer not null default 0,
     locked_until    integer,
     created_at      integer not null
   )`,

  // Partial indexes: an account identifies by phone or email, not necessarily
  // both, and several rows with no email must not collide.
  `create unique index if not exists idx_users_phone on users (phone_norm) where phone_norm is not null`,
  `create unique index if not exists idx_users_email on users (email) where email is not null`,

  `create table if not exists categories (
     id            text primary key,
     name          text not null,
     icon          text not null,
     hue           integer not null,
     tagline       text,
     base_rate_lrd integer,
     urgent        integer not null default 0,
     position      integer not null default 0
   )`,

  // A serviceman's listing is keyed by their own user id: it is what ties a
  // quote and a chat thread back to a real account.
  `create table if not exists providers (
     user_id          text primary key references users(id) on delete cascade,
     name             text not null,
     headline         text not null,
     bio              text not null default '',
     area             text not null,
     county           text not null default 'Montserrado',
     hourly_rate_lrd  integer not null,
     years_experience integer not null default 0,
     phone            text not null default '',
     photo_url        text,
     skills           text not null default '[]',
     languages        text not null default '[]',
     payments         text not null default '[]',
     available_now    integer not null default 1,
     response_mins    integer not null default 30,
     listed           integer not null default 1,
     rating_sum       integer not null default 0,
     review_count     integer not null default 0,
     jobs_done        integer not null default 0,
     verified_id      integer not null default 0,
     verified_skills  integer not null default 0,
     verified_bg      integer not null default 0,
     created_at       integer not null,
     updated_at       integer not null
   )`,

  `create table if not exists provider_categories (
     user_id     text not null,
     category_id text not null,
     primary key (user_id, category_id)
   )`,

  `create table if not exists jobs (
     id             text primary key,
     customer_id    text not null,
     customer_name  text not null default '',
     category_id    text not null,
     title          text not null,
     description    text not null default '',
     area           text not null,
     landmark       text not null default '',
     phone          text not null default '',
     urgency        text not null default 'today',
     budget_lrd     integer,
     payment_method text not null default 'cash',
     status         text not null default 'open',
     provider_id    text,
     provider_name  text,
     agreed_lrd     integer,
     created_at     integer not null,
     updated_at     integer not null,
     completed_at   integer
   )`,

  `create table if not exists job_photos (
     job_id   text not null,
     photo_id text not null,
     position integer not null default 0,
     primary key (job_id, photo_id)
   )`,

  // One quote per serviceman per job — the primary key enforces it, so a
  // second quote is an update rather than a duplicate.
  `create table if not exists quotes (
     job_id        text not null,
     provider_id   text not null,
     provider_name text not null default '',
     amount_lrd    integer not null,
     eta_mins      integer not null default 60,
     message       text not null default '',
     created_at    integer not null,
     primary key (job_id, provider_id)
   )`,

  `create table if not exists threads (
     id           text primary key,
     customer_id  text not null,
     provider_id  text not null,
     job_id       text,
     job_title    text,
     last_message text not null default '',
     created_at   integer not null,
     updated_at   integer not null
   )`,

  `create table if not exists messages (
     id         text primary key,
     thread_id  text not null,
     sender_id  text not null,
     text       text not null default '',
     photo_id   text,
     created_at integer not null
   )`,

  // One review per (job, author): the id is derived from both.
  `create table if not exists reviews (
     id          text primary key,
     job_id      text not null,
     author_id   text not null,
     author_name text not null default '',
     provider_id text not null,
     rating      integer not null,
     text        text not null default '',
     created_at  integer not null
   )`,

  `create table if not exists favorites (
     user_id     text not null,
     provider_id text not null,
     primary key (user_id, provider_id)
   )`,

  // Photos live in the database as compressed JPEG blobs. The client already
  // shrinks them to a couple of hundred kilobytes, which SQLite handles
  // comfortably and which keeps the whole app on one service.
  `create table if not exists photos (
     id         text primary key,
     owner_id   text not null,
     mime       text not null default 'image/jpeg',
     width      integer,
     height     integer,
     bytes      blob not null,
     created_at integer not null
   )`,

  `create index if not exists idx_jobs_customer   on jobs (customer_id, created_at desc)`,
  `create index if not exists idx_jobs_open       on jobs (status, category_id, created_at desc)`,
  `create index if not exists idx_jobs_area       on jobs (status, area, created_at desc)`,
  `create index if not exists idx_quotes_job      on quotes (job_id, created_at)`,
  `create index if not exists idx_threads_cust    on threads (customer_id, updated_at desc)`,
  `create index if not exists idx_threads_prov    on threads (provider_id, updated_at desc)`,
  `create index if not exists idx_messages_thread on messages (thread_id, created_at)`,
  `create index if not exists idx_reviews_prov    on reviews (provider_id, created_at desc)`,
  `create index if not exists idx_provcat_cat     on provider_categories (category_id)`,
  `create index if not exists idx_providers_listed on providers (listed, area)`,
]

/**
 * Columns added after the first release. `create table if not exists` will not
 * add them to a table that already exists, so they are applied separately.
 */
const ADDED_COLUMNS: { table: string; column: string; definition: string }[] = [
  { table: 'users', column: 'phone_norm', definition: 'text' },
  { table: 'users', column: 'password_hash', definition: 'text' },
  { table: 'users', column: 'failed_attempts', definition: 'integer not null default 0' },
  { table: 'users', column: 'locked_until', definition: 'integer' },
]

async function addMissingColumns() {
  // One read per table rather than one per column: on a cold start against a
  // remote database, every round trip is on the user's first request.
  const tables = [...new Set(ADDED_COLUMNS.map((c) => c.table))]
  for (const table of tables) {
    const cols = await all<{ name: string }>(`pragma table_info(${table})`)
    if (!cols.length) continue // table not created yet; the CREATE covers it
    const present = new Set(cols.map((c) => c.name))

    for (const { column, definition } of ADDED_COLUMNS.filter((c) => c.table === table)) {
      if (present.has(column)) continue
      await run(`alter table ${table} add column ${column} ${definition}`)
    }
  }
}

let migrated: Promise<void> | null = null

/** Runs once per process; every request awaits the same promise. */
export function migrate(): Promise<void> {
  migrated ??= (async () => {
    // executeMultiple sends the whole schema as one script — one round trip
    // on cold start instead of one per statement.
    await (await db()).executeMultiple(SCHEMA.join(';\n') + ';')
    await addMissingColumns()
  })()
  return migrated
}
