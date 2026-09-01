/**
 * Threads and messages.
 *
 * Turso has no push channel, so "realtime" here is a cursor poll: the client
 * asks for everything after the last message it holds. On an intermittent
 * connection that is more robust than a socket anyway — a dropped poll just
 * retries, and the cursor means nothing is missed or duplicated.
 */

import { Router } from '../http.js'
import crypto from 'node:crypto'
import { all, one, run, batch } from '../db.js'
import { requireUser } from '../auth.js'

export const chatRouter = Router()

function shapeThread(r: any, otherName: string | null) {
  return {
    id: r.id,
    customerId: r.customer_id,
    providerId: r.provider_id,
    otherName,
    jobId: r.job_id,
    jobTitle: r.job_title,
    lastMessage: r.last_message,
    updatedAt: Number(r.updated_at),
  }
}

const shapeMessage = (r: any) => ({
  id: r.id,
  from: r.sender_id,
  text: r.text,
  photoURL: r.photo_id ? `/api/photos/${r.photo_id}` : null,
  createdAt: Number(r.created_at),
})

chatRouter.get('/threads', requireUser, async (req, res) => {
  const uid = req.user!.id
  const rows = await all(
    `select t.*,
            case when t.customer_id = ? then p.name else u.name end as other_name
     from threads t
     left join providers p on p.user_id = t.provider_id
     left join users u     on u.id      = t.customer_id
     where t.customer_id = ? or t.provider_id = ?
     order by t.updated_at desc
     limit 50`,
    [uid, uid, uid]
  )
  res.json(rows.map((r: any) => shapeThread(r, r.other_name)))
})

chatRouter.get('/threads/:id', requireUser, async (req, res) => {
  const uid = req.user!.id
  const row: any = await one(
    `select t.*,
            case when t.customer_id = ? then p.name else u.name end as other_name
     from threads t
     left join providers p on p.user_id = t.provider_id
     left join users u     on u.id      = t.customer_id
     where t.id = ?`,
    [uid, String(req.params.id)]
  )
  if (!row) return res.status(404).json({ error: 'Not found' })
  if (row.customer_id !== uid && row.provider_id !== uid) {
    return res.status(403).json({ error: 'Not your conversation' })
  }
  res.json(shapeThread(row, row.other_name))
})

/** Opens the conversation with a serviceman, or returns the existing one. */
chatRouter.post('/threads', requireUser, async (req, res) => {
  const uid = req.user!.id
  const { providerId, jobId = null, jobTitle = null } = req.body || {}
  if (!providerId) return res.status(400).json({ error: 'providerId is required' })

  // Whoever opens it, the pair is (customer, provider) — so a serviceman
  // messaging a customer about their job lands in the same thread.
  let customerId = uid
  let provider = String(providerId)
  const iAmProvider = await one('select 1 from providers where user_id = ?', [uid])
  if (iAmProvider && jobId) {
    const job: any = await one('select customer_id from jobs where id = ?', [jobId])
    if (job && job.customer_id !== uid) {
      customerId = job.customer_id
      provider = uid
    }
  }

  const id = crypto.createHash('sha1').update(`${customerId}|${provider}|${jobId || ''}`).digest('hex').slice(0, 24)
  const now = Date.now()
  await run(
    `insert or ignore into threads (id, customer_id, provider_id, job_id, job_title, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?)`,
    [id, customerId, provider, jobId, jobTitle, now, now]
  )
  res.json({ id, providerId: provider, jobId, jobTitle })
})

/**
 * Messages after `since` (a millisecond timestamp). The client passes the
 * newest message it has, so a poll returns only what is new.
 */
chatRouter.get('/threads/:id/messages', requireUser, async (req, res) => {
  const uid = req.user!.id
  const thread: any = await one('select * from threads where id = ?', [String(req.params.id)])
  if (!thread) return res.status(404).json({ error: 'Not found' })
  if (thread.customer_id !== uid && thread.provider_id !== uid) {
    return res.status(403).json({ error: 'Not your conversation' })
  }

  const since = Number(req.query.since || 0)
  const rows = await all(
    'select * from messages where thread_id = ? and created_at > ? order by created_at asc limit 300',
    [String(req.params.id), since]
  )
  res.json(rows.map(shapeMessage))
})

chatRouter.post('/threads/:id/messages', requireUser, async (req, res) => {
  const uid = req.user!.id
  const thread: any = await one('select * from threads where id = ?', [String(req.params.id)])
  if (!thread) return res.status(404).json({ error: 'Not found' })
  if (thread.customer_id !== uid && thread.provider_id !== uid) {
    return res.status(403).json({ error: 'Not your conversation' })
  }

  const text = String(req.body?.text || '').slice(0, 2000)
  const photoId = req.body?.photoURL ? String(req.body.photoURL).split('/').pop() ?? null : null
  if (!text && !photoId) return res.status(400).json({ error: 'Nothing to send' })

  const id = crypto.randomUUID()
  const now = Date.now()
  await batch([
    {
      sql: 'insert into messages (id, thread_id, sender_id, text, photo_id, created_at) values (?, ?, ?, ?, ?, ?)',
      args: [id, String(req.params.id), uid, text, photoId, now],
    },
    {
      sql: 'update threads set last_message = ?, updated_at = ? where id = ?',
      args: [photoId && !text ? '📷 Photo' : text, now, String(req.params.id)],
    },
  ])

  res.status(201).json({ id, from: uid, text, photoURL: photoId ? `/api/photos/${photoId}` : null, createdAt: now })
})
