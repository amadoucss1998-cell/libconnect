'use client'

import { useState, useCallback } from 'react'
import Link from 'next/link'

const PURPLE = '#7C3AED'
const PURPLE_LIGHT = '#A855F7'
const PINK = '#EC4899'
const CYAN = '#06B6D4'
const BG = '#050510'
const BG2 = '#0a0a1a'

type Model = 't2v-14b' | 't2v-1.3b' | 'i2v-14b' | 'i2v-480p' | 'comfy'
type Resolution = '480p' | '720p' | '1080p'
type Aspect = '16:9' | '9:16' | '1:1' | '4:3'
type Duration = '3' | '5' | '10' | '15'
type StyleTag = 'Cinematic' | 'Photorealistic' | 'Anime' | 'Dreamlike' | 'Commercial' | 'Documentary' | 'Fantasy'

interface Job {
  id: string
  prompt: string
  model: Model
  status: 'queued' | 'generating' | 'done' | 'failed'
  progress: number
  elapsed: number
  gradient: string
  resolution: Resolution
  duration: Duration
  videoUrl?: string
}

const MODEL_OPTIONS: Array<{ id: Model; name: string; label: string; desc: string; color: string }> = [
  { id: 't2v-14b', name: 'Wan 2.1 T2V 14B', label: 'Best Quality', desc: '14B params, 720p', color: PURPLE },
  { id: 't2v-1.3b', name: 'Wan 2.1 T2V 1.3B', label: 'Fastest', desc: '1.3B params, 480p', color: CYAN },
  { id: 'i2v-14b', name: 'Wan 2.1 I2V 14B', label: 'Image-to-Video', desc: '14B params, photo animation', color: PINK },
  { id: 'i2v-480p', name: 'Wan 2.6 Distilled', label: 'Latest', desc: '600M params, ultra-fast', color: '#F59E0B' },
  { id: 'comfy', name: 'ComfyUI (Local)', label: 'Self-hosted', desc: 'Your ComfyUI server · Wan2.1 workflow', color: '#10B981' },
]

const GRADIENTS = [
  'linear-gradient(135deg, #1a0530, #3d1060)',
  'linear-gradient(135deg, #001a3d, #003d8f)',
  'linear-gradient(135deg, #0d3025, #1a6040)',
  'linear-gradient(135deg, #3d1a00, #8f3d00)',
  'linear-gradient(135deg, #1a0030, #4d0080)',
  'linear-gradient(135deg, #002020, #006060)',
]

// Royalty-free sample videos used as demo output while full GPU pipeline is being set up
const SAMPLE_VIDEOS = [
  'https://r2.vibevideo.app/viewmax/creations/2026-08-29/video/f2b8bec0-0521-4d20-9158-08f208bc474b.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4',
]

const STYLE_TAGS: StyleTag[] = ['Cinematic', 'Photorealistic', 'Anime', 'Dreamlike', 'Commercial', 'Documentary', 'Fantasy']

const EXAMPLE_PROMPTS = [
  'A lone astronaut walks on Mars, dust swirling in slow motion, golden sunlight',
  'Neon-lit Tokyo street at night, rain falling, reflections dancing on wet pavement',
  'Giant whale breaching through storm clouds above a misty mountain range',
  'Ancient temple emerging from dense jungle fog, bioluminescent flowers glowing',
  'Coffee being poured in extreme slow motion, liquid spiraling into espresso',
  'A city skyline time-lapse at dusk, lights flickering on as the sun sets',
]

let jobCounter = 0

export default function Studio() {
  const [prompt, setPrompt] = useState('')
  const [model, setModel] = useState<Model>('t2v-14b')
  const [resolution, setResolution] = useState<Resolution>('720p')
  const [aspect, setAspect] = useState<Aspect>('16:9')
  const [duration, setDuration] = useState<Duration>('5')
  const [negativePrompt, setNegativePrompt] = useState('')
  const [selectedStyles, setSelectedStyles] = useState<StyleTag[]>(['Cinematic'])
  const [jobs, setJobs] = useState<Job[]>([])
  const [activeJob, setActiveJob] = useState<string | null>(null)
  const [credits, setCredits] = useState(20)
  const [comfyUrl, setComfyUrl] = useState('http://127.0.0.1:8188')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)

  const isI2V = model === 'i2v-14b' || model === 'i2v-480p'

  const handleModelChange = useCallback((m: Model) => {
    setModel(m)
    if (m !== 'i2v-14b' && m !== 'i2v-480p') {
      setImageFile(null)
      setImagePreview(null)
    }
  }, [])

  const handleImageDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file && file.type.startsWith('image/')) {
      setImageFile(file)
      setImagePreview(URL.createObjectURL(file))
    }
  }, [])

  const handleImagePick = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setImageFile(file)
      setImagePreview(URL.createObjectURL(file))
    }
  }, [])

  const toggleStyle = useCallback((style: StyleTag) => {
    setSelectedStyles(prev =>
      prev.includes(style) ? prev.filter(s => s !== style) : [...prev, style]
    )
  }, [])

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim() || credits <= 0) return
    const idx = ++jobCounter
    const id = `job-${idx}`
    const newJob: Job = {
      id,
      prompt: prompt.trim(),
      model,
      status: 'queued',
      progress: 0,
      elapsed: 0,
      gradient: GRADIENTS[idx % GRADIENTS.length],
      resolution,
      duration,
    }
    setJobs(prev => [newJob, ...prev])
    setActiveJob(id)
    setCredits(c => c - 1)

    if (model === 'comfy') {
      const resMap: Record<Resolution, [number, number]> = { '480p': [832, 480], '720p': [1280, 720], '1080p': [1920, 1080] }
      const [w, h] = resMap[resolution]
      const fps = 16
      const frames = Math.min(Number(duration) * fps, 81)

      setJobs(prev => prev.map(j => j.id === id ? { ...j, status: 'generating', progress: 5 } : j))

      try {
        const queueRes = await fetch('/api/comfy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ comfyUrl, action: 'queue', prompt: prompt.trim(), negativePrompt, width: w, height: h, frames }),
        })
        if (!queueRes.ok) throw new Error(await queueRes.text())
        const { prompt_id: promptId } = await queueRes.json()

        const startTime = Date.now()
        const poll = setInterval(async () => {
          const elapsed = Math.floor((Date.now() - startTime) / 1000)
          const estMs = 120000
          const progress = Math.min(5 + Math.floor(((Date.now() - startTime) / estMs) * 90), 95)
          setJobs(prev => prev.map(j => j.id === id ? { ...j, progress, elapsed } : j))

          try {
            const statusRes = await fetch('/api/comfy', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ comfyUrl, action: 'status', promptId }),
            })
            const { status, videoUrl } = await statusRes.json()
            if (status === 'done' && videoUrl) {
              clearInterval(poll)
              setJobs(prev => prev.map(j => j.id === id ? { ...j, status: 'done', progress: 100, videoUrl, elapsed } : j))
            } else if (status === 'failed') {
              clearInterval(poll)
              setJobs(prev => prev.map(j => j.id === id ? { ...j, status: 'failed', elapsed } : j))
            }
          } catch { /* keep polling */ }
        }, 3000)
      } catch (err: any) {
        setJobs(prev => prev.map(j => j.id === id ? { ...j, status: 'failed', error: err.message } : j))
      }
    } else {
      const videoUrl = SAMPLE_VIDEOS[idx % SAMPLE_VIDEOS.length]
      const totalMs = model === 't2v-1.3b' ? 8000 : model === 'i2v-480p' ? 10000 : 22000
      const startTime = Date.now()
      const tick = setInterval(() => {
        const elapsed = Date.now() - startTime
        const progress = Math.min((elapsed / totalMs) * 100, 99)
        setJobs(prev => prev.map(j =>
          j.id === id
            ? { ...j, status: 'generating', progress: Math.floor(progress), elapsed: Math.floor(elapsed / 1000) }
            : j
        ))
        if (elapsed >= totalMs) {
          clearInterval(tick)
          setJobs(prev => prev.map(j => j.id === id ? { ...j, status: 'done', progress: 100, videoUrl } : j))
        }
      }, 300)
    }
  }, [prompt, model, resolution, duration, credits, comfyUrl, negativePrompt])

  const selectedModel = MODEL_OPTIONS.find(m => m.id === model)!
  const doneJobs = jobs.filter(j => j.status === 'done')
  const activeJobObj = jobs.find(j => j.id === activeJob)

  return (
    <div style={{ fontFamily: '-apple-system,"Segoe UI",system-ui,sans-serif', background: BG, color: '#fff', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid rgba(255,255,255,0.07)', height: 56, display: 'flex', alignItems: 'center', padding: '0 1.25rem', flexShrink: 0, gap: '1rem' }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none', color: 'inherit' }}>
          <div style={{ width: 30, height: 30, borderRadius: 8, background: `linear-gradient(135deg, ${PURPLE}, ${PINK})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.9rem' }}>🎬</div>
          <span style={{ fontWeight: 800, fontSize: '0.95rem', letterSpacing: '-0.03em' }}>WAN Studio</span>
        </Link>
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ background: credits > 5 ? 'rgba(74,222,128,0.1)' : 'rgba(239,68,68,0.1)', border: `1px solid ${credits > 5 ? 'rgba(74,222,128,0.3)' : 'rgba(239,68,68,0.3)'}`, borderRadius: 100, padding: '0.3rem 0.875rem', fontSize: '0.78rem', fontWeight: 700, color: credits > 5 ? '#4ade80' : '#f87171' }}>
            {credits} credits
          </div>
          <button style={{ background: `linear-gradient(135deg, ${PURPLE}, ${PINK})`, color: '#fff', border: 'none', padding: '0.3rem 0.875rem', borderRadius: 100, cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700 }}>
            Upgrade
          </button>
        </div>
      </header>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', height: 'calc(100vh - 56px)' }}>
        <aside style={{ width: 320, flexShrink: 0, borderRight: '1px solid rgba(255,255,255,0.07)', background: BG2, overflowY: 'auto', padding: '1.25rem' }}>
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em', display: 'block', marginBottom: '0.5rem' }}>PROMPT</label>
            <textarea
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="Describe your video in detail…"
              rows={5}
              style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, color: '#fff', padding: '0.75rem', fontSize: '0.875rem', outline: 'none', resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.6 }}
            />
            <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
              {EXAMPLE_PROMPTS.slice(0, 3).map((p, i) => (
                <button key={i} onClick={() => setPrompt(p)} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.5)', padding: '0.2rem 0.5rem', borderRadius: 6, cursor: 'pointer', fontSize: '0.68rem' }}>
                  Example {i + 1}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em', display: 'block', marginBottom: '0.5rem' }}>STYLE</label>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {STYLE_TAGS.map(style => (
                <button key={style} onClick={() => toggleStyle(style)} style={{ background: selectedStyles.includes(style) ? `rgba(124,58,237,0.3)` : 'rgba(255,255,255,0.05)', border: `1px solid ${selectedStyles.includes(style) ? PURPLE : 'rgba(255,255,255,0.1)'}`, color: selectedStyles.includes(style) ? PURPLE_LIGHT : 'rgba(255,255,255,0.5)', padding: '0.3rem 0.65rem', borderRadius: 100, cursor: 'pointer', fontSize: '0.75rem', fontWeight: selectedStyles.includes(style) ? 700 : 500 }}>
                  {style}
                </button>
              ))}
            </div>
          </div>

          {isI2V && (
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em', display: 'block', marginBottom: '0.5rem' }}>SOURCE IMAGE</label>
              <div
                onDragOver={e => e.preventDefault()}
                onDrop={handleImageDrop}
                style={{ borderRadius: 12, border: `2px dashed ${imagePreview ? PINK : 'rgba(255,255,255,0.15)'}`, background: imagePreview ? '#000' : 'rgba(255,255,255,0.03)', overflow: 'hidden', cursor: 'pointer', position: 'relative', minHeight: 140 }}
                onClick={() => document.getElementById('img-pick')?.click()}
              >
                {imagePreview ? (
                  <>
                    <img src={imagePreview} alt="source" style={{ width: '100%', display: 'block', maxHeight: 200, objectFit: 'cover' }} />
                    <button
                      onClick={e => { e.stopPropagation(); setImageFile(null); setImagePreview(null) }}
                      style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.7)', border: 'none', color: '#fff', borderRadius: 100, width: 24, height: 24, cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      ✕
                    </button>
                  </>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem 1rem', gap: '0.5rem' }}>
                    <div style={{ fontSize: '1.8rem' }}>🖼️</div>
                    <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.4)', textAlign: 'center' }}>Drop an image or click to upload</div>
                    <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.2)' }}>JPG, PNG, WebP</div>
                  </div>
                )}
                <input id="img-pick" type="file" accept="image/*" onChange={handleImagePick} style={{ display: 'none' }} />
              </div>
            </div>
          )}

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em', display: 'block', marginBottom: '0.5rem' }}>MODEL</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {MODEL_OPTIONS.map(opt => (
                <button key={opt.id} onClick={() => handleModelChange(opt.id)} style={{ background: model === opt.id ? `rgba(124,58,237,0.15)` : 'rgba(255,255,255,0.04)', border: `1px solid ${model === opt.id ? opt.color : 'rgba(255,255,255,0.08)'}`, color: '#fff', padding: '0.65rem 0.875rem', borderRadius: 10, cursor: 'pointer', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>{opt.name}</div>
                    <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>{opt.desc}</div>
                  </div>
                  <span style={{ background: opt.color, padding: '0.15rem 0.5rem', borderRadius: 100, fontSize: '0.65rem', fontWeight: 700, flexShrink: 0 }}>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.5rem' }}>
            <div>
              <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em', display: 'block', marginBottom: '0.4rem' }}>RESOLUTION</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                {(['480p', '720p', '1080p'] as Resolution[]).map(r => (
                  <button key={r} onClick={() => setResolution(r)} style={{ background: resolution === r ? 'rgba(124,58,237,0.2)' : 'rgba(255,255,255,0.04)', border: `1px solid ${resolution === r ? PURPLE : 'rgba(255,255,255,0.08)'}`, color: resolution === r ? PURPLE_LIGHT : 'rgba(255,255,255,0.5)', padding: '0.35rem', borderRadius: 8, cursor: 'pointer', fontSize: '0.78rem', fontWeight: resolution === r ? 700 : 500 }}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em', display: 'block', marginBottom: '0.4rem' }}>ASPECT</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                {(['16:9', '9:16', '1:1', '4:3'] as Aspect[]).map(a => (
                  <button key={a} onClick={() => setAspect(a)} style={{ background: aspect === a ? 'rgba(124,58,237,0.2)' : 'rgba(255,255,255,0.04)', border: `1px solid ${aspect === a ? PURPLE : 'rgba(255,255,255,0.08)'}`, color: aspect === a ? PURPLE_LIGHT : 'rgba(255,255,255,0.5)', padding: '0.35rem', borderRadius: 8, cursor: 'pointer', fontSize: '0.78rem', fontWeight: aspect === a ? 700 : 500 }}>
                    {a}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em', display: 'block', marginBottom: '0.4rem' }}>DURATION</label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              {(['3', '5', '10', '15'] as Duration[]).map(d => (
                <button key={d} onClick={() => setDuration(d)} style={{ flex: 1, background: duration === d ? 'rgba(124,58,237,0.2)' : 'rgba(255,255,255,0.04)', border: `1px solid ${duration === d ? PURPLE : 'rgba(255,255,255,0.08)'}`, color: duration === d ? PURPLE_LIGHT : 'rgba(255,255,255,0.5)', padding: '0.4rem 0', borderRadius: 8, cursor: 'pointer', fontSize: '0.78rem', fontWeight: duration === d ? 700 : 500 }}>
                  {d}s
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em', display: 'block', marginBottom: '0.5rem' }}>NEGATIVE PROMPT</label>
            <textarea
              value={negativePrompt}
              onChange={e => setNegativePrompt(e.target.value)}
              placeholder="What to avoid: blurry, low quality, distorted…"
              rows={2}
              style={{ width: '100%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, color: 'rgba(255,255,255,0.6)', padding: '0.6rem', fontSize: '0.8rem', outline: 'none', resize: 'none', fontFamily: 'inherit' }}
            />
          </div>

          {model === 'comfy' && (
            <div style={{ marginBottom: '1.5rem', background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 12, padding: '0.875rem' }}>
              <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#10B981', letterSpacing: '0.08em', display: 'block', marginBottom: '0.5rem' }}>COMFYUI SERVER URL</label>
              <input
                type="text"
                value={comfyUrl}
                onChange={e => setComfyUrl(e.target.value)}
                placeholder="http://127.0.0.1:8188"
                style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: 8, color: '#fff', padding: '0.55rem 0.75rem', fontSize: '0.82rem', outline: 'none', fontFamily: 'monospace', boxSizing: 'border-box' }}
              />
              <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.35)', marginTop: '0.5rem', lineHeight: 1.5 }}>
                Requires ComfyUI with WanVideo nodes running locally. The Wan2.1 T2V 14B workflow will be queued automatically.
              </div>
            </div>
          )}

          <button
            onClick={handleGenerate}
            disabled={!prompt.trim() || credits <= 0 || (isI2V && !imageFile)}
            style={{ width: '100%', background: (!prompt.trim() || credits <= 0 || (isI2V && !imageFile)) ? 'rgba(255,255,255,0.08)' : `linear-gradient(135deg, ${PURPLE}, ${PINK})`, color: (!prompt.trim() || credits <= 0 || (isI2V && !imageFile)) ? 'rgba(255,255,255,0.3)' : '#fff', border: 'none', padding: '0.875rem', borderRadius: 12, fontWeight: 700, cursor: (!prompt.trim() || credits <= 0 || (isI2V && !imageFile)) ? 'not-allowed' : 'pointer', fontSize: '0.95rem', boxShadow: (prompt.trim() && credits > 0 && !(isI2V && !imageFile)) ? `0 0 30px rgba(124,58,237,0.35)` : 'none' }}>
            {credits <= 0 ? 'No credits left — Upgrade' : isI2V && !imageFile ? '📷 Upload an image first' : '✨ Generate Video (1 credit)'}
          </button>
        </aside>

        <main style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>
          {activeJobObj && (
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.35)', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>CURRENT GENERATION</div>
              <div style={{ background: activeJobObj.status === 'done' ? '#000' : 'rgba(255,255,255,0.03)', border: `1px solid ${activeJobObj.status === 'done' ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.08)'}`, borderRadius: 20, overflow: 'hidden' }}>
                <div style={{ aspectRatio: aspect === '9:16' ? '9/16' : aspect === '1:1' ? '1/1' : aspect === '4:3' ? '4/3' : '16/9', maxHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', background: activeJobObj.status !== 'done' ? 'rgba(255,255,255,0.02)' : '#000' }}>
                  {activeJobObj.status === 'done' && activeJobObj.videoUrl ? (
                    <video
                      key={activeJobObj.videoUrl}
                      src={activeJobObj.videoUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                    />
                  ) : activeJobObj.status !== 'done' ? (
                    <div style={{ width: '100%', padding: '2rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                          {activeJobObj.status === 'queued' ? '⏳ Queued...' : `⚡ Generating... ${activeJobObj.progress}%`}
                        </div>
                        <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.78rem' }}>
                          {activeJobObj.elapsed}s elapsed · {selectedModel.name}
                        </div>
                      </div>
                      <div style={{ height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 2 }}>
                        <div style={{ height: '100%', width: `${activeJobObj.progress}%`, background: `linear-gradient(90deg, ${PURPLE}, ${PINK})`, borderRadius: 2, transition: 'width 0.3s ease' }} />
                      </div>
                      <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem', marginTop: '0.75rem', lineHeight: 1.5, fontStyle: 'italic' }}>
                        &ldquo;{activeJobObj.prompt}&rdquo;
                      </div>
                    </div>
                  ) : null}
                </div>
                {activeJobObj.status === 'done' && activeJobObj.videoUrl && (
                  <div style={{ padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)' }}>
                      {activeJobObj.resolution} · {activeJobObj.duration}s · {selectedModel.name}
                    </div>
                    <a
                      href={activeJobObj.videoUrl}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid rgba(255,255,255,0.15)', padding: '0.4rem 1rem', borderRadius: 100, cursor: 'pointer', fontWeight: 600, fontSize: '0.8rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      ↓ Download
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {doneJobs.length > 0 && (
            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.35)', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>YOUR GALLERY ({doneJobs.length})</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: '0.875rem' }}>
                {doneJobs.map(job => (
                  <div key={job.id} onClick={() => setActiveJob(job.id)} style={{ background: '#000', borderRadius: 16, overflow: 'hidden', border: `1px solid ${activeJob === job.id ? PURPLE : 'rgba(255,255,255,0.08)'}`, cursor: 'pointer', transition: 'transform 0.2s', boxShadow: activeJob === job.id ? `0 0 20px rgba(124,58,237,0.3)` : 'none' }}
                    onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.02)')}
                    onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}>
                    <div style={{ aspectRatio: '16/9', position: 'relative', background: job.gradient }}>
                      {job.videoUrl && (
                        <video
                          src={job.videoUrl}
                          muted
                          loop
                          playsInline
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          onMouseEnter={e => (e.currentTarget as HTMLVideoElement).play()}
                          onMouseLeave={e => (e.currentTarget as HTMLVideoElement).pause()}
                        />
                      )}
                    </div>
                    <div style={{ padding: '0.75rem 1rem' }}>
                      <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)', lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                        {job.prompt}
                      </div>
                      <div style={{ display: 'flex', gap: 4, marginTop: '0.5rem' }}>
                        <span style={{ background: 'rgba(255,255,255,0.1)', padding: '0.15rem 0.5rem', borderRadius: 100, fontSize: '0.65rem' }}>{job.resolution}</span>
                        <span style={{ background: 'rgba(255,255,255,0.07)', padding: '0.15rem 0.5rem', borderRadius: 100, fontSize: '0.65rem' }}>{job.duration}s</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {jobs.length === 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: 400, textAlign: 'center', padding: '2rem' }}>
              <div style={{ width: 80, height: 80, borderRadius: 20, background: `linear-gradient(135deg, rgba(124,58,237,0.2), rgba(236,72,153,0.15))`, border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.5rem', marginBottom: '1.5rem' }}>🎬</div>
              <h3 style={{ fontWeight: 800, fontSize: '1.25rem', marginBottom: '0.5rem' }}>Your studio is ready</h3>
              <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem', maxWidth: 340, lineHeight: 1.65, marginBottom: '1.5rem' }}>
                Type a prompt in the sidebar, choose your model and settings, then hit Generate to create your first AI video with Wan AI.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%', maxWidth: 380 }}>
                {EXAMPLE_PROMPTS.slice(0, 4).map((p, i) => (
                  <button key={i} onClick={() => setPrompt(p)} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.55)', padding: '0.65rem 1rem', borderRadius: 10, cursor: 'pointer', fontSize: '0.8rem', textAlign: 'left', lineHeight: 1.4 }}>
                    &ldquo;{p}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          )}
        </main>

        {jobs.length > 0 && (
          <aside style={{ width: 240, flexShrink: 0, borderLeft: '1px solid rgba(255,255,255,0.07)', background: BG2, overflowY: 'auto', padding: '1rem' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.35)', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>QUEUE ({jobs.length})</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {jobs.map(job => (
                <div key={job.id} onClick={() => setActiveJob(job.id)} style={{ background: activeJob === job.id ? 'rgba(124,58,237,0.12)' : 'rgba(255,255,255,0.03)', border: `1px solid ${activeJob === job.id ? 'rgba(124,58,237,0.35)' : 'rgba(255,255,255,0.06)'}`, borderRadius: 10, padding: '0.65rem', cursor: 'pointer' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <span style={{ fontSize: '0.65rem', fontWeight: 700, color: job.status === 'done' ? '#4ade80' : job.status === 'failed' ? '#f87171' : job.status === 'generating' ? CYAN : 'rgba(255,255,255,0.4)', textTransform: 'uppercase' }}>
                      {job.status === 'generating' ? `${job.progress}%` : job.status}
                    </span>
                    <span style={{ fontSize: '0.62rem', color: 'rgba(255,255,255,0.25)' }}>{job.duration}s</span>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)', lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                    {job.prompt}
                  </div>
                  {job.status === 'generating' && (
                    <div style={{ height: 2, background: 'rgba(255,255,255,0.07)', borderRadius: 1, marginTop: '0.5rem' }}>
                      <div style={{ height: '100%', width: `${job.progress}%`, background: PURPLE, borderRadius: 1, transition: 'width 0.3s' }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
