import { NextRequest, NextResponse } from 'next/server'
import { getBookings, saveBookings, type BookingStatus } from '@/lib/db'

export const dynamic = 'force-dynamic'

const ALLOWED: BookingStatus[] = ['confirmed', 'accepted', 'en_route', 'in_progress', 'completed', 'cancelled']

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => null)
  const { userId, status, rating } = body ?? {}
  if (!userId) return NextResponse.json({ error: 'userId is required' }, { status: 400 })

  const bookings = await getBookings(userId)
  const booking = bookings.find(b => b.id === params.id)
  if (!booking) return NextResponse.json({ error: 'booking not found' }, { status: 404 })

  if (status) {
    if (!ALLOWED.includes(status)) return NextResponse.json({ error: 'invalid status' }, { status: 400 })
    booking.status = status
  }
  if (typeof rating === 'number') {
    booking.rating = Math.min(5, Math.max(1, Math.round(rating)))
  }

  await saveBookings(userId, bookings)
  return NextResponse.json({ booking })
}
