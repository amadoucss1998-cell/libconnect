import { NextRequest, NextResponse } from 'next/server'
import { PROS } from '@/lib/db'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const filter = searchParams.get('filter') || 'All'
  const q = (searchParams.get('q') || '').toLowerCase().trim()

  let list = [...PROS]
  if (filter === 'Available') list = list.filter(p => p.online)
  else if (filter === 'Top') list.sort((a, b) => b.stars - a.stars)
  else if (filter !== 'All') list = list.filter(p => p.trade === filter)

  if (q) list = list.filter(p => `${p.name} ${p.trade} ${p.tags.join(' ')}`.toLowerCase().includes(q))

  return NextResponse.json({ pros: list })
}
