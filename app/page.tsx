'use client'

import { useState, useEffect, useCallback } from 'react'

const RATE = 194.5
const LC_FEE = 0.015
const WU_FEE = 0.085
const RED = '#BF0A30'
const BLUE = '#002868'
const GREEN = '#2D7D46'
const PURPLE = '#7C3AED'

function useCountUp(target: number, delay = 400) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    let raf: number
    let start: number
    const duration = 2200
    const timeout = setTimeout(() => {
      const step = (time: number) => {
        if (!start) start = time
        const p = Math.min((time - start) / duration, 1)
        const eased = 1 - Math.pow(1 - p, 3)
        setValue(Math.floor(target * eased))
        if (p < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }, delay)
    return () => { clearTimeout(timeout); cancelAnimationFrame(raf) }
  }, [target, delay])
  return value
}

export default function LibConnect() {
  const [amount, setAmount] = useState(200)
  const [email, setEmail] = useState('')
  const [joined, setJoined] = useState(false)
  const [joining, setJoining] = useState(false)
  const [activeFeature, setActiveFeature] = useState(0)

  const diaspora = useCountUp(1200000, 500)
  const remittanceM = useCountUp(700, 700)
  const countries = useCountUp(47, 900)
  const waitlist = useCountUp(10247, 1100)

  const fee = (amount * LC_FEE).toFixed(2)
  const wuFee = (amount * WU_FEE).toFixed(2)
  const receive = Math.floor((amount * (1 - LC_FEE)) * RATE).toLocaleString()

  const handleJoin = useCallback(() => {
    if (!email || !email.includes('@')) return
    setJoining(true)
    setTimeout(() => { setJoining(false); setJoined(true) }, 1200)
  }, [email])

  const features = [
    {
      emoji: '💸', name: 'Lipa', sub: 'Send Money', tagline: '1.5% fee. Not 10%.',
      color: RED, rgb: '191,10,48', stat: 'Save $170/yr',
      desc: 'Send money to Liberia in under 60 seconds. Delivered directly to Lonestar Money, Orange Money, or any Liberian bank. No lines. No delays. Pure love, delivered instantly.',
      bullets: ['Arrives in under 60 seconds', 'Lonestar & Orange Money supported', 'Bank transfers available', 'Send from US, UK, EU, CA, AU'],
    },
    {
      emoji: '🛒', name: 'Soko', sub: 'Marketplace', tagline: 'Monrovia to Minnesota.',
      color: BLUE, rgb: '0,40,104', stat: '500+ vendors',
      desc: 'Order authentic Liberian goods — palm butter, cassava leaves, check fabric, kola nuts — delivered anywhere in the world. Support Liberian vendors. Taste of home, delivered.',
      bullets: ['Authentic Liberian products only', 'International shipping included', 'Direct from Liberian sellers', 'Free shipping over $75'],
    },
    {
      emoji: '📈', name: 'Invest', sub: 'Own Liberia', tagline: 'Your diaspora dollars. Real returns.',
      color: GREEN, rgb: '45,125,70', stat: 'From $50 min',
      desc: "Invest in rubber farms, beachfront real estate, and Liberian startups starting at $50. Your diaspora dollars build the country and earn real returns. Africa's last great frontier.",
      bullets: ['Vetted & regulated opportunities', 'Monthly investor reports', 'Minimum investment just $50', 'Impact + profit combined'],
    },
    {
      emoji: '🌍', name: 'Jambo', sub: 'Community', tagline: 'Every Liberian. One place.',
      color: PURPLE, rgb: '124,58,237', stat: '180k+ members',
      desc: 'News from home. Jobs in your city. Events near you. Connect with Liberians in Minneapolis, London, Lagos, or Monrovia. Find your people anywhere in the world. Stay rooted.',
      bullets: ['Liberian news & culture', 'Job board & career network', 'Events in 47 countries', 'Direct community connection'],
    },
  ]

  const f = features[activeFeature]

  return (
    <div style={{ fontFamily: '-apple-system,"Segoe UI",system-ui,sans-serif', background: '#080810', color: '#fff', overflowX: 'hidden' }}>

      {/* NAV */}
      <nav style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 999, height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 clamp(1rem,4vw,3rem)', background: 'rgba(8,8,16,0.88)', backdropFilter: 'blur(24px)', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 38, height: 38, borderRadius: '50%', background: `linear-gradient(135deg, ${RED}, ${BLUE})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, boxShadow: '0 0 24px rgba(191,10,48,0.5)' }}>⭐</div>
          <span style={{ fontWeight: 900, fontSize: '1.2rem', letterSpacing: '-0.04em' }}>LibConnect</span>
        </div>
        <a href="#waitlist">
          <button style={{ background: RED, color: '#fff', border: 'none', padding: '0.55rem 1.35rem', borderRadius: 100, fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer', boxShadow: '0 0 24px rgba(191,10,48,0.4)' }}>Get Early Access</button>
        </a>
      </nav>

      {/* HERO */}
      <section style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '8rem clamp(1rem,4vw,3rem) 5rem', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '10%', left: '50%', transform: 'translateX(-50%)', width: 800, height: 600, background: 'radial-gradient(ellipse, rgba(191,10,48,0.18) 0%, rgba(0,40,104,0.1) 35%, transparent 65%)', pointerEvents: 'none' }} />
        <div style={{ position: 'relative', maxWidth: 900 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(191,10,48,0.1)', border: '1px solid rgba(191,10,48,0.28)', borderRadius: 100, padding: '0.4rem 1.1rem', marginBottom: '2rem', fontSize: '0.825rem', color: '#ff8080', fontWeight: 600 }}>
            <span>🇱🇷</span>
            <span>The Super-App for 1.2 Million Liberians Worldwide</span>
            <span style={{ background: RED, color: '#fff', borderRadius: 100, padding: '0.1rem 0.55rem', fontSize: '0.65rem', fontWeight: 900 }}>BETA</span>
          </div>
          <h1 style={{ fontSize: 'clamp(2.8rem,9vw,6.5rem)', fontWeight: 900, lineHeight: 1.02, letterSpacing: '-0.045em', marginBottom: '1.5rem' }}>
            Your family is in<br />
            <span style={{ background: `linear-gradient(135deg, ${RED} 0%, #ff8080 40%, #6ca0ff 75%, ${BLUE} 100%)`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>Monrovia.</span><br />
            You&apos;re in Minnesota.
          </h1>
          <p style={{ fontSize: 'clamp(1rem,2.5vw,1.3rem)', color: 'rgba(255,255,255,0.55)', lineHeight: 1.75, maxWidth: 660, margin: '0 auto 2.5rem' }}>
            LibConnect is the all-in-one super-app that lets you{' '}
            <strong style={{ color: 'rgba(255,255,255,0.9)' }}>send money in seconds</strong>,{' '}
            <strong style={{ color: 'rgba(255,255,255,0.9)' }}>shop authentic Liberian goods</strong>,{' '}
            <strong style={{ color: 'rgba(255,255,255,0.9)' }}>invest in home</strong>, and connect with 1.2 million Liberians across 47 countries.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: '3rem' }}>
            <a href="#waitlist"><button style={{ background: `linear-gradient(135deg, ${RED}, #8B0822)`, color: '#fff', border: 'none', padding: '1.05rem 2.5rem', borderRadius: 100, fontWeight: 700, fontSize: '1.05rem', cursor: 'pointer', boxShadow: '0 0 48px rgba(191,10,48,0.45)' }}>Join the Waitlist →</button></a>
            <a href="#send-money"><button style={{ background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.15)', padding: '1.05rem 2.5rem', borderRadius: 100, fontWeight: 600, fontSize: '1.05rem', cursor: 'pointer' }}>Calculate Your Savings</button></a>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '2.5rem', flexWrap: 'wrap' }}>
            {[{ i: '⭐', t: '4.9/5 from early testers' }, { i: '🔒', t: 'Bank-grade encryption' }, { i: '⚡', t: 'Arrives in under 60 seconds' }].map(x => (
              <span key={x.t} style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'rgba(255,255,255,0.35)', fontSize: '0.825rem' }}><span>{x.i}</span>{x.t}</span>
            ))}
          </div>
        </div>
      </section>

      {/* STATS */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.015)', padding: '2.75rem clamp(1rem,4vw,3rem)' }}>
        <div style={{ maxWidth: 960, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '1.5rem', textAlign: 'center' }}>
          {[
            { val: diaspora.toLocaleString() + '+', label: 'Liberians in diaspora', color: RED },
            { val: '$' + remittanceM + 'M+', label: 'Sent home annually', color: '#3B82F6' },
            { val: countries.toString(), label: 'Countries with Liberians', color: '#4ade80' },
            { val: waitlist.toLocaleString() + '+', label: 'Waitlist members', color: '#f59e0b' },
          ].map(s => (
            <div key={s.label}>
              <div style={{ fontSize: 'clamp(1.75rem,4vw,2.75rem)', fontWeight: 900, color: s.color, letterSpacing: '-0.04em' }}>{s.val}</div>
              <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem', marginTop: 4 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* SEND MONEY */}
      <section id="send-money" style={{ padding: '6rem clamp(1rem,4vw,3rem)' }}>
        <div style={{ maxWidth: 740, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
            <div style={{ display: 'inline-block', background: 'rgba(191,10,48,0.12)', border: '1px solid rgba(191,10,48,0.25)', color: '#ff8080', borderRadius: 100, padding: '0.3rem 1rem', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '1rem' }}>💸 Lipa — Send Money</div>
            <h2 style={{ fontSize: 'clamp(1.75rem,4vw,2.75rem)', fontWeight: 900, letterSpacing: '-0.04em', marginBottom: '0.75rem' }}>Stop losing money on fees</h2>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '1rem', lineHeight: 1.75 }}>Western Union charges up to 10%. We charge 1.5%. On $200/month, that&apos;s <strong style={{ color: '#4ade80' }}>$170 saved every year</strong>.</p>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 24, padding: 'clamp(1.5rem,4vw,2.5rem)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '1rem', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 16, padding: '1.25rem' }}>
                <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.3)', marginBottom: 8, fontWeight: 700, letterSpacing: '0.08em' }}>YOU SEND (USD)</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                  <span style={{ fontSize: '1.25rem', color: 'rgba(255,255,255,0.4)' }}>$</span>
                  <input type="number" value={amount} onChange={e => setAmount(Math.max(1, Number(e.target.value)))} style={{ background: 'transparent', border: 'none', outline: 'none', color: '#fff', fontSize: 'clamp(2rem,6vw,2.75rem)', fontWeight: 800, width: '100%', letterSpacing: '-0.04em' }} />
                </div>
              </div>
              <div style={{ color: 'rgba(255,255,255,0.25)', fontSize: '1.75rem', userSelect: 'none' }}>→</div>
              <div style={{ background: 'rgba(191,10,48,0.1)', border: '1px solid rgba(191,10,48,0.22)', borderRadius: 16, padding: '1.25rem' }}>
                <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.3)', marginBottom: 8, fontWeight: 700, letterSpacing: '0.08em' }}>THEY RECEIVE (LRD)</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                  <span style={{ fontSize: '1.25rem', color: 'rgba(255,120,120,0.6)' }}>L$</span>
                  <span style={{ fontSize: 'clamp(2rem,6vw,2.75rem)', fontWeight: 800, color: '#ff8080', letterSpacing: '-0.04em' }}>{receive}</span>
                </div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '0.75rem', background: 'rgba(255,255,255,0.03)', borderRadius: 14, padding: '1rem', marginBottom: '1.5rem' }}>
              {[{ label: 'LibConnect fee', value: `$${fee}`, green: true }, { label: 'Exchange rate', value: `1 USD = ${RATE} LRD`, green: false }, { label: 'Savings vs WU', value: `$${wuFee}`, green: true }].map(item => (
                <div key={item.label} style={{ textAlign: 'center' }}>
                  <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.7rem', marginBottom: 4 }}>{item.label}</div>
                  <div style={{ fontWeight: 700, color: item.green ? '#4ade80' : '#fff', fontSize: '0.9rem' }}>{item.value}</div>
                </div>
              ))}
            </div>
            <button style={{ width: '100%', background: `linear-gradient(135deg, ${RED}, #8B0822)`, color: '#fff', border: 'none', padding: '1.1rem', borderRadius: 100, fontWeight: 800, fontSize: '1.05rem', cursor: 'pointer', boxShadow: '0 0 32px rgba(191,10,48,0.35)', letterSpacing: '-0.01em' }}>
              Send ${amount} to Liberia — Only ${fee} fee
            </button>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '1.25rem', marginTop: '1rem', flexWrap: 'wrap' }}>
              {['Lonestar Money', 'Orange Money', 'Bank Transfer', 'Mobile Wallet'].map(m => (
                <span key={m} style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'rgba(255,255,255,0.28)', fontSize: '0.75rem' }}><span style={{ color: '#4ade80' }}>✓</span> {m}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" style={{ padding: '5rem clamp(1rem,4vw,3rem)', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        <div style={{ maxWidth: 1120, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
            <h2 style={{ fontSize: 'clamp(1.9rem,4.5vw,3.25rem)', fontWeight: 900, letterSpacing: '-0.04em', marginBottom: '0.75rem' }}>Everything Liberian. One app.</h2>
            <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: '1.05rem', maxWidth: 500, margin: '0 auto' }}>Built by the diaspora, for the diaspora — and for everyone in Liberia.</p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            {features.map((feat, i) => (
              <button key={feat.name} onClick={() => setActiveFeature(i)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: activeFeature === i ? `rgba(${feat.rgb},0.2)` : 'rgba(255,255,255,0.04)', border: `1px solid ${activeFeature === i ? feat.color + '55' : 'rgba(255,255,255,0.1)'}`, color: activeFeature === i ? '#fff' : 'rgba(255,255,255,0.5)', padding: '0.6rem 1.25rem', borderRadius: 100, cursor: 'pointer', fontSize: '0.875rem', fontWeight: 600, transition: 'all 0.25s' }}>
                <span>{feat.emoji}</span><span>{feat.name} — {feat.sub}</span>
              </button>
            ))}
          </div>
          <div style={{ background: `rgba(${f.rgb},0.08)`, border: `1px solid rgba(${f.rgb},0.18)`, borderRadius: 24, padding: 'clamp(1.5rem,4vw,3rem)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3rem', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '4rem', marginBottom: '1.25rem' }}>{f.emoji}</div>
              <h3 style={{ fontSize: 'clamp(1.5rem,3vw,2.25rem)', fontWeight: 900, letterSpacing: '-0.03em', marginBottom: '0.5rem' }}>{f.name} — {f.sub}</h3>
              <div style={{ color: f.color, fontWeight: 700, fontSize: '1.05rem', marginBottom: '1rem' }}>{f.tagline}</div>
              <p style={{ color: 'rgba(255,255,255,0.55)', lineHeight: 1.8, fontSize: '0.975rem', marginBottom: '1.5rem' }}>{f.desc}</p>
              <div style={{ display: 'inline-block', background: `rgba(${f.rgb},0.2)`, border: `1px solid rgba(${f.rgb},0.3)`, color: f.color, padding: '0.4rem 1rem', borderRadius: 100, fontSize: '0.85rem', fontWeight: 700 }}>{f.stat}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {f.bullets.map((b, bi) => (
                <div key={b} style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: '1rem 1.25rem' }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', background: `rgba(${f.rgb},0.25)`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: f.color, fontWeight: 900, fontSize: '0.875rem', flexShrink: 0 }}>{bi + 1}</div>
                  <span style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.9rem', fontWeight: 500 }}>{b}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* INVEST */}
      <section id="invest" style={{ padding: '6rem clamp(1rem,4vw,3rem)', borderTop: '1px solid rgba(255,255,255,0.05)', background: 'rgba(0,40,104,0.07)' }}>
        <div style={{ maxWidth: 1060, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4rem', alignItems: 'center' }}>
          <div>
            <div style={{ display: 'inline-block', background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.25)', color: '#3B82F6', borderRadius: 100, padding: '0.3rem 1rem', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '1.25rem' }}>📈 Invest — Own Liberia</div>
            <h2 style={{ fontSize: 'clamp(1.75rem,3.5vw,2.9rem)', fontWeight: 900, lineHeight: 1.1, letterSpacing: '-0.04em', marginBottom: '1.25rem' }}>The diaspora should profit from Liberia&apos;s growth</h2>
            <p style={{ color: 'rgba(255,255,255,0.5)', lineHeight: 1.8, marginBottom: '1rem', fontSize: '0.95rem' }}>Liberia has <strong style={{ color: 'rgba(255,255,255,0.85)' }}>40% of West Africa&apos;s iron ore reserves</strong>, one of the world&apos;s largest rubber outputs, and a coastline being discovered by global tourism. For decades, only foreign corporations profited.</p>
            <p style={{ color: 'rgba(255,255,255,0.5)', lineHeight: 1.8, marginBottom: '2rem', fontSize: '0.95rem' }}>LibConnect&apos;s investment platform lets diaspora Liberians invest starting at <strong style={{ color: '#4ade80' }}>$50</strong> in vetted, regulated opportunities. You earn returns. Liberia builds wealth.</p>
            <a href="/dashboard"><button style={{ background: 'rgba(0,40,104,0.7)', border: '1px solid rgba(59,130,246,0.3)', color: '#fff', padding: '0.9rem 2rem', borderRadius: 100, fontWeight: 700, cursor: 'pointer', fontSize: '0.95rem' }}>Explore Opportunities →</button></a>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
            {[
              { name: 'Nimba County Rubber Farm Portfolio', type: 'Agriculture', ret: '12.4%', min: '$50', badge: 'LIVE', pct: 57, bc: '#4ade80' },
              { name: 'Monrovia Beachfront Resort Units', type: 'Real Estate', ret: '18.2%', min: '$200', badge: 'HOT', pct: 40, bc: '#f97316' },
              { name: 'PayLib Mobile Fintech — Series A', type: 'Startup', ret: '35%+', min: '$100', badge: 'NEW', pct: 22, bc: '#3B82F6' },
              { name: 'Grand Bassa Palm Oil Co-op', type: 'Agriculture', ret: '9.8%', min: '$50', badge: 'LIVE', pct: 38, bc: '#4ade80' },
            ].map(inv => (
              <div key={inv.name} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 16, padding: '1.1rem 1.25rem', cursor: 'pointer' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.2rem' }}>{inv.name}</div>
                    <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.75rem' }}>{inv.type} · Min {inv.min}</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '1rem' }}>
                    <div style={{ color: '#4ade80', fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.02em' }}>{inv.ret}</div>
                    <div style={{ background: `${inv.bc}20`, color: inv.bc, padding: '0.1rem 0.5rem', borderRadius: 100, fontSize: '0.65rem', fontWeight: 800, marginTop: 2, display: 'inline-block' }}>{inv.badge}</div>
                  </div>
                </div>
                <div style={{ height: 4, background: 'rgba(255,255,255,0.07)', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${inv.pct}%`, background: `linear-gradient(90deg, ${inv.bc}88, ${inv.bc})`, borderRadius: 2 }} />
                </div>
                <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.25)', marginTop: 4 }}>{inv.pct}% funded</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section style={{ padding: '6rem clamp(1rem,4vw,3rem)', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        <div style={{ maxWidth: 1060, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
            <h2 style={{ fontSize: 'clamp(1.75rem,4vw,2.9rem)', fontWeight: 900, letterSpacing: '-0.04em' }}>&ldquo;This is what we&apos;ve been waiting for&rdquo;</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '1.25rem' }}>
            {[
              { name: 'Fatu Kollie', city: 'Minneapolis, MN', initials: 'FK', grad: `linear-gradient(135deg, ${RED}, #8B0822)`, text: 'I used to spend $25 sending $200 home every month. With LibConnect I spend $3. My mother receives MORE and it arrives in 30 seconds. This app changed my family\'s financial life.' },
              { name: 'Emmanuel Tarr', city: 'London, UK', initials: 'ET', grad: `linear-gradient(135deg, ${BLUE}, #001440)`, text: 'I invested $500 in the rubber farm portfolio 6 months ago. Already seeing 11.2% returns with monthly photo updates from the actual farm. For the first time, I\'m investing in home.' },
              { name: 'Korto Mulbah', city: 'Atlanta, GA', initials: 'KM', grad: `linear-gradient(135deg, ${GREEN}, #1a4d2b)`, text: 'The Soko marketplace is everything. Palm butter, check fabric, Liberian cookbooks. I cried when my first order arrived — it tasted exactly like my grandmother\'s kitchen in Monrovia.' },
            ].map(t => (
              <div key={t.name} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: '1.75rem' }}>
                <div style={{ display: 'flex', gap: 2, marginBottom: '1rem' }}>
                  {'★★★★★'.split('').map((s, i) => <span key={i} style={{ color: '#f59e0b', fontSize: '0.875rem' }}>{s}</span>)}
                </div>
                <p style={{ color: 'rgba(255,255,255,0.65)', lineHeight: 1.8, marginBottom: '1.25rem', fontSize: '0.875rem' }}>&ldquo;{t.text}&rdquo;</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 40, height: 40, borderRadius: '50%', background: t.grad, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.9rem', flexShrink: 0 }}>{t.initials}</div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{t.name}</div>
                    <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.775rem' }}>{t.city}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WAITLIST */}
      <section id="waitlist" style={{ padding: '7rem clamp(1rem,4vw,3rem)', textAlign: 'center', position: 'relative', overflow: 'hidden', borderTop: '1px solid rgba(255,255,255,0.05)', background: 'rgba(191,10,48,0.04)' }}>
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width: 700, height: 500, background: 'radial-gradient(ellipse, rgba(191,10,48,0.15) 0%, transparent 65%)', pointerEvents: 'none' }} />
        <div style={{ position: 'relative', maxWidth: 620, margin: '0 auto' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: '1.25rem' }}>🇱🇷</div>
          <h2 style={{ fontSize: 'clamp(2rem,5vw,3.75rem)', fontWeight: 900, letterSpacing: '-0.045em', lineHeight: 1.05, marginBottom: '1rem' }}>
            Join the waitlist.<br />
            <span style={{ background: `linear-gradient(135deg, ${RED}, #ff8080)`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>Shape the future.</span>
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.5)', marginBottom: '2.25rem', fontSize: '1.05rem', lineHeight: 1.75 }}>
            The first <strong style={{ color: '#4ade80' }}>10,000 members get zero fees for life</strong> on remittances and first access to every investment opportunity. Launching Q2 2026.
          </p>
          {joined ? (
            <div style={{ background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.3)', borderRadius: 16, padding: '1.5rem', color: '#4ade80', fontWeight: 700, fontSize: '1.1rem' }}>🎉 You&apos;re on the list! We&apos;ll be in touch soon.</div>
          ) : (
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleJoin()} placeholder="your@email.com" style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.16)', color: '#fff', padding: '0.9rem 1.5rem', borderRadius: 100, fontSize: '1rem', outline: 'none', width: 300 }} />
              <button onClick={handleJoin} disabled={joining} style={{ background: `linear-gradient(135deg, ${RED}, #8B0822)`, color: '#fff', border: 'none', padding: '0.9rem 2rem', borderRadius: 100, fontWeight: 700, fontSize: '1rem', cursor: joining ? 'wait' : 'pointer', boxShadow: '0 0 32px rgba(191,10,48,0.4)', opacity: joining ? 0.7 : 1 }}>{joining ? 'Joining...' : 'Get Early Access →'}</button>
            </div>
          )}
          <p style={{ color: 'rgba(255,255,255,0.2)', fontSize: '0.775rem', marginTop: '1rem' }}>No spam. Unsubscribe anytime. Your data is protected.</p>
        </div>
      </section>

      {/* FOOTER */}
      <footer style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '2.5rem clamp(1rem,4vw,3rem)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: '50%', background: `linear-gradient(135deg, ${RED}, ${BLUE})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>⭐</div>
          <div>
            <div style={{ fontWeight: 900, fontSize: '0.95rem' }}>LibConnect</div>
            <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem' }}>Built for Liberians. Powered by love for home.</div>
          </div>
        </div>
        <div style={{ color: 'rgba(255,255,255,0.22)', fontSize: '0.8rem' }}>© 2025 LibConnect Inc. · Monrovia · Minneapolis · London</div>
        <div style={{ display: 'flex', gap: '1.5rem', color: 'rgba(255,255,255,0.35)', fontSize: '0.8rem' }}>
          {['Privacy', 'Terms', 'Contact', 'Investors'].map(l => <a key={l} href="#">{l}</a>)}
        </div>
      </footer>
    </div>
  )
}
