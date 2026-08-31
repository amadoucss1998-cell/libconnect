import { NextRequest, NextResponse } from 'next/server'
import { PROS, SERVICE_FEE, getBookings, saveBookings, getMessages, saveMessages, newId, type Booking } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const userId = new URL(req.url).searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'userId is required' }, { status: 400 })
  const bookings = await getBookings(userId)
  return NextResponse.json({ bookings: bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const { userId, proId, date, slot, description = '' } = body ?? {}
  if (!userId || typeof proId !== 'number' || !date || !slot) {
    return NextResponse.json({ error: 'userId, proId, date and slot are required' }, { status: 400 })
  }
  const pro = PROS.find(p => p.id === proId)
  if (!pro) return NextResponse.json({ error: 'unknown pro' }, { status: 404 })

  const booking: Booking = {
    id: newId('FX'),
    userId,
    proId: pro.id,
    proName: pro.name,
    trade: pro.trade,
    rate: pro.rate,
    date,
    slot,
    description: String(description).slice(0, 500),
    status: 'confirmed',
    total: Math.round((pro.rate + SERVICE_FEE) * 100) / 100,
    rating: null,
    createdAt: new Date().toISOString(),
  }

  const bookings = await getBookings(userId)
  bookings.push(booking)
  await saveBookings(userId, bookings)

  // drop a confirmation message from the pro into the inbox
  const messages = await getMessages(userId)
  messages.push({
    id: newId('m'),
    userId,
    from: pro.name,
    ini: pro.ini,
    grad: pro.grad,
    text: `Thanks for booking! I'll see you on ${date} at ${slot}. Reply here if anything changes.`,
    at: new Date().toISOString(),
    unread: true,
  })
  await saveMessages(userId, messages)

  return NextResponse.json({ booking }, { status: 201 })
}
