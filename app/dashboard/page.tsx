'use client'

import { useState } from 'react'
import Link from 'next/link'

const RED = '#BF0A30'
const BLUE = '#002868'
const GREEN = '#2D7D46'
const RATE = 194.5
type TabId = 'wallet' | 'market' | 'invest' | 'community'

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<TabId>('wallet')
  const [sendAmount, setSendAmount] = useState(100)
  const [showModal, setShowModal] = useState(false)
  const [sendStep, setSendStep] = useState<1 | 2 | 3>(1)

  const balanceUSD = 1247.50
  const transactions = [
    { id: 1, icon: '↑', label: 'To Ma Korto — Monrovia', amount: -200, status: 'delivered', time: '2 min ago', pos: false },
    { id: 2, icon: '↓', label: 'From Emmanuel T.', amount: 150, status: 'received', time: '1 day ago', pos: true },
    { id: 3, icon: '↑', label: 'To Pa David — Monrovia', amount: -100, status: 'delivered', time: '3 days ago', pos: false },
    { id: 4, icon: '📈', label: 'Nimba Rubber Farm', amount: -50, status: 'invested', time: '1 week ago', pos: false },
    { id: 5, icon: '🛒', label: 'Palm Butter × 2 — Soko', amount: -25.98, status: 'shipped', time: '2 weeks ago', pos: false },
  ]
  const marketItems = [
    { emoji: '🫙', name: 'Palm Butter (500g)', price: 12.99, vendor: 'Ma Ciata Imports', days: '7-10 days' },
    { emoji: '🌿', name: 'Dried Cassava Leaves', price: 8.50, vendor: 'Liberia Food Co', days: '7-10 days' },
    { emoji: '🧵', name: 'Check Fabric (5 yards)', price: 45.00, vendor: 'Tubman Market Fabrics', days: '10-14 days' },
    { emoji: '📚', name: 'House at Sugar Beach', price: 18.99, vendor: 'Monrovia Books', days: '5-7 days' },
  ]
  const investments = [
    { name: 'Nimba Rubber Farm', invested: 150, value: 168.60, ret: '+12.4%', pct: 57 },
    { name: 'Monrovia Beach Resort', invested: 200, value: 236.40, ret: '+18.2%', pct: 40 },
  ]
  const feed = [
    { emoji: '📰', title: 'Liberia Rubber Production Up 15% in Q4', meta: 'Daily Observer · 2h ago · 234 reactions' },
    { emoji: '🎉', title: 'Liberian Cultural Day — Minneapolis', meta: 'Brian Coyle Center · Feb 8 · 312 attending' },
    { emoji: '💼', title: 'Liberian Interpreter — Hennepin Healthcare', meta: 'Minneapolis, MN · $45-55k · Posted Yesterday' },
    { emoji: '✈️', title: 'New Direct Flight: Monrovia to London', meta: 'Liberian Observer · 1d ago · 892 reactions' },
  ]
  const tabs: Array<{ id: TabId; emoji: string; label: string }> = [
    { id: 'wallet', emoji: '💸', label: 'Lipa' },
    { id: 'market', emoji: '🛒', label: 'Soko' },
    { id: 'invest', emoji: '📈', label: 'Invest' },
    { id: 'community', emoji: '🌍', label: 'Jambo' },
  ]
  const receiveAmount = Math.floor(sendAmount * 0.985 * RATE).toLocaleString()

  return (
    <div style={{ fontFamily: '-apple-system,"Segoe UI",system-ui,sans-serif', background: '#080810', color: '#fff', minHeight: '100vh' }}>
      <header style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '0 clamp(1rem,3vw,2rem)', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: '50%', background: `linear-gradient(135deg, ${RED}, ${BLUE})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>⭐</div>
          <span style={{ fontWeight: 900, fontSize: '1.1rem', letterSpacing: '-0.04em' }}>LibConnect</span>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 100, padding: '0.4rem 1rem', cursor: 'pointer' }}>
          <div style={{ width: 28, height: 28, borderRadius: '50%', background: `linear-gradient(135deg, ${RED}, #8B0822)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.8rem' }}>FK</div>
          <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Fatu Kollie</span>
        </div>
      </header>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '2rem clamp(1rem,3vw,2rem)' }}>
        <div style={{ background: `linear-gradient(135deg, rgba(191,10,48,0.15), rgba(0,40,104,0.2))`, border: '1px solid rgba(255,255,255,0.1)', borderRadius: 24, padding: '2rem', marginBottom: '1.5rem', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: -40, right: -40, width: 200, height: 200, background: 'radial-gradient(circle, rgba(191,10,48,0.15) 0%, transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', fontWeight: 600, letterSpacing: '0.08em', marginBottom: '0.5rem' }}>TOTAL BALANCE</div>
          <div style={{ fontSize: 'clamp(2.5rem,6vw,4rem)', fontWeight: 900, letterSpacing: '-0.04em', marginBottom: '0.25rem' }}>${balanceUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.875rem' }}>L$ 242,738 available in Liberia</div>
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem', flexWrap: 'wrap' }}>
            <button onClick={() => { setShowModal(true); setSendStep(1) }} style={{ background: RED, color: '#fff', border: 'none', padding: '0.65rem 1.5rem', borderRadius: 100, fontWeight: 700, cursor: 'pointer', fontSize: '0.9rem', boxShadow: '0 0 20px rgba(191,10,48,0.35)' }}>↑ Send Money</button>
            <button style={{ background: 'rgba(255,255,255,0.08)', color: '#fff', border: '1px solid rgba(255,255,255,0.15)', padding: '0.65rem 1.5rem', borderRadius: 100, fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem' }}>↓ Receive</button>
            <button style={{ background: 'rgba(255,255,255,0.08)', color: '#fff', border: '1px solid rgba(255,255,255,0.15)', padding: '0.65rem 1.5rem', borderRadius: 100, fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem' }}>+ Add Money</button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: '0.4rem' }}>
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: activeTab === tab.id ? 'rgba(255,255,255,0.1)' : 'transparent', border: 'none', color: activeTab === tab.id ? '#fff' : 'rgba(255,255,255,0.45)', padding: '0.65rem', borderRadius: 12, cursor: 'pointer', fontWeight: activeTab === tab.id ? 700 : 500, fontSize: '0.875rem', transition: 'all 0.2s' }}>
              <span>{tab.emoji}</span><span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '1.5rem' }}>
          <div>
            {activeTab === 'wallet' && (
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: '1.5rem' }}>
                <h3 style={{ fontWeight: 700, marginBottom: '1.25rem', fontSize: '1rem' }}>Recent Transactions</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {transactions.map(tx => (
                    <div key={tx.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem', background: 'rgba(255,255,255,0.03)', borderRadius: 14 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ width: 40, height: 40, borderRadius: '50%', background: tx.pos ? 'rgba(74,222,128,0.15)' : 'rgba(255,128,128,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', flexShrink: 0 }}>{tx.icon}</div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{tx.label}</div>
                          <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.75rem', marginTop: 2 }}>{tx.time} · {tx.status}</div>
                        </div>
                      </div>
                      <div style={{ fontWeight: 700, color: tx.pos ? '#4ade80' : 'rgba(255,255,255,0.8)' }}>{tx.pos ? '+' : ''}{tx.amount.toFixed(2)} USD</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {activeTab === 'market' && (
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: '1.5rem' }}>
                <h3 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '1.25rem' }}>Soko Marketplace</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: '0.875rem' }}>
                  {marketItems.map(item => (
                    <div key={item.name} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 16, padding: '1.25rem', cursor: 'pointer' }}>
                      <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>{item.emoji}</div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.25rem' }}>{item.name}</div>
                      <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.75rem', marginBottom: '0.75rem' }}>by {item.vendor} · {item.days}</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 800, fontSize: '1.05rem' }}>${item.price}</span>
                        <button style={{ background: BLUE, color: '#fff', border: 'none', padding: '0.4rem 1rem', borderRadius: 100, cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700 }}>Add to Cart</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {activeTab === 'invest' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: '1.5rem' }}>
                  <h3 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '1.25rem' }}>Your Portfolio</h3>
                  {investments.map(inv => (
                    <div key={inv.name} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: '1.25rem', marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                        <div><div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{inv.name}</div><div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.75rem', marginTop: 2 }}>Invested: ${inv.invested}</div></div>
                        <div style={{ textAlign: 'right' }}><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>${inv.value}</div><div style={{ color: '#4ade80', fontSize: '0.8rem', fontWeight: 700 }}>{inv.ret}</div></div>
                      </div>
                      <div style={{ height: 4, background: 'rgba(255,255,255,0.07)', borderRadius: 2 }}><div style={{ height: '100%', width: `${inv.pct}%`, background: 'linear-gradient(90deg, #4ade8888, #4ade80)', borderRadius: 2 }} /></div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {activeTab === 'community' && (
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <h3 style={{ fontWeight: 700, fontSize: '1rem' }}>Jambo Feed</h3>
                  <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.8rem' }}>180,247 members</span>
                </div>
                {feed.map((item, i) => (
                  <div key={i} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: '1.1rem', marginBottom: '0.875rem', cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <span style={{ fontSize: '1.5rem', flexShrink: 0 }}>{item.emoji}</span>
                      <div><div style={{ fontWeight: 700, fontSize: '0.875rem', marginBottom: '0.25rem' }}>{item.title}</div><div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.75rem' }}>{item.meta}</div></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: '1.5rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '1rem' }}>Quick Send</div>
              <div style={{ display: 'flex', gap: 8, marginBottom: '0.75rem' }}>
                {[50, 100, 200, 500].map(n => (
                  <button key={n} onClick={() => setSendAmount(n)} style={{ flex: 1, background: sendAmount === n ? 'rgba(191,10,48,0.25)' : 'rgba(255,255,255,0.05)', border: `1px solid ${sendAmount === n ? 'rgba(191,10,48,0.5)' : 'rgba(255,255,255,0.1)'}`, color: '#fff', padding: '0.4rem 0', borderRadius: 8, cursor: 'pointer', fontSize: '0.8rem', fontWeight: sendAmount === n ? 700 : 500 }}>${n}</button>
                ))}
              </div>
              <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 12, padding: '0.875rem', marginBottom: '0.75rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.8rem' }}>
                <div><div style={{ color: 'rgba(255,255,255,0.35)', marginBottom: 2 }}>You send</div><div style={{ fontWeight: 700 }}>${sendAmount} USD</div></div>
                <div><div style={{ color: 'rgba(255,255,255,0.35)', marginBottom: 2 }}>They get</div><div style={{ fontWeight: 700, color: '#ff8080' }}>L$ {receiveAmount}</div></div>
              </div>
              <button onClick={() => setShowModal(true)} style={{ width: '100%', background: RED, color: '#fff', border: 'none', padding: '0.75rem', borderRadius: 100, cursor: 'pointer', fontWeight: 700, fontSize: '0.875rem', boxShadow: '0 0 16px rgba(191,10,48,0.3)' }}>Send ${sendAmount} Now →</button>
            </div>
            <div style={{ background: 'rgba(0,40,104,0.15)', border: '1px solid rgba(0,40,104,0.35)', borderRadius: 20, padding: '1.5rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.75rem' }}>Live Exchange Rate</div>
              <div style={{ fontSize: '2rem', fontWeight: 900, letterSpacing: '-0.04em' }}>194.50</div>
              <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem' }}>USD → LRD · Updated 2 min ago</div>
              <div style={{ marginTop: '0.75rem', color: '#4ade80', fontSize: '0.8rem', fontWeight: 600 }}>↑ 0.3% vs yesterday</div>
            </div>
            <div style={{ background: `rgba(45,125,70,0.1)`, border: `1px solid rgba(45,125,70,0.3)`, borderRadius: 20, padding: '1.5rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.75rem' }}>Portfolio Performance</div>
              <div style={{ fontSize: '2rem', fontWeight: 900, color: '#4ade80', letterSpacing: '-0.04em' }}>$405.00</div>
              <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem' }}>from $350 invested</div>
              <div style={{ marginTop: '0.75rem', color: '#4ade80', fontSize: '0.875rem', fontWeight: 700 }}>+$55 (+15.7%) all time</div>
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: '#0e0e1a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 24, padding: '2rem', width: '100%', maxWidth: 440, position: 'relative' }}>
            <button onClick={() => setShowModal(false)} style={{ position: 'absolute', top: 16, right: 16, background: 'rgba(255,255,255,0.08)', border: 'none', color: 'rgba(255,255,255,0.6)', width: 32, height: 32, borderRadius: '50%', cursor: 'pointer', fontSize: '1rem' }}>×</button>
            <div style={{ fontWeight: 900, fontSize: '1.25rem', marginBottom: '1.5rem' }}>Send Money to Liberia</div>
            {sendStep === 1 && (
              <div>
                <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 14, padding: '1rem', marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.35)', marginBottom: 6 }}>AMOUNT (USD)</div>
                  <input type="number" value={sendAmount} onChange={e => setSendAmount(Number(e.target.value))} style={{ background: 'transparent', border: 'none', outline: 'none', color: '#fff', fontSize: '2rem', fontWeight: 800, width: '100%' }} />
                </div>
                <div style={{ background: 'rgba(191,10,48,0.1)', border: '1px solid rgba(191,10,48,0.2)', borderRadius: 14, padding: '1rem', marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.35)', marginBottom: 6 }}>THEY RECEIVE (LRD)</div>
                  <div style={{ fontSize: '2rem', fontWeight: 800, color: '#ff8080' }}>L$ {receiveAmount}</div>
                </div>
                <button onClick={() => setSendStep(2)} style={{ width: '100%', background: RED, color: '#fff', border: 'none', padding: '1rem', borderRadius: 100, fontWeight: 700, cursor: 'pointer', fontSize: '1rem' }}>Continue →</button>
              </div>
            )}
            {sendStep === 2 && (
              <div>
                <input placeholder="Recipient name" style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff', padding: '0.8rem 1rem', borderRadius: 12, fontSize: '1rem', outline: 'none', marginBottom: '1rem' }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.5rem' }}>
                  {['Lonestar Money', 'Orange Money', 'Bank Transfer'].map((m, i) => (
                    <button key={m} style={{ background: i === 0 ? 'rgba(191,10,48,0.2)' : 'rgba(255,255,255,0.05)', border: `1px solid ${i === 0 ? 'rgba(191,10,48,0.4)' : 'rgba(255,255,255,0.1)'}`, color: '#fff', padding: '0.7rem 1rem', borderRadius: 12, cursor: 'pointer', textAlign: 'left', fontSize: '0.875rem', fontWeight: i === 0 ? 700 : 500 }}>{i === 0 ? '✓ ' : ''}{m}</button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button onClick={() => setSendStep(1)} style={{ flex: 1, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff', padding: '1rem', borderRadius: 100, cursor: 'pointer', fontWeight: 600 }}>Back</button>
                  <button onClick={() => { setSendStep(3); setTimeout(() => { setShowModal(false); setSendStep(1) }, 2500) }} style={{ flex: 2, background: RED, color: '#fff', border: 'none', padding: '1rem', borderRadius: 100, cursor: 'pointer', fontWeight: 700, fontSize: '1rem' }}>Send ${sendAmount} →</button>
                </div>
              </div>
            )}
            {sendStep === 3 && (
              <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>✅</div>
                <div style={{ fontWeight: 900, fontSize: '1.3rem', marginBottom: '0.5rem' }}>Money sent!</div>
                <div style={{ color: 'rgba(255,255,255,0.5)' }}>L$ {receiveAmount} is on its way.</div>
                <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.875rem', marginTop: '0.5rem' }}>Arrives in under 60 seconds 🇱🇷</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
