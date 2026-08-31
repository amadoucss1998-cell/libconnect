import { NextRequest, NextResponse } from 'next/server'
import { getMessages, saveMessages, newId } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const userId = new URL(req.url).searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'userId is required' }, { status: 400 })
  const messages = await getMessages(userId)
  return NextResponse.json({ messages: messages.sort((a, b) => b.at.localeCompare(a.at)) })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const { userId, text } = body ?? {}
  if (!userId || !text) return NextResponse.json({ error: 'userId and text are required' }, { status: 400 })

  const messages = await getMessages(userId)
  messages.push({
    id: newId('m'),
    userId,
    from: 'You',
    ini: 'ME',
    grad: 'linear-gradient(135deg,#FF4D1C,#FF2E88)',
    text: String(text).slice(0, 1000),
    at: new Date().toISOString(),
    unread: false,
  })
  await saveMessages(userId, messages)
  return NextResponse.json({ ok: true }, { status: 201 })
}

// mark all read
export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const { userId } = body ?? {}
  if (!userId) return NextResponse.json({ error: 'userId is required' }, { status: 400 })
  const messages = await getMessages(userId)
  messages.forEach(m => { m.unread = false })
  await saveMessages(userId, messages)
  return NextResponse.json({ ok: true })
}
