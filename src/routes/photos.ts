/**
 * Photo storage.
 *
 * Images live in the database as compressed JPEG blobs. The browser already
 * shrinks each one to a couple of hundred kilobytes before it is sent, which
 * SQLite stores comfortably and which keeps the whole app on one service
 * instead of adding a bucket to configure, secure and pay for.
 *
 * If the library ever outgrows this, swap this module for Vercel Blob or S3:
 * nothing else refers to the bytes, only to `/api/photos/<id>`.
 */

import { raw } from 'express'
import { Router } from '../http.ts'
import crypto from 'node:crypto'
import { one, run } from '../db.ts'
import { requireUser } from '../auth.ts'

export const photosRouter = Router()

const MAX_BYTES = 3 * 1024 * 1024

photosRouter.post(
  '/photos',
  requireUser,
  raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: MAX_BYTES }),
  async (req, res) => {
    const body = req.body as Buffer
    if (!Buffer.isBuffer(body) || !body.length) {
      return res.status(400).json({ error: 'Send the image as the raw request body' })
    }

    const id = crypto.randomUUID()
    await run(
      'insert into photos (id, owner_id, mime, width, height, bytes, created_at) values (?, ?, ?, ?, ?, ?, ?)',
      [
        id,
        req.user!.id,
        req.get('content-type') || 'image/jpeg',
        Number(req.query.w) || null,
        Number(req.query.h) || null,
        body,
        Date.now(),
      ]
    )
    res.status(201).json({ id, url: `/api/photos/${id}` })
  }
)

photosRouter.get('/photos/:id', async (req, res) => {
  const row: any = await one('select mime, bytes from photos where id = ?', [String(req.params.id)])
  if (!row) return res.status(404).json({ error: 'Not found' })

  // Photo ids are random and the bytes never change, so this can cache hard.
  res.setHeader('content-type', row.mime || 'image/jpeg')
  res.setHeader('cache-control', 'public, max-age=31536000, immutable')
  res.send(Buffer.from(row.bytes))
})
