/** Trades, serviceman listings, reviews, favourites and the user's profile. */

import { Router } from '../http.js'
import { all, one, run, batch } from '../db.js'
import { requireUser } from '../auth.js'

export const catalogRouter = Router()

/** Rows come back snake_case; the client speaks camelCase. */
export function shapeProvider(r: any, categories: string[] = []) {
  const reviewCount = Number(r.review_count || 0)
  return {
    id: r.user_id,
    name: r.name,
    headline: r.headline,
    bio: r.bio,
    area: r.area,
    county: r.county,
    hourlyRateLRD: Number(r.hourly_rate_lrd),
    yearsExperience: Number(r.years_experience || 0),
    phone: r.phone,
    photoURL: r.photo_url,
    skills: JSON.parse(r.skills || '[]'),
    languages: JSON.parse(r.languages || '[]'),
    payments: JSON.parse(r.payments || '[]'),
    availableNow: !!r.available_now,
    responseMins: Number(r.response_mins || 30),
    listed: !!r.listed,
    categories,
    reviewCount,
    rating: reviewCount ? Number(r.rating_sum) / reviewCount : 0,
    jobsDone: Number(r.jobs_done || 0),
    verification: {
      id: !!r.verified_id,
      skills: !!r.verified_skills,
      background: !!r.verified_bg,
    },
  }
}

async function categoriesFor(userIds: string[]) {
  if (!userIds.length) return new Map<string, string[]>()
  const placeholders = userIds.map(() => '?').join(',')
  const rows = await all<{ user_id: string; category_id: string }>(
    `select user_id, category_id from provider_categories where user_id in (${placeholders})`,
    userIds
  )
  const map = new Map<string, string[]>()
  for (const r of rows) {
    if (!map.has(r.user_id)) map.set(r.user_id, [])
    map.get(r.user_id)!.push(r.category_id)
  }
  return map
}

/* --- Trades --------------------------------------------------------------- */

catalogRouter.get('/categories', async (_req, res) => {
  const rows = await all('select * from categories order by position asc')
  res.json(
    rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      icon: r.icon,
      hue: Number(r.hue),
      tagline: r.tagline,
      baseRateLRD: Number(r.base_rate_lrd || 0),
      urgent: !!r.urgent,
    }))
  )
})

/* --- Browse ---------------------------------------------------------------- */

catalogRouter.get('/providers', async (req, res) => {
  const { category, area, availableNow, verified, maxRate, q, sort } = req.query as Record<string, string>

  const where = ['p.listed = 1']
  const args: any[] = []

  if (category) {
    where.push('exists (select 1 from provider_categories pc where pc.user_id = p.user_id and pc.category_id = ?)')
    args.push(category)
  }
  if (area) {
    where.push('p.area = ?')
    args.push(area)
  }
  if (availableNow === '1') where.push('p.available_now = 1')
  if (verified === '1') where.push('p.verified_id = 1 and p.verified_skills = 1')
  if (maxRate) {
    where.push('p.hourly_rate_lrd <= ?')
    args.push(Number(maxRate))
  }
  if (q) {
    where.push('(lower(p.name) like ? or lower(p.headline) like ? or lower(p.skills) like ? or lower(p.area) like ?)')
    const like = `%${q.toLowerCase()}%`
    args.push(like, like, like, like)
  }

  // Ordering happens in SQL so paging stays correct as the table grows.
  const order =
    {
      priceLow: 'p.hourly_rate_lrd asc',
      priceHigh: 'p.hourly_rate_lrd desc',
      fastest: 'p.response_mins asc',
      jobs: 'p.jobs_done desc',
      rating:
        'case when p.review_count > 0 then cast(p.rating_sum as real) / p.review_count else -1 end desc, p.review_count desc',
    }[sort || 'rating'] || 'p.jobs_done desc'

  const rows = await all(
    `select p.* from providers p where ${where.join(' and ')} order by ${order} limit 200`,
    args
  )
  const cats = await categoriesFor(rows.map((r: any) => r.user_id))
  res.json(rows.map((r: any) => shapeProvider(r, cats.get(r.user_id) || [])))
})

catalogRouter.get('/providers/:id', async (req, res) => {
  const row = await one('select * from providers where user_id = ?', [String(req.params.id)])
  if (!row) return res.status(404).json({ error: 'Not found' })
  const cats = await categoriesFor([String(req.params.id)])
  res.json(shapeProvider(row, cats.get(String(req.params.id)) || []))
})

/* --- My listing ------------------------------------------------------------ */

catalogRouter.get('/me/provider', requireUser, async (req, res) => {
  const row = await one('select * from providers where user_id = ?', [req.user!.id])
  if (!row) return res.json(null)
  const cats = await categoriesFor([req.user!.id])
  res.json(shapeProvider(row, cats.get(req.user!.id) || []))
})

catalogRouter.put('/me/provider', requireUser, async (req, res) => {
  const uid = req.user!.id
  const b = req.body || {}

  const name = String(b.name || '').trim()
  const headline = String(b.headline || '').trim()
  const rate = Number(b.hourlyRateLRD)
  const categories: string[] = Array.isArray(b.categories) ? b.categories.slice(0, 10) : []

  if (name.length < 3) return res.status(400).json({ error: 'Enter your full name' })
  if (headline.length < 8) return res.status(400).json({ error: 'Add a short headline' })
  if (!categories.length) return res.status(400).json({ error: 'Pick at least one trade' })
  if (!(rate > 0)) return res.status(400).json({ error: 'Set your hourly rate' })

  const now = Date.now()
  const fields = {
    name,
    headline,
    bio: String(b.bio || '').slice(0, 600),
    area: String(b.area || ''),
    county: String(b.county || 'Montserrado'),
    hourly_rate_lrd: Math.round(rate),
    years_experience: Number(b.yearsExperience) || 0,
    phone: String(b.phone || '').slice(0, 30),
    photo_url: req.user!.photoURL,
    skills: JSON.stringify((b.skills || []).slice(0, 20)),
    languages: JSON.stringify((b.languages || []).slice(0, 12)),
    payments: JSON.stringify((b.payments || []).slice(0, 6)),
    available_now: b.availableNow === false ? 0 : 1,
    response_mins: Number(b.responseMins) || 30,
  }

  const exists = await one('select user_id from providers where user_id = ?', [uid])

  if (exists) {
    // Ratings, jobs done and verification are deliberately absent: a
    // serviceman must not be able to award themselves a badge or an average.
    const keys = Object.keys(fields)
    await run(
      `update providers set ${keys.map((k) => `${k} = ?`).join(', ')}, listed = 1, updated_at = ? where user_id = ?`,
      [...Object.values(fields), now, uid]
    )
  } else {
    const keys = Object.keys(fields)
    await run(
      `insert into providers (user_id, ${keys.join(', ')}, created_at, updated_at)
       values (?, ${keys.map(() => '?').join(', ')}, ?, ?)`,
      [uid, ...Object.values(fields), now, now]
    )
  }

  await batch([
    { sql: 'delete from provider_categories where user_id = ?', args: [uid] },
    ...categories.map((c) => ({
      sql: 'insert or ignore into provider_categories (user_id, category_id) values (?, ?)',
      args: [uid, c],
    })),
    { sql: "update users set role = 'provider', phone = ?, area = ? where id = ?", args: [fields.phone, fields.area, uid] },
  ])

  const row = await one('select * from providers where user_id = ?', [uid])
  res.json(shapeProvider(row, categories))
})

catalogRouter.post('/me/provider/availability', requireUser, async (req, res) => {
  await run('update providers set available_now = ? where user_id = ?', [
    req.body?.availableNow ? 1 : 0,
    req.user!.id,
  ])
  res.json({ ok: true })
})

/* --- Reviews ---------------------------------------------------------------- */

catalogRouter.get('/providers/:id/reviews', async (req, res) => {
  const rows = await all(
    'select * from reviews where provider_id = ? order by created_at desc limit 50',
    [String(req.params.id)]
  )
  res.json(
    rows.map((r: any) => ({
      id: r.id,
      author: r.author_name,
      rating: Number(r.rating),
      text: r.text,
      createdAt: Number(r.created_at),
    }))
  )
})

/* --- Profile ----------------------------------------------------------------- */

catalogRouter.get('/me', async (req, res) => {
  if (!req.user) return res.json(null)
  const row = await one('select * from users where id = ?', [req.user.id])
  const r = row as any
  res.json({
    uid: r.id,
    name: r.name,
    email: r.email,
    photoURL: r.photo_url,
    phone: r.phone,
    area: r.area,
    role: r.role,
  })
})

catalogRouter.patch('/me', requireUser, async (req, res) => {
  const b = req.body || {}
  await run('update users set name = coalesce(?, name), phone = coalesce(?, phone), area = coalesce(?, area) where id = ?', [
    b.name ? String(b.name).slice(0, 60) : null,
    b.phone !== undefined ? String(b.phone).slice(0, 30) : null,
    b.area ? String(b.area) : null,
    req.user!.id,
  ])
  const row = (await one('select * from users where id = ?', [req.user!.id])) as any
  res.json({ uid: row.id, name: row.name, email: row.email, photoURL: row.photo_url, phone: row.phone, area: row.area, role: row.role })
})

/* --- Favourites ---------------------------------------------------------------- */

catalogRouter.get('/me/favorites', requireUser, async (req, res) => {
  const rows = await all<{ provider_id: string }>('select provider_id from favorites where user_id = ?', [req.user!.id])
  res.json(rows.map((r) => r.provider_id))
})

catalogRouter.post('/me/favorites/:id', requireUser, async (req, res) => {
  const uid = req.user!.id
  const existing = await one('select 1 from favorites where user_id = ? and provider_id = ?', [uid, String(req.params.id)])
  if (existing) {
    await run('delete from favorites where user_id = ? and provider_id = ?', [uid, String(req.params.id)])
    return res.json({ saved: false })
  }
  await run('insert into favorites (user_id, provider_id) values (?, ?)', [uid, String(req.params.id)])
  res.json({ saved: true })
})
