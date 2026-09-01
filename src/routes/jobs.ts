/** Jobs, the serviceman's feed, quotes and reviews-on-completion. */

import { Router } from '../http.js'
import crypto from 'node:crypto'
import { all, one, run, batch } from '../db.js'
import { requireUser } from '../auth.js'

export const jobsRouter = Router()

function shapeJob(r: any, photos: string[] = []) {
  return {
    id: r.id,
    customerId: r.customer_id,
    customerName: r.customer_name,
    categoryId: r.category_id,
    title: r.title,
    description: r.description,
    area: r.area,
    landmark: r.landmark,
    phone: r.phone,
    urgency: r.urgency,
    budgetLRD: r.budget_lrd == null ? null : Number(r.budget_lrd),
    paymentMethod: r.payment_method,
    status: r.status,
    providerId: r.provider_id,
    providerName: r.provider_name,
    agreedLRD: r.agreed_lrd == null ? null : Number(r.agreed_lrd),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
    completedAt: r.completed_at ? Number(r.completed_at) : null,
    photos,
  }
}

async function photosFor(jobIds: string[]) {
  if (!jobIds.length) return new Map<string, string[]>()
  const ph = jobIds.map(() => '?').join(',')
  const rows = await all<{ job_id: string; photo_id: string }>(
    `select job_id, photo_id from job_photos where job_id in (${ph}) order by position asc`,
    jobIds
  )
  const map = new Map<string, string[]>()
  for (const r of rows) {
    if (!map.has(r.job_id)) map.set(r.job_id, [])
    map.get(r.job_id)!.push(`/api/photos/${r.photo_id}`)
  }
  return map
}

/** Can this user see this job? */
function canSee(job: any, uid: string) {
  return job.customer_id === uid || job.provider_id === uid || job.status === 'open'
}

/* --- My jobs ---------------------------------------------------------------- */

jobsRouter.get('/jobs', requireUser, async (req, res) => {
  const rows = await all('select * from jobs where customer_id = ? order by created_at desc limit 50', [
    req.user!.id,
  ])
  const photos = await photosFor(rows.map((r: any) => r.id))
  res.json(rows.map((r: any) => shapeJob(r, photos.get(r.id) || [])))
})

/* --- The serviceman's feed ---------------------------------------------------- */

jobsRouter.get('/jobs/open', requireUser, async (req, res) => {
  const uid = req.user!.id
  const mine = await all<{ category_id: string }>(
    'select category_id from provider_categories where user_id = ?',
    [uid]
  )
  if (!mine.length) return res.json([])

  const args: any[] = mine.map((m) => m.category_id)
  let sql = `select * from jobs
             where status = 'open'
               and customer_id != ?
               and category_id in (${mine.map(() => '?').join(',')})`
  args.unshift(uid)

  if (req.query.area) {
    sql += ' and area = ?'
    args.push(String(req.query.area))
  }
  sql += ' order by created_at desc limit 50'

  const rows = await all(sql, args)
  const photos = await photosFor(rows.map((r: any) => r.id))

  // Which of these has this serviceman already quoted?
  const quoted = new Set(
    (await all<{ job_id: string }>('select job_id from quotes where provider_id = ?', [uid])).map(
      (q) => q.job_id
    )
  )
  res.json(rows.map((r: any) => ({ ...shapeJob(r, photos.get(r.id) || []), quoted: quoted.has(r.id) })))
})

/* --- One job ------------------------------------------------------------------ */

jobsRouter.get('/jobs/:id', requireUser, async (req, res) => {
  const row: any = await one('select * from jobs where id = ?', [String(req.params.id)])
  if (!row) return res.status(404).json({ error: 'Not found' })
  if (!canSee(row, req.user!.id)) return res.status(403).json({ error: 'Not your job' })
  const photos = await photosFor([row.id])
  res.json(shapeJob(row, photos.get(row.id) || []))
})

jobsRouter.post('/jobs', requireUser, async (req, res) => {
  const b = req.body || {}
  const title = String(b.title || '').trim()
  const description = String(b.description || '').trim()

  if (title.length < 5) return res.status(400).json({ error: 'Give the job a short title' })
  if (description.length < 12) return res.status(400).json({ error: 'Describe the problem' })
  if (!b.categoryId) return res.status(400).json({ error: 'Pick a trade' })

  const id = crypto.randomUUID()
  const now = Date.now()
  await run(
    `insert into jobs (id, customer_id, customer_name, category_id, title, description, area,
                       landmark, phone, urgency, budget_lrd, payment_method, status, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
    [
      id,
      req.user!.id,
      req.user!.name,
      String(b.categoryId),
      title,
      description,
      String(b.area || ''),
      String(b.landmark || ''),
      String(b.phone || ''),
      String(b.urgency || 'today'),
      b.budgetLRD ? Math.round(Number(b.budgetLRD)) : null,
      String(b.paymentMethod || 'cash'),
      now,
      now,
    ]
  )

  // Photos arrive as /api/photos/<id> paths from the upload endpoint.
  const photoIds: string[] = (b.photos || [])
    .map((p: string) => String(p).split('/').pop() || '')
    .filter(Boolean)
    .slice(0, 6)
  if (photoIds.length) {
    await batch(
      photoIds.map((pid, i) => ({
        sql: 'insert or ignore into job_photos (job_id, photo_id, position) values (?, ?, ?)',
        args: [id, pid, i],
      }))
    )
  }

  const row = await one('select * from jobs where id = ?', [id])
  res.status(201).json(shapeJob(row, photoIds.map((p) => `/api/photos/${p}`)))
})

jobsRouter.patch('/jobs/:id', requireUser, async (req, res) => {
  const row: any = await one('select * from jobs where id = ?', [String(req.params.id)])
  if (!row) return res.status(404).json({ error: 'Not found' })

  const uid = req.user!.id
  if (row.customer_id !== uid && row.provider_id !== uid) {
    return res.status(403).json({ error: 'Not your job' })
  }

  const allowed = ['status', 'completedAt'] as const
  const map: Record<string, string> = { status: 'status', completedAt: 'completed_at' }
  const sets: string[] = []
  const args: any[] = []

  for (const key of allowed) {
    if (req.body?.[key] !== undefined) {
      sets.push(`${map[key]} = ?`)
      args.push(req.body[key])
    }
  }
  if (!sets.length) return res.json(shapeJob(row))

  args.push(Date.now(), String(req.params.id))
  await run(`update jobs set ${sets.join(', ')}, updated_at = ? where id = ?`, args)
  const updated = await one('select * from jobs where id = ?', [String(req.params.id)])
  const photos = await photosFor([String(req.params.id)])
  res.json(shapeJob(updated, photos.get(String(req.params.id)) || []))
})

/* --- Quotes -------------------------------------------------------------------- */

jobsRouter.get('/jobs/:id/quotes', requireUser, async (req, res) => {
  const job: any = await one('select * from jobs where id = ?', [String(req.params.id)])
  if (!job) return res.status(404).json({ error: 'Not found' })

  const uid = req.user!.id
  // The customer sees every quote; a serviceman sees only their own.
  const rows =
    job.customer_id === uid
      ? await all('select * from quotes where job_id = ? order by created_at asc', [String(req.params.id)])
      : await all('select * from quotes where job_id = ? and provider_id = ?', [String(req.params.id), uid])

  res.json(
    rows.map((r: any) => ({
      id: r.provider_id,
      providerId: r.provider_id,
      providerName: r.provider_name,
      amountLRD: Number(r.amount_lrd),
      etaMins: Number(r.eta_mins),
      message: r.message,
      createdAt: Number(r.created_at),
    }))
  )
})

jobsRouter.post('/jobs/:id/quotes', requireUser, async (req, res) => {
  const uid = req.user!.id
  const job: any = await one('select * from jobs where id = ?', [String(req.params.id)])

  if (!job) return res.status(404).json({ error: 'Not found' })
  if (job.status !== 'open') return res.status(409).json({ error: 'This job is no longer open' })
  if (job.customer_id === uid) return res.status(400).json({ error: 'You cannot quote your own job' })

  const me: any = await one('select name from providers where user_id = ? and listed = 1', [uid])
  if (!me) return res.status(403).json({ error: 'Register as a serviceman before quoting' })

  const amount = Number(req.body?.amountLRD)
  if (!(amount > 0)) return res.status(400).json({ error: 'Enter your price' })

  // The primary key makes a second quote an update, not a duplicate.
  await run(
    `insert into quotes (job_id, provider_id, provider_name, amount_lrd, eta_mins, message, created_at)
     values (?, ?, ?, ?, ?, ?, ?)
     on conflict(job_id, provider_id) do update set
       amount_lrd = excluded.amount_lrd,
       eta_mins   = excluded.eta_mins,
       message    = excluded.message,
       created_at = excluded.created_at`,
    [
      String(req.params.id),
      uid,
      me.name,
      Math.round(amount),
      Number(req.body?.etaMins) || 60,
      String(req.body?.message || '').slice(0, 400),
      Date.now(),
    ]
  )
  res.status(201).json({ ok: true })
})

jobsRouter.post('/jobs/:id/accept/:providerId', requireUser, async (req, res) => {
  const job: any = await one('select * from jobs where id = ?', [String(req.params.id)])
  if (!job) return res.status(404).json({ error: 'Not found' })
  if (job.customer_id !== req.user!.id) return res.status(403).json({ error: 'Not your job' })
  if (job.status !== 'open') return res.status(409).json({ error: 'Already assigned' })

  const quote: any = await one('select * from quotes where job_id = ? and provider_id = ?', [
    String(req.params.id),
    String(req.params.providerId),
  ])
  if (!quote) return res.status(404).json({ error: 'Quote not found' })

  await run(
    `update jobs set status = 'assigned', provider_id = ?, provider_name = ?, agreed_lrd = ?, updated_at = ?
     where id = ?`,
    [quote.provider_id, quote.provider_name, quote.amount_lrd, Date.now(), String(req.params.id)]
  )
  res.json({ ok: true })
})

/* --- Completion ------------------------------------------------------------------ */

jobsRouter.post('/jobs/:id/complete', requireUser, async (req, res) => {
  const job: any = await one('select * from jobs where id = ?', [String(req.params.id)])
  if (!job) return res.status(404).json({ error: 'Not found' })
  if (job.customer_id !== req.user!.id) return res.status(403).json({ error: 'Not your job' })
  if (job.status === 'completed') return res.status(409).json({ error: 'Already closed' })

  const rating = Math.min(5, Math.max(1, Number(req.body?.rating) || 5))
  const text = String(req.body?.text || '').slice(0, 800)
  const now = Date.now()

  // The review and the serviceman's running totals move together: a rating
  // that lands without updating the average is worse than no rating at all.
  const statements: { sql: string; args: any[] }[] = [
    {
      sql: `update jobs set status = 'completed', completed_at = ?, updated_at = ? where id = ?`,
      args: [now, now, String(req.params.id)],
    },
  ]

  if (job.provider_id) {
    statements.push(
      {
        sql: `insert or ignore into reviews (id, job_id, author_id, author_name, provider_id, rating, text, created_at)
              values (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [`${job.id}__${req.user!.id}`, job.id, req.user!.id, req.user!.name, job.provider_id, rating, text, now],
      },
      {
        sql: `update providers set rating_sum = rating_sum + ?, review_count = review_count + 1,
                                   jobs_done = jobs_done + 1
              where user_id = ?`,
        args: [rating, job.provider_id],
      }
    )
  }

  await batch(statements)
  res.json({ ok: true })
})
