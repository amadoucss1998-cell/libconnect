'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

type Pro = {
  id: number; name: string; ini: string; grad: string; trade: string
  rate: number; stars: number; jobs: number; resp: string; online: boolean; tags: string[]
}
type Booking = {
  id: string; proId: number; proName: string; trade: string; rate: number
  date: string; slot: string; description: string
  status: 'confirmed' | 'accepted' | 'en_route' | 'in_progress' | 'completed' | 'cancelled'
  total: number; rating: number | null; createdAt: string
}
type Message = { id: string; from: string; ini: string; grad: string; text: string; at: string; unread: boolean }

type Tab = 'home' | 'browse' | 'bookings' | 'messages' | 'profile'

const FILTERS = ['All', 'Available', 'Top', 'Electrician', 'Plumber', 'HVAC', 'Appliance', 'Electronics', 'Carpenter']
const FILTER_LABEL: Record<string, string> = { All: 'All', Available: '🟢 Available now', Top: '⭐ Top rated' }
const CATS = [
  { t: 'Electrician', e: '⚡', tint: 'rgba(255,176,32,.16)' },
  { t: 'Plumber', e: '🚿', tint: 'rgba(56,189,248,.16)' },
  { t: 'HVAC', e: '❄️', tint: 'rgba(167,139,250,.16)' },
  { t: 'Appliance', e: '🔌', tint: 'rgba(0,227,156,.14)' },
  { t: 'Electronics', e: '📱', tint: 'rgba(255,46,136,.15)' },
  { t: 'Carpenter', e: '🪚', tint: 'rgba(255,77,28,.15)' },
  { t: 'Painter', e: '🎨', tint: 'rgba(56,189,248,.14)' },
  { t: 'Mover', e: '📦', tint: 'rgba(255,176,32,.14)' },
]
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const SLOTS = ['8:00 AM', '9:30 AM', '11:00 AM', '1:00 PM', '2:30 PM', '4:00 PM']
const STEP: Record<Booking['status'], number> = { confirmed: 1, accepted: 2, en_route: 3, in_progress: 4, completed: 5, cancelled: 0 }
const NEXT_STATUS: Partial<Record<Booking['status'], Booking['status']>> = {
  confirmed: 'accepted', accepted: 'en_route', en_route: 'in_progress', in_progress: 'completed',
}
const STATUS_LABEL: Record<Booking['status'], string> = {
  confirmed: 'Booking confirmed', accepted: 'Pro accepted', en_route: 'Pro en route',
  in_progress: 'Job in progress', completed: 'Completed', cancelled: 'Cancelled',
}

function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.round(hrs / 24)}d ago`
}

export default function FixIt() {
  const [uid, setUid] = useState('')
  const [tab, setTab] = useState<Tab>('home')
  const [pros, setPros] = useState<Pro[]>([])
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [bookings, setBookings] = useState<Booking[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [bkTab, setBkTab] = useState<'active' | 'done'>('active')
  const [sheetPro, setSheetPro] = useState<Pro | null>(null)
  const [pickedDay, setPickedDay] = useState(0)
  const [pickedSlot, setPickedSlot] = useState<string | null>(null)
  const [desc, setDesc] = useState('')
  const [busy, setBusy] = useState(false)
  const [toastMsg, setToastMsg] = useState('')
  const toastTimer = useRef<ReturnType<typeof setTimeout>>()

  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToastMsg(''), 2400)
  }, [])

  // stable anonymous user id
  useEffect(() => {
    try {
      let id = localStorage.getItem('fixit-uid')
      if (!id) {
        id = crypto.randomUUID()
        localStorage.setItem('fixit-uid', id)
      }
      setUid(id)
    } catch {
      setUid('guest')
    }
  }, [])

  const loadPros = useCallback(async (f: string, q: string) => {
    const res = await fetch(`/api/pros?filter=${encodeURIComponent(f)}&q=${encodeURIComponent(q)}`)
    const data = await res.json()
    setPros(data.pros ?? [])
  }, [])

  const loadBookings = useCallback(async (id: string) => {
    const res = await fetch(`/api/bookings?userId=${encodeURIComponent(id)}`, { cache: 'no-store' })
    const data = await res.json()
    setBookings(data.bookings ?? [])
  }, [])

  const loadMessages = useCallback(async (id: string) => {
    const res = await fetch(`/api/messages?userId=${encodeURIComponent(id)}`, { cache: 'no-store' })
    const data = await res.json()
    setMessages(data.messages ?? [])
  }, [])

  useEffect(() => { loadPros(filter, query) }, [filter, query, loadPros])
  useEffect(() => {
    if (!uid) return
    loadBookings(uid)
    loadMessages(uid)
  }, [uid, loadBookings, loadMessages])

  const featured = useMemo(() => [...pros].sort((a, b) => b.stars - a.stars).slice(0, 4), [pros])
  const active = useMemo(() => bookings.filter(b => !['completed', 'cancelled'].includes(b.status)), [bookings])
  const done = useMemo(() => bookings.filter(b => ['completed', 'cancelled'].includes(b.status)), [bookings])
  const unread = useMemo(() => messages.filter(m => m.unread).length, [messages])

  const go = useCallback((t: Tab) => {
    setTab(t)
    window.scrollTo({ top: 0 })
    if (t === 'messages' && uid && messages.some(m => m.unread)) {
      fetch('/api/messages', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: uid }) })
        .then(() => setMessages(ms => ms.map(m => ({ ...m, unread: false }))))
    }
  }, [uid, messages])

  const openSheet = (p: Pro) => { setSheetPro(p); setPickedDay(0); setPickedSlot(null); setDesc('') }

  const confirmBooking = async () => {
    if (!sheetPro || !pickedSlot) { toast('Pick a time slot first'); return }
    setBusy(true)
    try {
      const d = new Date()
      d.setDate(d.getDate() + pickedDay)
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: uid, proId: sheetPro.id, date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), slot: pickedSlot, description: desc }),
      })
      if (!res.ok) throw new Error()
      setSheetPro(null)
      toast(`Booked ${sheetPro.name.split(' ')[0]} — ${pickedSlot}`)
      await Promise.all([loadBookings(uid), loadMessages(uid)])
      setBkTab('active')
      setTimeout(() => go('bookings'), 700)
    } catch {
      toast('Booking failed — try again')
    } finally {
      setBusy(false)
    }
  }

  const patchBooking = async (id: string, patch: { status?: Booking['status']; rating?: number }) => {
    const res = await fetch(`/api/bookings/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: uid, ...patch }),
    })
    if (res.ok) await loadBookings(uid)
  }

  const proById = (id: number) => pros.find(p => p.id === id)
  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() + i)
    return { day: i === 0 ? 'TODAY' : DAYS[d.getDay()], num: d.getDate() }
  }), [])

  return (
    <div className="phone">
      <div className="glow" /><div className="glow2" /><div className="glow3" />

      {/* HOME */}
      <div className={`panel${tab === 'home' ? ' on' : ''}`}>
        <div className="hdr r1">
          <div>
            <div className="hi">Good morning 👋</div>
            <div className="name">What needs <em>fixing?</em></div>
          </div>
          <button className="bell" onClick={() => toast('No new notifications')} aria-label="Notifications">
            <svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>
            {unread > 0 && <span className="dot" />}
          </button>
        </div>
        <div className="search r2">
          <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
          <input
            placeholder="Search plumbers, electricians, TV repair…"
            onKeyDown={e => {
              if (e.key === 'Enter') { setQuery((e.target as HTMLInputElement).value); setFilter('All'); go('browse') }
            }}
          />
          <span className="mic">🎙️</span>
        </div>
        <div className="sec r3">
          <div className="sec-h"><h2>Categories</h2><a onClick={() => { setFilter('All'); go('browse') }}>See all</a></div>
          <div className="cats">
            {CATS.map(c => (
              <button key={c.t} className="cat" onClick={() => { setFilter(FILTERS.includes(c.t) ? c.t : 'All'); setQuery(''); go('browse') }}>
                <span className="ico" style={{ background: c.tint }}>{c.e}</span>
                <span className="lbl">{c.t === 'Appliance' ? 'Appliances' : c.t === 'Carpenter' ? 'Carpentry' : c.t === 'Painter' ? 'Painting' : c.t === 'Mover' ? 'Moving' : c.t}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="sec r4" style={{ padding: 0 }}>
          <div className="sec-h" style={{ padding: '0 20px' }}><h2>Top rated near you</h2><a onClick={() => go('browse')}>View all</a></div>
          <div className="hscroll">
            {featured.map(p => (
              <div className="procard" key={p.id}>
                {p.online && <span className="on-dot">LIVE</span>}
                <div className="av" style={{ background: p.grad }}>{p.ini}</div>
                <div className="nm">{p.name.split(' ')[0]}</div>
                <div className="tr">{p.trade}</div>
                <div className="rt">★ {p.stars.toFixed(1)} <span style={{ color: 'var(--faint)', fontWeight: 500 }}>({p.jobs})</span></div>
                <div className="pr">${p.rate}<span>/hr</span></div>
                <button className="bk" onClick={() => openSheet(p)}>Book now</button>
              </div>
            ))}
          </div>
        </div>
        <div className="sec r5">
          <div className="stats">
            <div className="stat"><div className="v">2,400+</div><div className="k">Verified pros</div></div>
            <div className="stat"><div className="v">18 min</div><div className="k">Avg response</div></div>
            <div className="stat"><div className="v">4.8★</div><div className="k">Avg rating</div></div>
          </div>
        </div>
        <div className="banner r5">
          <h3>Broken today?<br />Fixed today.</h3>
          <p>Same-day emergency repairs from vetted pros. No callout fee this week.</p>
          <button onClick={() => go('browse')}>Find a pro now →</button>
        </div>
      </div>

      {/* BROWSE */}
      <div className={`panel${tab === 'browse' ? ' on' : ''}`}>
        <div className="hdr">
          <div><div className="name">Browse <em>Pros</em></div><div className="hi">{pros.length} pros available</div></div>
          <div className="avatar">ME</div>
        </div>
        <div className="chips">
          {FILTERS.map(f => (
            <button key={f} className={`chip${filter === f ? ' on' : ''}`} onClick={() => { setFilter(f); setQuery('') }}>
              {FILTER_LABEL[f] ?? f}
            </button>
          ))}
        </div>
        <div className="plist">
          {pros.length === 0 && <div className="empty"><div className="e">🔍</div>No pros match this filter</div>}
          {pros.map(p => (
            <div className="prow" key={p.id}>
              <div className="row1">
                <div className="av" style={{ background: p.grad }}>{p.ini}{p.online && <span className="od" />}</div>
                <div className="mid">
                  <div className="nm">{p.name}<svg className="vf" viewBox="0 0 24 24" fill="#FFB020"><path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.3 7.2 16.9l.9-5.4L4.2 7.7l5.4-.8z" /></svg></div>
                  <div className="tr">{p.trade} · {p.tags.join(' · ')}</div>
                </div>
                <div className="pr">${p.rate}<span>per hour</span></div>
              </div>
              <div className="row2">
                <span className="pill gold">★ {p.stars.toFixed(1)}</span>
                <span className="pill">{p.jobs} jobs</span>
                <span className={`pill${p.online ? ' green' : ''}`}>{p.online ? '● Available' : `⏱ ${p.resp}`}</span>
                <button className="bk" onClick={() => openSheet(p)}>Book</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* BOOKINGS */}
      <div className={`panel${tab === 'bookings' ? ' on' : ''}`}>
        <div className="hdr">
          <div><div className="name">My <em>Bookings</em></div><div className="hi">{active.length} active {active.length === 1 ? 'job' : 'jobs'}</div></div>
          <div className="avatar">ME</div>
        </div>
        <div className="subtabs">
          <button className={`subtab${bkTab === 'active' ? ' on' : ''}`} onClick={() => setBkTab('active')}>Active</button>
          <button className={`subtab${bkTab === 'done' ? ' on' : ''}`} onClick={() => setBkTab('done')}>Completed</button>
        </div>
        {bkTab === 'active' && (
          <>
            {active.length === 0 && <div className="empty"><div className="e">🗓️</div>No active jobs yet.<br />Book a pro from the Browse tab!</div>}
            {active.map(b => {
              const step = STEP[b.status]
              const pro = proById(b.proId)
              return (
                <div className="bkcard" key={b.id}>
                  <div className="top"><span className="st">{STATUS_LABEL[b.status]}</span><span className="id">#{b.id}</span></div>
                  {b.status === 'en_route' && (
                    <div className="map">
                      <svg viewBox="0 0 400 110" preserveAspectRatio="none"><path className="route" d="M30 82 C110 70, 150 88, 210 62 S 330 30, 358 40" /></svg>
                      <div className="van" style={{ left: 16, top: 62 }}>🚐</div>
                      <div className="pin">📍</div>
                      <div className="eta">On the way · live location shared</div>
                    </div>
                  )}
                  <div className="body">
                    <div className="who">
                      <div className="av" style={{ background: pro?.grad ?? 'var(--grad)' }}>{pro?.ini ?? b.proName.split(' ').map(w => w[0]).join('')}</div>
                      <div>
                        <div className="nm">{b.proName}</div>
                        <div className="jb">{b.description || b.trade} · {b.date}, {b.slot}</div>
                      </div>
                      <div className="acts">
                        <button className="cbtn hot" onClick={() => toast(`Calling ${b.proName.split(' ')[0]}…`)}>📞</button>
                        <button className="cbtn" onClick={() => go('messages')}>💬</button>
                      </div>
                    </div>
                    <div className="tl">
                      {(['Booking confirmed', 'Pro accepted the job', 'On the way to you', 'Job in progress'] as const).map((label, i) => {
                        const n = i + 1
                        const cls = n < step ? ' done' : n === step ? ' now' : ''
                        return (
                          <div className={`tl-step${cls}`} key={label}>
                            <div className="tl-rail"><div className="tl-dot" />{n < 4 && <div className="tl-line" />}</div>
                            <div className="tl-txt" style={n === 4 ? { paddingBottom: 0 } : undefined}>
                              <div className="t">{label}</div>
                              <div className="s">{n === 4 ? `Est. total $${b.total.toFixed(2)}` : n === step ? 'Happening now' : n < step ? 'Done' : 'Up next'}</div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    <div style={{ display: 'flex', gap: 9, marginTop: 16 }}>
                      {NEXT_STATUS[b.status] && (
                        <button className="rb-adv" onClick={() => patchBooking(b.id, { status: NEXT_STATUS[b.status]! })}>
                          Simulate pro update →
                        </button>
                      )}
                      <button className="rb-cancel" onClick={() => patchBooking(b.id, { status: 'cancelled' })}>Cancel</button>
                    </div>
                  </div>
                </div>
              )
            })}
          </>
        )}
        {bkTab === 'done' && (
          <>
            {done.length === 0 && <div className="empty"><div className="e">✅</div>Completed jobs will show up here</div>}
            {done.map(b => {
              const pro = proById(b.proId)
              return (
                <div className="donecard" key={b.id}>
                  <div className="av" style={{ background: pro?.grad ?? 'var(--grad)' }}>{pro?.ini}</div>
                  <div className="mid">
                    <div className="nm">{b.proName}</div>
                    <div className="jb">{b.description || b.trade} · {b.date}</div>
                    {b.status === 'cancelled' ? (
                      <div className="rt" style={{ color: '#F87171' }}>Cancelled</div>
                    ) : b.rating ? (
                      <div className="rt">{'★'.repeat(b.rating)}{'☆'.repeat(5 - b.rating)} You rated {b.rating}.0</div>
                    ) : (
                      <div className="rt" style={{ display: 'flex', gap: 3 }}>
                        {[1, 2, 3, 4, 5].map(n => (
                          <button key={n} onClick={() => patchBooking(b.id, { rating: n })} style={{ color: 'var(--gold)', fontSize: 15 }} aria-label={`Rate ${n} stars`}>☆</button>
                        ))}
                      </div>
                    )}
                  </div>
                  {pro && <button className="rb" onClick={() => openSheet(pro)}>Rebook</button>}
                </div>
              )
            })}
          </>
        )}
      </div>

      {/* MESSAGES */}
      <div className={`panel${tab === 'messages' ? ' on' : ''}`}>
        <div className="hdr">
          <div><div className="name">Messa<em>ges</em></div><div className="hi">{unread} unread</div></div>
          <div className="avatar">ME</div>
        </div>
        <div className="msgs">
          {messages.length === 0 && <div className="empty"><div className="e">💬</div>No messages yet</div>}
          {messages.map(m => (
            <div className={`msg${m.unread ? ' unread' : ''}`} key={m.id}>
              <div className="av" style={{ background: m.grad }}>{m.ini}</div>
              <div className="mid"><div className="nm">{m.from}</div><div className="pv">{m.text}</div></div>
              <div className="right">
                <span className="tm">{timeAgo(m.at)}</span>
                {m.unread && <span className="cnt">1</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* PROFILE */}
      <div className={`panel${tab === 'profile' ? ' on' : ''}`}>
        <div className="hdr"><div><div className="name">Pro<em>file</em></div></div></div>
        <div className="pf-head">
          <div className="pf-av">ME</div>
          <div className="pf-badge">VERIFIED</div>
          <div className="pf-nm">FixIt Member</div>
          <div className="pf-em">Guest account · id {uid.slice(0, 8)}</div>
        </div>
        <div className="pf-stats">
          <div className="pf-stat"><div className="v">{bookings.length}</div><div className="k">Bookings</div></div>
          <div className="pf-stat"><div className="v">{done.filter(b => b.rating).length}</div><div className="k">Reviews</div></div>
          <div className="pf-stat"><div className="v">{active.length}</div><div className="k">Active</div></div>
        </div>
        <div className="pf-group">
          <div className="pf-row" onClick={() => toast('Coming soon')}><span className="ic">📍</span>Saved addresses<span className="ch">›</span></div>
          <div className="pf-row" onClick={() => toast('Coming soon')}><span className="ic">💳</span>Payment methods<span className="ch">›</span></div>
          <div className="pf-row" onClick={() => toast('Coming soon')}><span className="ic">🏷️</span>Promo codes<span className="ch">›</span></div>
        </div>
        <div className="pf-group">
          <ToggleRow icon="🔔" label="Push notifications" initial />
          <ToggleRow icon="📧" label="Email updates" />
          <ToggleRow icon="📡" label="Share live location with pro" initial />
        </div>
        <div className="pf-group">
          <div className="pf-row" onClick={() => toast('Pro onboarding coming soon')}><span className="ic">🛠️</span>Become a FixIt Pro<span className="ch">›</span></div>
          <div className="pf-row" onClick={() => toast('support@fixit.app')}><span className="ic">❓</span>Help &amp; support<span className="ch">›</span></div>
        </div>
      </div>

      {/* TAB BAR */}
      <nav className="tabbar">
        <TabBtn on={tab === 'home'} label="Home" onClick={() => go('home')}>
          <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22V12h6v10" />
        </TabBtn>
        <TabBtn on={tab === 'browse'} label="Browse" onClick={() => go('browse')}>
          <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
        </TabBtn>
        <TabBtn on={tab === 'bookings'} label="Bookings" onClick={() => go('bookings')} dot={active.length > 0}>
          <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
        </TabBtn>
        <TabBtn on={tab === 'messages'} label="Messages" onClick={() => go('messages')} dot={unread > 0}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </TabBtn>
        <TabBtn on={tab === 'profile'} label="Profile" onClick={() => go('profile')}>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
        </TabBtn>
      </nav>

      {/* BOOKING SHEET */}
      <div className={`sheet-bg${sheetPro ? ' on' : ''}`} onClick={() => setSheetPro(null)} />
      <div className={`sheet${sheetPro ? ' on' : ''}`}>
        {sheetPro && (
          <>
            <div className="grab" />
            <div className="sh-pro">
              <div className="av" style={{ background: sheetPro.grad }}>{sheetPro.ini}</div>
              <div><div className="nm">{sheetPro.name}</div><div className="dt">{sheetPro.trade} · responds in ~{sheetPro.resp}</div></div>
              <div className="rt">★ {sheetPro.stars.toFixed(1)}</div>
            </div>
            <div className="lb">Pick a day</div>
            <div className="dates">
              {dates.map((d, i) => (
                <button key={i} className={`date${pickedDay === i ? ' on' : ''}`} onClick={() => setPickedDay(i)}>
                  <div className="d">{d.day}</div><div className="n">{d.num}</div>
                </button>
              ))}
            </div>
            <div className="lb">Available slots</div>
            <div className="slots">
              {SLOTS.map((s, i) => (
                <button key={s} className={`slot${pickedSlot === s ? ' on' : ''}${i === 1 || i === 4 ? ' off' : ''}`} onClick={() => setPickedSlot(s)}>{s}</button>
              ))}
            </div>
            <div className="lb">Describe the problem</div>
            <textarea value={desc} onChange={e => setDesc(e.target.value)} placeholder="e.g. The kitchen outlet sparks when I plug in the kettle…" />
            <div className="bill">
              <div className="li"><span>Hourly rate × 1 hr</span><span>${sheetPro.rate.toFixed(2)}</span></div>
              <div className="li"><span>Service fee</span><span>$4.90</span></div>
              <div className="li"><span>Callout fee</span><span style={{ color: 'var(--green)', fontWeight: 700 }}>FREE this week</span></div>
              <div className="li tot"><span>Estimated total</span><b>${(sheetPro.rate + 4.9).toFixed(2)}</b></div>
            </div>
            <button className="cta" disabled={busy} onClick={confirmBooking}>{busy ? 'Booking…' : 'Confirm booking'}</button>
          </>
        )}
      </div>

      <div className={`toast${toastMsg ? ' on' : ''}`}>{toastMsg}</div>
    </div>
  )
}

function TabBtn({ on, label, onClick, dot, children }: { on: boolean; label: string; onClick: () => void; dot?: boolean; children: React.ReactNode }) {
  return (
    <button className={`tab${on ? ' on' : ''}`} onClick={onClick}>
      <svg viewBox="0 0 24 24">{children}</svg>{label}
      {dot && <span className="dot" />}
    </button>
  )
}

function ToggleRow({ icon, label, initial = false }: { icon: string; label: string; initial?: boolean }) {
  const [on, setOn] = useState(initial)
  return (
    <div className="pf-row">
      <span className="ic">{icon}</span>{label}
      <button className={`toggle${on ? ' on' : ''}`} onClick={() => setOn(v => !v)} aria-label={`Toggle ${label}`} />
    </div>
  )
}
