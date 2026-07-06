'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { v4 as uuidv4 } from 'uuid'
import toast, { Toaster } from 'react-hot-toast'

const FEATURE_PILLS = [
  'Shared IDE',
  'Live Video & Audio',
  'AI Debugging',
  'Whiteboard',
  'Real-time Chat',
  'Peer-to-Peer',
  'Retry Mechanism',
]

export default function HomePage() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [roomId, setRoomId] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const nameInputRef = useRef(null)

  function validateUsername() {
    const trimmed = username.trim()
    if (!trimmed) {
      toast.error('Please enter a username')
      return null
    }
    if (trimmed.length < 2) {
      toast.error('Username must be at least 2 characters')
      return null
    }
    return trimmed
  }

  // Generates a room ID and shows it on screen — doesn't navigate yet,
  // so the same ID can be shared before entering.
  function handleCreateRoom() {
    const newRoomId = uuidv4()
    setRoomId(newRoomId)
    if (!username.trim()) {
      toast.success('Room ID generated — enter your name to join')
      nameInputRef.current?.focus()
    } else {
      toast.success('Room ID generated — click Enter Room to join')
    }
  }

  function handleCopyRoomId() {
    const trimmedRoom = roomId.trim()
    if (!trimmedRoom) return
    navigator.clipboard.writeText(trimmedRoom)
    setCopied(true)
    toast.success('Room ID copied')
    setTimeout(() => setCopied(false), 1500)
  }

  function handleJoinRoom() {
    const validName = validateUsername()
    if (!validName) return

    const trimmedRoom = roomId.trim()
    if (!trimmedRoom) {
      toast.error('Please enter a Room ID')
      return
    }

    localStorage.setItem('devsync_username', validName)
    setLoading(true)
    toast.success('Entering room...')
    router.push(`/room/${trimmedRoom}`)
  }

  // Enter on username: no Room ID typed yet → create one; otherwise enter that room
  function handleUsernameKeyDown(e) {
    if (e.key === 'Enter') {
      if (roomId.trim()) handleJoinRoom()
      else handleCreateRoom()
    }
  }

  // Enter on room ID field always joins
  function handleRoomKeyDown(e) {
    if (e.key === 'Enter') handleJoinRoom()
  }

  function scrollToForm() {
    nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    nameInputRef.current?.focus()
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080910] font-sans">
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: '#0d0e18',
            color: '#e8e9f5',
            border: '1px solid rgba(255,255,255,.1)',
          },
        }}
      />

      {/* Background glow */}
      <div
        className="pointer-events-none absolute left-1/2 top-[-60px] h-[700px] w-[1100px] -translate-x-1/2"
        style={{
          background:
            'radial-gradient(ellipse at 50% 25%, rgba(99,102,241,.15) 0%, rgba(139,92,246,.07) 45%, transparent 72%)',
        }}
      />
      {/* Dot grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,.06) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* NAV */}
      <nav className="relative z-10 flex h-16 items-center justify-between border-b border-white/[.055] px-6 sm:px-10 lg:px-14">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-[9px] bg-gradient-to-br from-indigo-500 to-violet-500 shadow-[0_0_28px_rgba(99,102,241,.45)]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M5 6h14M5 10h10M5 14h12" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </div>
          <span className="text-lg font-bold tracking-tight text-[#e8e9f5]">DevSync</span>
        </div>

        <button
          onClick={scrollToForm}
          className="rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(99,102,241,.35)] transition hover:brightness-110"
        >
          Create a Room →
        </button>
      </nav>

      {/* HERO */}
      <section className="relative z-10 flex flex-col items-center justify-center px-6 pb-16 pt-16 text-center sm:pt-24">
        {/* Badge */}
        <div className="mb-7 flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/[.09] px-4.5 py-1.5">
          <div className="h-1.5 w-1.5 rounded-full bg-indigo-400 shadow-[0_0_10px_rgba(129,140,248,.9)]" />
          <span className="text-xs font-medium tracking-wide text-indigo-400">
            Powered by PeerJS &amp; Gemini AI
          </span>
        </div>

        {/* Headline */}
        <h1 className="mb-5 max-w-4xl text-4xl font-bold leading-[1.05] tracking-tight text-[#e8e9f5] sm:text-6xl lg:text-7xl xl:text-[80px]">
          Code Together,
          <br />
          <span className="text-indigo-400">In Real Time.</span>
        </h1>

        {/* Subtitle */}
        <p className="mb-10 max-w-xl text-base leading-relaxed text-[#6b7280] sm:text-lg">
          The collaborative IDE for engineering teams. Shared code, live video, AI debugging,
          and a whiteboard — all in one room.
        </p>

        {/* Name + Create + Join — one straight row */}
        <div className="mb-12 flex w-full max-w-3xl flex-col items-stretch gap-3.5 sm:flex-row sm:justify-center">
          <input
            ref={nameInputRef}
            type="text"
            placeholder="Your name"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={handleUsernameKeyDown}
            maxLength={30}
            className="min-h-[54px] rounded-xl border border-white/10 bg-[#0f1019] px-5 text-sm text-[#e8e9f5] placeholder-[#3d3e55] outline-none transition focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/40 sm:w-48"
          />

          <button
            onClick={handleCreateRoom}
            disabled={loading}
            className="flex min-h-[54px] items-center justify-center whitespace-nowrap rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 px-8 text-[15px] font-semibold text-white shadow-[0_0_32px_rgba(99,102,241,.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Create a Room
          </button>

          <div className="flex min-h-[54px] items-center overflow-hidden rounded-xl border border-white/10 bg-[#0f1019]">
            <input
              type="text"
              placeholder="Enter room ID..."
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              onKeyDown={handleRoomKeyDown}
              className="w-full min-w-0 flex-1 bg-transparent px-5 font-mono text-sm text-[#e8e9f5] placeholder-[#3d3e55] outline-none sm:w-56"
            />
            {roomId.trim() && (
              <button
                onClick={handleCopyRoomId}
                title="Copy Room ID"
                className="flex items-center border-l border-white/10 px-3.5 text-[#7879a0] transition hover:text-[#e8e9f5]"
              >
                {copied ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                    <path d="M20 6L9 17l-5-5" stroke="#34d399" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                    <rect x="9" y="9" width="12" height="12" rx="2" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                )}
              </button>
            )}
            <button
              onClick={handleJoinRoom}
              disabled={loading}
              className="whitespace-nowrap border-l border-white/10 bg-indigo-500/[.12] px-6 text-sm font-medium text-indigo-400 transition hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Enter Room →
            </button>
          </div>
        </div>

        {/* Feature pills */}
        <div className="flex max-w-2xl flex-wrap justify-center gap-2.5">
          {FEATURE_PILLS.map((feature) => (
            <span
              key={feature}
              className="rounded-full border border-white/[.07] bg-white/[.04] px-4 py-1.5 text-xs text-[#6b7280]"
            >
              {feature}
            </span>
          ))}
        </div>
      </section>

      {/* Floating card: code snippet */}
      <div className="animate-float1 pointer-events-none absolute right-12 top-24 hidden w-[280px] rounded-xl border border-white/10 bg-[#0d0e18] shadow-[0_32px_80px_rgba(0,0,0,.65)] xl:block">
        <div className="flex items-center gap-1.5 border-b border-white/[.07] px-3.5 py-2.5">
          <div className="h-2 w-2 rounded-full bg-red-400" />
          <div className="h-2 w-2 rounded-full bg-amber-400" />
          <div className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="ml-2 font-mono text-[11px] text-[#6b7280]">main.ts</span>
          <div className="ml-auto rounded bg-gradient-to-br from-indigo-500 to-violet-500 px-2 py-0.5 text-[10px] font-bold text-white">
            Alex
          </div>
        </div>
        <div className="space-y-1.5 px-4 py-3.5 font-mono text-xs leading-relaxed">
          <div>
            <span className="text-[#c792ea]">import</span>
            <span className="text-[#c8cce0]"> {'{ Peer }'} </span>
            <span className="text-[#c792ea]">from</span>
            <span className="text-[#c3e88d]"> 'peerjs'</span>
          </div>
          <div className="h-1" />
          <div>
            <span className="text-[#c792ea]">async function</span>
            <span className="text-[#82aaff]"> initRoom</span>
            <span className="text-[#c8cce0]">(id) {'{'}</span>
          </div>
          <div>
            <span className="text-[#c8cce0]">&nbsp;&nbsp;</span>
            <span className="text-[#c792ea]">const</span>
            <span className="text-[#c8cce0]"> peer =</span>
            <span className="text-[#c792ea]"> new</span>
            <span className="text-[#82aaff]"> Peer</span>
            <span className="text-[#c8cce0]">(id)</span>
          </div>
          <div>
            <span className="text-[#c8cce0]">&nbsp;&nbsp;peer.</span>
            <span className="text-[#82aaff]">on</span>
            <span className="text-[#c8cce0]">(</span>
            <span className="text-[#c3e88d]">'open'</span>
            <span className="text-[#c8cce0]">, cb)</span>
          </div>
          <div>
            <span className="text-[#c792ea]">&nbsp;&nbsp;return</span>
            <span className="text-[#c8cce0]"> peer</span>
            <span className="animate-caret ml-0.5 inline-block h-3.5 w-0.5 align-text-bottom bg-[#e8e9f5]" />
          </div>
          <div className="text-[#c8cce0]">{'}'}</div>
        </div>
      </div>

      {/* Floating card: participants */}
      <div className="animate-float2 pointer-events-none absolute left-12 top-32 hidden w-[216px] rounded-xl border border-white/10 bg-[#0d0e18] p-4 shadow-[0_24px_64px_rgba(0,0,0,.6)] xl:block">
        <div className="mb-3.5 text-[10px] font-semibold uppercase tracking-wider text-[#6b7280]">
          In this room · 3
        </div>
        <div className="flex flex-col gap-2.5">
          {[
            { initial: 'A', name: 'Alex Chen', status: 'Editing', gradient: 'from-indigo-500 to-violet-500', online: true },
            { initial: 'S', name: 'Sara Kim', status: 'Watching', gradient: 'from-pink-500 to-orange-500', online: true },
            { initial: 'M', name: 'Marco T.', status: 'Away', gradient: 'from-cyan-500 to-blue-500', online: false },
          ].map((p) => (
            <div key={p.name} className="flex items-center gap-2.5">
              <div className="relative flex-shrink-0">
                <div
                  className={`flex h-[30px] w-[30px] items-center justify-center rounded-full bg-gradient-to-br ${p.gradient} text-[11px] font-bold text-white`}
                >
                  {p.initial}
                </div>
                <div
                  className={`absolute -bottom-px -right-px h-[9px] w-[9px] rounded-full border-2 border-[#0d0e18] ${
                    p.online ? 'bg-emerald-400' : 'bg-[#6b7280]'
                  }`}
                />
              </div>
              <div>
                <div className="text-[13px] font-medium leading-tight text-[#e8e9f5]">{p.name}</div>
                <div className={`text-[10px] ${p.online ? 'text-emerald-400' : 'text-[#6b7280]'}`}>
                  ● {p.status}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom gradient fade */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-[#080910] to-transparent" />
    </main>
  )
}
