// FixIt data layer.
// Persists to Upstash Redis when UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
// (or the KV_REST_API_* names Vercel KV injects) are set. Otherwise falls back to
// an in-memory store — fine for demos, but serverless instances reset it, so add
// Redis for real persistence.

export type Pro = {
  id: number
  name: string
  ini: string
  grad: string
  trade: string
  rate: number
  stars: number
  jobs: number
  resp: string
  online: boolean
  tags: string[]
}

export type BookingStatus = 'confirmed' | 'accepted' | 'en_route' | 'in_progress' | 'completed' | 'cancelled'

export type Booking = {
  id: string
  userId: string
  proId: number
  proName: string
  trade: string
  rate: number
  date: string // ISO date (day)
  slot: string // e.g. "9:30 AM"
  description: string
  status: BookingStatus
  total: number
  rating: number | null
  createdAt: string
}

export type Message = {
  id: string
  userId: string
  from: string
  ini: string
  grad: string
  text: string
  at: string
  unread: boolean
}

export const SERVICE_FEE = 4.9

export const PROS: Pro[] = [
  { id: 0, name: 'Marcus Williams', ini: 'MW', grad: 'linear-gradient(135deg,#6366F1,#8B5CF6)', trade: 'Electrician', rate: 75, stars: 4.9, jobs: 312, resp: '12 min', online: true, tags: ['Licensed', 'Emergency'] },
  { id: 1, name: 'Priya Singh', ini: 'PS', grad: 'linear-gradient(135deg,#10B981,#14B8A6)', trade: 'Plumber', rate: 65, stars: 4.8, jobs: 287, resp: '18 min', online: true, tags: ['Licensed', 'Same-day'] },
  { id: 2, name: 'David Kim', ini: 'DK', grad: 'linear-gradient(135deg,#0EA5E9,#6366F1)', trade: 'HVAC', rate: 85, stars: 4.7, jobs: 198, resp: '25 min', online: false, tags: ['Certified', 'Warranty'] },
  { id: 3, name: 'Rosa Martinez', ini: 'RM', grad: 'linear-gradient(135deg,#EC4899,#F43F5E)', trade: 'Appliance', rate: 55, stars: 5.0, jobs: 421, resp: '9 min', online: true, tags: ['Top Pro', 'All brands'] },
  { id: 4, name: 'James Chen', ini: 'JC', grad: 'linear-gradient(135deg,#F59E0B,#D97706)', trade: 'Carpenter', rate: 70, stars: 4.6, jobs: 156, resp: '32 min', online: false, tags: ['Custom work'] },
  { id: 5, name: 'Fatima Al-Rashid', ini: 'FA', grad: 'linear-gradient(135deg,#F59E0B,#EF4444)', trade: 'Electronics', rate: 60, stars: 4.9, jobs: 264, resp: '15 min', online: true, tags: ['Phones & TVs', 'Warranty'] },
]

// ---------- storage backends ----------

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN
const hasRedis = Boolean(REDIS_URL && REDIS_TOKEN)

async function redis(cmd: (string | number)[]): Promise<unknown> {
  const res = await fetch(REDIS_URL as string, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`redis error ${res.status}`)
  const data = (await res.json()) as { result: unknown }
  return data.result
}

type MemStore = { bookings: Map<string, Booking[]>; messages: Map<string, Message[]> }
const g = globalThis as typeof globalThis & { __fixit?: MemStore }
const mem: MemStore = g.__fixit ?? { bookings: new Map(), messages: new Map() }
g.__fixit = mem

async function readJson<T>(key: string): Promise<T | null> {
  const raw = (await redis(['GET', key])) as string | null
  return raw ? (JSON.parse(raw) as T) : null
}

async function writeJson(key: string, value: unknown): Promise<void> {
  await redis(['SET', key, JSON.stringify(value)])
}

// ---------- bookings ----------

export async function getBookings(userId: string): Promise<Booking[]> {
  if (hasRedis) return (await readJson<Booking[]>(`fixit:bookings:${userId}`)) ?? []
  return mem.bookings.get(userId) ?? []
}

export async function saveBookings(userId: string, bookings: Booking[]): Promise<void> {
  if (hasRedis) return writeJson(`fixit:bookings:${userId}`, bookings)
  mem.bookings.set(userId, bookings)
}

// ---------- messages ----------

function seedMessages(userId: string): Message[] {
  const now = Date.now()
  return [
    {
      id: 'seed-1',
      userId,
      from: 'FixIt Support',
      ini: 'FX',
      grad: 'linear-gradient(135deg,#22C55E,#84CC16)',
      text: "Welcome to FixIt! Browse pros, pick a time, and we'll handle the rest.",
      at: new Date(now - 1000 * 60 * 60 * 24).toISOString(),
      unread: true,
    },
  ]
}

export async function getMessages(userId: string): Promise<Message[]> {
  if (hasRedis) {
    const existing = await readJson<Message[]>(`fixit:messages:${userId}`)
    if (existing) return existing
    const seeded = seedMessages(userId)
    await writeJson(`fixit:messages:${userId}`, seeded)
    return seeded
  }
  let msgs = mem.messages.get(userId)
  if (!msgs) {
    msgs = seedMessages(userId)
    mem.messages.set(userId, msgs)
  }
  return msgs
}

export async function saveMessages(userId: string, messages: Message[]): Promise<void> {
  if (hasRedis) return writeJson(`fixit:messages:${userId}`, messages)
  mem.messages.set(userId, messages)
}

export function newId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
}
