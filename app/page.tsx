'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'

const PURPLE = '#7C3AED'
const PURPLE_LIGHT = '#A855F7'
const PINK = '#EC4899'
const CYAN = '#06B6D4'
const BG = '#050510'
const BG2 = '#0a0a1a'

function useCountUp(target: number, duration = 2000) {
  const [val, setVal] = useState(0)
  useEffect(() => {
    let start = 0
    const step = (timestamp: number) => {
      if (!start) start = timestamp
      const progress = Math.min((timestamp - start) / duration, 1)
      setVal(Math.floor(progress * target))
      if (progress < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [target, duration])
  return val
}

const exampleVideos = [
  { id: 1, prompt: 'A lone astronaut walks across a crimson Martian desert, dust swirling in slow motion', duration: '5s', style: 'Cinematic', gradient: 'linear-gradient(135deg, #1a0530, #3d1060)' },
  { id: 2, prompt: 'Neon-lit Tokyo street at night, rain falling, reflections on wet pavement', duration: '5s', style: 'Photorealistic', gradient: 'linear-gradient(135deg, #001a3d, #003d8f)' },
  { id: 3, prompt: 'Giant whale breaching through clouds above a misty mountain range at golden hour', duration: '5s', style: 'Dreamlike', gradient: 'linear-gradient(135deg, #0d3025, #1a6040)' },
  { id: 4, prompt: 'A robot painter creating a masterpiece in a sunlit Parisian atelier', duration: '5s', style: 'Artistic', gradient: 'linear-gradient(135deg, #3d1a00, #8f3d00)' },
  { id: 5, prompt: 'Ancient temple emerging from dense jungle fog, vines and bioluminescent flowers', duration: '5s', style: 'Fantasy', gradient: 'linear-gradient(135deg, #1a0030, #4d0080)' },
  { id: 6, prompt: 'Slow-motion coffee pour from above, liquid spiraling into dark espresso', duration: '5s', style: 'Commercial', gradient: 'linear-gradient(135deg, #1a0d00, #4d2600)' },
]

const models = [
  {
    name: 'Wan 2.1 T2V',
    badge: 'Text to Video',
    badgeColor: PURPLE,
    score: '86.22%',
    scoreLabel: 'VBench Score',
    desc: 'Best-in-class text-to-video generation. Type your vision, get a cinematic clip. Supports 480p and 720p at up to 81 frames.',
    icon: '🎬',
    features: ['480p & 720p output', '81 frames max', 'Multiple aspect ratios', 'Open source weights'],
  },
  {
    name: 'Wan 2.1 I2V',
    badge: 'Image to Video',
    badgeColor: PINK,
    score: '84.8%',
    scoreLabel: 'VBench-I2V',
    desc: 'Animate any image into a fluid, realistic video. Upload a photo and watch it come alive with consistent motion.',
    icon: '🖼️',
    features: ['Photo animation', 'Consistent identity', 'Natural motion', 'Up to 5 seconds'],
  },
  {
    name: 'Wan 2.6',
    badge: 'Latest',
    badgeColor: CYAN,
    score: '#1',
    scoreLabel: 'Open Source',
    desc: 'The most advanced open-source video model. 600M parameter distilled model for ultra-fast generation without sacrificing quality.',
    icon: '⚡',
    features: ['Fastest generation', '600M parameters', 'Superior motion', 'Commercial use'],
  },
]

const pricingPlans = [
  {
    name: 'Starter',
    price: 0,
    period: 'free forever',
    color: 'rgba(255,255,255,0.08)',
    border: 'rgba(255,255,255,0.12)',
    credits: '20 credits/mo',
    features: ['20 video credits/month', 'Up to 480p resolution', '5 second clips', 'Standard queue', 'Community access'],
    cta: 'Start Free',
    ctaBg: 'rgba(255,255,255,0.1)',
  },
  {
    name: 'Creator',
    price: 29,
    period: '/month',
    color: `rgba(124,58,237,0.15)`,
    border: PURPLE,
    credits: '200 credits/mo',
    features: ['200 video credits/month', '720p HD resolution', 'Up to 10 second clips', 'Priority queue', 'Image-to-video', 'Commercial license', 'API access'],
    cta: 'Start Creating',
    ctaBg: PURPLE,
    popular: true,
  },
  {
    name: 'Studio',
    price: 99,
    period: '/month',
    color: `rgba(236,72,153,0.1)`,
    border: PINK,
    credits: 'Unlimited',
    features: ['Unlimited video credits', '1080p Full HD', 'Up to 20 second clips', 'Instant queue', 'All models & styles', 'Team workspace (5 seats)', 'Dedicated support', 'White-label exports'],
    cta: 'Go Studio',
    ctaBg: PINK,
  },
]

const stats = [
  { label: 'Videos Generated', value: 2800000, suffix: '+', prefix: '' },
  { label: 'VBench Score', value: 8622, suffix: '%', prefix: '', divisor: 100 },
  { label: 'Active Creators', value: 180000, suffix: '+', prefix: '' },
  { label: 'Generation Speed', value: 30, suffix: 's avg', prefix: '' },
]

function StatCard({ label, value, suffix, prefix, divisor = 1 }: { label: string; value: number; suffix: string; prefix: string; divisor?: number }) {
  const counted = useCountUp(value)
  const display = divisor > 1 ? (counted / divisor).toFixed(2) : counted.toLocaleString()
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 'clamp(2rem,5vw,3.5rem)', fontWeight: 900, letterSpacing: '-0.04em', background: `linear-gradient(135deg, ${PURPLE_LIGHT}, ${PINK})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
        {prefix}{display}{suffix}
      </div>
      <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.875rem', fontWeight: 500, marginTop: 4 }}>{label}</div>
    </div>
  )
}

export default function Home() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [promptDemo, setPromptDemo] = useState('A futuristic city at dusk, flying cars weave between glass towers as the sun sets behind the mountains')
  const [generating, setGenerating] = useState(false)
  const [generated, setGenerated] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const handleWaitlist = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return
    setSubmitted(true)
  }, [email])

  const handleGenerate = useCallback(() => {
    if (!promptDemo.trim() || generating) return
    setGenerating(true)
    setGenerated(false)
    setTimeout(() => {
      setGenerating(false)
      setGenerated(true)
    }, 2800)
  }, [promptDemo, generating])

  const navLinks = ['Models', 'Studio', 'Pricing', 'API']

  return (
    <div style={{ fontFamily: '-apple-system,"Segoe UI",system-ui,sans-serif', background: BG, color: '#fff', minHeight: '100vh', overflowX: 'hidden' }}>

      <nav style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, background: 'rgba(5,5,16,0.85)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.06)', height: 64, display: 'flex', alignItems: 'center', padding: '0 clamp(1rem,4vw,3rem)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: `linear-gradient(135deg, ${PURPLE}, ${PINK})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>🎬</div>
            <span style={{ fontWeight: 900, fontSize: '1.15rem', letterSpacing: '-0.04em' }}>WAN Studio</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 32, fontSize: '0.875rem' }}>
            <div style={{ display: 'flex', gap: 28, color: 'rgba(255,255,255,0.6)' }}>
              {navLinks.map(link => (
                <a key={link} href={`#${link.toLowerCase()}`} style={{ color: 'inherit', textDecoration: 'none', fontWeight: 500, cursor: 'pointer', transition: 'color 0.2s' }}
                  onMouseEnter={e => (e.currentTarget.style.color = '#fff')}
                  onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}>
                  {link}
                </a>
              ))}
            </div>
            <Link href="/studio" style={{ background: `linear-gradient(135deg, ${PURPLE}, ${PINK})`, color: '#fff', textDecoration: 'none', padding: '0.5rem 1.25rem', borderRadius: 100, fontWeight: 700, fontSize: '0.875rem', whiteSpace: 'nowrap' }}>
              Open Studio →
            </Link>
          </div>
        </div>
      </nav>

      <section style={{ paddingTop: 'clamp(100px,15vw,140px)', paddingBottom: 'clamp(60px,8vw,100px)', padding: 'clamp(100px,15vw,140px) clamp(1rem,4vw,3rem) clamp(60px,8vw,100px)', maxWidth: 1200, margin: '0 auto', textAlign: 'center', position: 'relative' }}>
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-60%)', width: 800, height: 600, background: `radial-gradient(ellipse, rgba(124,58,237,0.18) 0%, rgba(236,72,153,0.08) 45%, transparent 70%)`, pointerEvents: 'none', zIndex: 0 }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.35)', borderRadius: 100, padding: '0.4rem 1rem', marginBottom: '2rem', fontSize: '0.8rem', fontWeight: 600, color: PURPLE_LIGHT }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80', display: 'inline-block' }} />
            Wan 2.6 is live — faster, sharper, free
          </div>
          <h1 style={{ fontSize: 'clamp(2.5rem,7vw,5.5rem)', fontWeight: 900, letterSpacing: '-0.04em', lineHeight: 1.05, marginBottom: '1.5rem', animation: 'fadeUp 0.8s ease both' }}>
            Turn words into<br />
            <span style={{ background: `linear-gradient(135deg, ${PURPLE_LIGHT}, ${PINK}, ${CYAN})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              cinematic videos
            </span>
          </h1>
          <p style={{ fontSize: 'clamp(1rem,2.5vw,1.3rem)', color: 'rgba(255,255,255,0.55)', maxWidth: 640, margin: '0 auto 2.5rem', lineHeight: 1.65, animation: 'fadeUp 0.8s 0.15s ease both' }}>
            WAN Studio harnesses Wan AI — Alibaba Tongyi Lab&apos;s open-source model that{' '}
            <strong style={{ color: 'rgba(255,255,255,0.85)' }}>outperforms Sora</strong> on VBench benchmarks — to transform your imagination into stunning video in seconds.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap', animation: 'fadeUp 0.8s 0.3s ease both' }}>
            <Link href="/studio" style={{ background: `linear-gradient(135deg, ${PURPLE}, ${PINK})`, color: '#fff', textDecoration: 'none', padding: '0.875rem 2rem', borderRadius: 100, fontWeight: 700, fontSize: '1.05rem', boxShadow: `0 0 40px rgba(124,58,237,0.4)`, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              Start Creating Free →
            </Link>
            <a href="#models" style={{ background: 'rgba(255,255,255,0.07)', color: '#fff', textDecoration: 'none', padding: '0.875rem 2rem', borderRadius: 100, fontWeight: 600, fontSize: '1.05rem', border: '1px solid rgba(255,255,255,0.12)', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              View Examples ↓
            </a>
          </div>
        </div>
      </section>

      <section style={{ maxWidth: 860, margin: '0 auto', padding: '0 clamp(1rem,4vw,3rem) 6rem' }}>
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 24, padding: '1.5rem', boxShadow: `0 0 80px rgba(124,58,237,0.12)` }}>
          <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.35)', fontWeight: 600, letterSpacing: '0.08em', marginBottom: '0.75rem' }}>TRY IT NOW — DESCRIBE YOUR VIDEO</div>
          <textarea
            value={promptDemo}
            onChange={e => setPromptDemo(e.target.value)}
            rows={3}
            style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', color: '#fff', fontSize: 'clamp(0.95rem,2.5vw,1.1rem)', lineHeight: 1.6, resize: 'none', fontFamily: 'inherit' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {['Cinematic', 'Photorealistic', 'Anime', 'Dreamlike'].map(style => (
                <button key={style} style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)', padding: '0.3rem 0.75rem', borderRadius: 100, cursor: 'pointer', fontSize: '0.78rem', fontWeight: 500 }}>
                  {style}
                </button>
              ))}
            </div>
            <button
              onClick={handleGenerate}
              disabled={generating}
              style={{ background: generating ? 'rgba(124,58,237,0.4)' : `linear-gradient(135deg, ${PURPLE}, ${PINK})`, color: '#fff', border: 'none', padding: '0.65rem 1.5rem', borderRadius: 100, fontWeight: 700, cursor: generating ? 'not-allowed' : 'pointer', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              {generating ? (
                <><span style={{ width: 14, height: 14, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} /> Generating...</>
              ) : '✨ Generate Video'}
            </button>
          </div>

          {(generating || generated) && (
            <div style={{ marginTop: '1.25rem', background: 'rgba(255,255,255,0.04)', borderRadius: 16, overflow: 'hidden', aspectRatio: '16/9', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(255,255,255,0.07)' }}>
              {generating ? (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ width: 48, height: 48, border: `3px solid rgba(124,58,237,0.3)`, borderTopColor: PURPLE, borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 1rem' }} />
                  <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>Generating your video with Wan AI...</div>
                  <div style={{ color: 'rgba(255,255,255,0.25)', fontSize: '0.75rem', marginTop: '0.4rem' }}>~30 seconds</div>
                </div>
              ) : (
                <div style={{ width: '100%', height: '100%', position: 'relative', background: '#000' }}>
                  <video
                    src="https://r2.vibevideo.app/viewmax/creations/2026-08-29/video/f2b8bec0-0521-4d20-9158-08f208bc474b.mp4"
                    autoPlay
                    loop
                    muted
                    playsInline
                    controls
                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                  />
                  <div style={{ position: 'absolute', bottom: 12, right: 12 }}>
                    <Link href="/studio" style={{ background: `linear-gradient(135deg, ${PURPLE}, ${PINK})`, color: '#fff', textDecoration: 'none', padding: '0.45rem 1rem', borderRadius: 100, fontWeight: 700, fontSize: '0.78rem' }}>
                      Open Studio →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '0 clamp(1rem,4vw,3rem) 6rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: '2rem' }}>
          {stats.map(s => <StatCard key={s.label} {...s} />)}
        </div>
      </section>

      <section id="models" style={{ maxWidth: 1200, margin: '0 auto', padding: '0 clamp(1rem,4vw,3rem) 6rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <h2 style={{ fontSize: 'clamp(1.8rem,4vw,3rem)', fontWeight: 900, letterSpacing: '-0.04em', marginBottom: '0.75rem' }}>See what&apos;s possible</h2>
          <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: '1.05rem' }}>Real prompts, real Wan AI output</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(340px,1fr))', gap: '1.25rem' }}>
          {exampleVideos.map(video => (
            <div key={video.id} style={{ background: video.gradient, borderRadius: 20, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.08)', cursor: 'pointer', transition: 'transform 0.2s', position: 'relative' }}
              onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.02)')}
              onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}>
              <div style={{ aspectRatio: '16/9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem' }}>▶</div>
              </div>
              <div style={{ padding: '1rem 1.25rem' }}>
                <div style={{ display: 'flex', gap: 6, marginBottom: '0.5rem' }}>
                  <span style={{ background: 'rgba(255,255,255,0.1)', padding: '0.2rem 0.6rem', borderRadius: 100, fontSize: '0.7rem', fontWeight: 600 }}>{video.style}</span>
                  <span style={{ background: 'rgba(255,255,255,0.07)', padding: '0.2rem 0.6rem', borderRadius: 100, fontSize: '0.7rem', fontWeight: 500 }}>{video.duration}</span>
                </div>
                <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.82rem', lineHeight: 1.5 }}>{video.prompt}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '0 clamp(1rem,4vw,3rem) 6rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <h2 style={{ fontSize: 'clamp(1.8rem,4vw,3rem)', fontWeight: 900, letterSpacing: '-0.04em', marginBottom: '0.75rem' }}>Powered by Wan AI</h2>
          <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: '1.05rem' }}>The open-source video model that beat Sora on VBench (86.22% vs 84.28%)</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: '1.25rem' }}>
          {models.map(model => (
            <div key={model.name} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, padding: '2rem', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: -60, right: -60, width: 180, height: 180, background: `radial-gradient(circle, ${model.badgeColor}22 0%, transparent 70%)`, pointerEvents: 'none' }} />
              <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>{model.icon}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '0.75rem' }}>
                <h3 style={{ fontWeight: 800, fontSize: '1.25rem' }}>{model.name}</h3>
                <span style={{ background: model.badgeColor, padding: '0.2rem 0.6rem', borderRadius: 100, fontSize: '0.7rem', fontWeight: 700 }}>{model.badge}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: '1rem' }}>
                <span style={{ fontSize: '2rem', fontWeight: 900, color: model.badgeColor }}>{model.score}</span>
                <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem' }}>{model.scoreLabel}</span>
              </div>
              <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.875rem', lineHeight: 1.65, marginBottom: '1.25rem' }}>{model.desc}</p>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {model.features.map(f => (
                  <li key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', color: 'rgba(255,255,255,0.65)' }}>
                    <span style={{ color: '#4ade80', fontSize: '0.75rem' }}>✓</span> {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" style={{ maxWidth: 1200, margin: '0 auto', padding: '0 clamp(1rem,4vw,3rem) 6rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <h2 style={{ fontSize: 'clamp(1.8rem,4vw,3rem)', fontWeight: 900, letterSpacing: '-0.04em', marginBottom: '0.75rem' }}>Simple pricing</h2>
          <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: '1.05rem' }}>Start free. Scale as you create.</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: '1.25rem', alignItems: 'start' }}>
          {pricingPlans.map(plan => (
            <div key={plan.name} style={{ background: plan.color, border: `1px solid ${plan.border}`, borderRadius: 24, padding: '2rem', position: 'relative', boxShadow: plan.popular ? `0 0 60px rgba(124,58,237,0.2)` : 'none' }}>
              {plan.popular && (
                <div style={{ position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)', background: `linear-gradient(135deg, ${PURPLE}, ${PINK})`, padding: '0.3rem 1rem', borderRadius: 100, fontSize: '0.75rem', fontWeight: 700, whiteSpace: 'nowrap' }}>Most Popular</div>
              )}
              <div style={{ fontWeight: 800, fontSize: '1.15rem', marginBottom: '0.25rem' }}>{plan.name}</div>
              <div style={{ color: CYAN, fontSize: '0.8rem', fontWeight: 600, marginBottom: '1.25rem' }}>{plan.credits}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: '1.5rem' }}>
                <span style={{ fontSize: '3rem', fontWeight: 900, letterSpacing: '-0.04em' }}>${plan.price}</span>
                <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.875rem' }}>{plan.period}</span>
              </div>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '2rem' }}>
                {plan.features.map(f => (
                  <li key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: '0.875rem', color: 'rgba(255,255,255,0.7)' }}>
                    <span style={{ color: '#4ade80', marginTop: 1 }}>✓</span> {f}
                  </li>
                ))}
              </ul>
              <button style={{ width: '100%', background: plan.ctaBg, color: '#fff', border: plan.popular ? 'none' : '1px solid rgba(255,255,255,0.15)', padding: '0.85rem', borderRadius: 100, fontWeight: 700, cursor: 'pointer', fontSize: '0.95rem' }}>
                {plan.cta}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '0 clamp(1rem,4vw,3rem) 8rem' }}>
        <div style={{ background: `linear-gradient(135deg, rgba(124,58,237,0.2), rgba(236,72,153,0.15))`, border: '1px solid rgba(255,255,255,0.1)', borderRadius: 32, padding: 'clamp(2rem,5vw,4rem)', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 50% 50%, rgba(124,58,237,0.12), transparent 70%)`, pointerEvents: 'none' }} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <h2 style={{ fontSize: 'clamp(1.8rem,4vw,3rem)', fontWeight: 900, letterSpacing: '-0.04em', marginBottom: '1rem' }}>Your vision, in motion</h2>
            <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: 'clamp(1rem,2vw,1.15rem)', maxWidth: 500, margin: '0 auto 2rem', lineHeight: 1.65 }}>
              Join 180,000+ creators already making cinematic videos with Wan AI. No camera required.
            </p>
            {!submitted ? (
              <form onSubmit={handleWaitlist} style={{ display: 'flex', gap: '0.75rem', maxWidth: 440, margin: '0 auto', flexWrap: 'wrap', justifyContent: 'center' }}>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                  style={{ flex: 1, minWidth: 220, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', padding: '0.875rem 1.25rem', borderRadius: 100, outline: 'none', fontSize: '0.95rem' }}
                />
                <button type="submit" style={{ background: `linear-gradient(135deg, ${PURPLE}, ${PINK})`, color: '#fff', border: 'none', padding: '0.875rem 1.75rem', borderRadius: 100, fontWeight: 700, cursor: 'pointer', fontSize: '0.95rem', boxShadow: `0 0 30px rgba(124,58,237,0.4)`, whiteSpace: 'nowrap' }}>
                  Get Early Access
                </button>
              </form>
            ) : (
              <div style={{ background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.3)', borderRadius: 16, padding: '1rem 2rem', display: 'inline-block', color: '#4ade80', fontWeight: 700 }}>
                ✓ You&apos;re on the list! We&apos;ll be in touch soon.
              </div>
            )}
          </div>
        </div>
      </section>

      <footer style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: 'clamp(2rem,4vw,3rem) clamp(1rem,4vw,3rem)' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: `linear-gradient(135deg, ${PURPLE}, ${PINK})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>🎬</div>
            <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>WAN Studio</span>
          </div>
          <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.8rem' }}>
            Powered by <a href="https://wanai.alibaba.com" target="_blank" rel="noopener noreferrer" style={{ color: PURPLE_LIGHT, textDecoration: 'none' }}>Wan AI</a> (Alibaba Tongyi Lab) · Open-source · VBench #1
          </div>
          <div style={{ display: 'flex', gap: '1.5rem', color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem' }}>
            {['Privacy', 'Terms', 'API', 'GitHub'].map(link => (
              <a key={link} href="#" style={{ color: 'inherit', textDecoration: 'none' }}>{link}</a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
