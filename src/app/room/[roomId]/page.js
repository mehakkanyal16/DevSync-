'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import toast, { Toaster } from 'react-hot-toast'
import { getSocket } from '@/lib/socket'
import dynamic from 'next/dynamic'
import ChatBox from '@/components/ChatBox'
import WhiteBoard from '@/components/WhiteBoard'
import AiAgent from '@/components/AiAgent'
import VideoPanel from '@/components/VideoPanel'
import ErrorBoundary from '@/components/ErrorBoundary'

const CollaborativeEditor = dynamic(
  () => import('@/components/CollaborativeEditor'),
  {
    ssr: false,
    loading: () => (
      <div className="h-full flex items-center justify-center text-[#6b7280]">
        <div className="flex flex-col items-center gap-3">
          <svg className="w-6 h-6 animate-spin text-indigo-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
          <p className="text-sm">Loading editor…</p>
        </div>
      </div>
    ),
  }
)

const TABS = ['Code', 'Whiteboard', 'Chat', 'AI Agent']

const LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C++' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
]

const TAB_ICONS = {
  Code: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
    </svg>
  ),
  Whiteboard: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536M9 13l6.586-6.586a2 2 0 112.828 2.828L11.828 15.828a2 2 0 01-1.414.586H9v-2a2 2 0 01.586-1.414z" />
    </svg>
  ),
  Chat: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
    </svg>
  ),
  'AI Agent': (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2" />
    </svg>
  ),
}

function getInitials(name = '') {
  return name.trim().split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}

const AVATAR_COLORS = [
  'bg-indigo-500', 'bg-violet-500', 'bg-pink-500',
  'bg-rose-500', 'bg-amber-500', 'bg-teal-500',
  'bg-cyan-500', 'bg-emerald-500',
]

function avatarColor(socketId = '') {
  const code = socketId.charCodeAt(0) + socketId.charCodeAt(1)
  return AVATAR_COLORS[code % AVATAR_COLORS.length]
}

export default function RoomPage() {
  const { roomId } = useParams()
  const router = useRouter()

  const [username, setUsername] = useState('')
  const [clients, setClients] = useState([])
  const [activeTab, setActiveTab] = useState('Code')
  const [language, setLanguage] = useState('javascript')
  const [socketReady, setSocketReady] = useState(false)
  const [code, setCode] = useState('')
  const [mySocketId, setMySocketId] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [connecting, setConnecting] = useState(true)
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [isRunning, setIsRunning] = useState(false)
  const [messages, setMessages] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [aiMessages, setAiMessages] = useState([])
  const [terminalHeight, setTerminalHeight] = useState(208)

  const activeTabRef = useRef('Code')
  const outputRef = useRef(null)

  const prevClientsRef = useRef([])

  // ── Join / leave notifications ──
  useEffect(() => {
    if (!socketReady) return
    const prev = prevClientsRef.current
    const curr = clients

    curr.forEach((c) => {
      if (c.socketId !== mySocketId && !prev.find((p) => p.socketId === c.socketId)) {
        toast(`${c.username} joined the room`, { icon: '👋' })
      }
    })

    prev.forEach((p) => {
      if (!curr.find((c) => c.socketId === p.socketId)) {
        toast(`${p.username} left the room`, { icon: '👋' })
      }
    })

    prevClientsRef.current = curr
  }, [clients, socketReady, mySocketId])

  // ── Socket lifecycle ──
  useEffect(() => {
    const stored = localStorage.getItem('devsync_username')
    if (!stored) {
      toast.error('No username found — redirecting home')
      router.replace('/')
      return
    }
    setUsername(stored)

    const socket = getSocket()
    socket.connect()

    socket.on('connect', () => {
      setSocketReady(true)
      setConnecting(false)
      setMySocketId(socket.id)
      socket.emit('join-room', { roomId, username: stored })
      toast.success('Connected to room!')
    })

    socket.on('room-users', (users) => {
      setClients(users)
    })

    socket.on('connect_error', () => {
      toast.error('Connection failed — retrying…')
    })

    socket.on('code-output', ({ output, runner }) => {
      setOutput(output)
      toast(`Output from ${runner}`, { icon: '▶' })
    })

    socket.on('chat-message', (msg) => {
      setMessages((prev) => [...prev, msg])
      if (activeTabRef.current !== 'Chat') {
        setUnreadCount((n) => n + 1)
        toast(`${msg.username}: ${msg.message.slice(0, 40)}${msg.message.length > 40 ? '…' : ''}`, { icon: '💬' })
      }
    })

    return () => {
      socket.emit('leave-room', { roomId })
      socket.off('connect')
      socket.off('room-users')
      socket.off('connect_error')
      socket.off('code-output')
      socket.off('chat-message')
      socket.disconnect()
    }
  }, [roomId, router])

  const runCode = useCallback(async () => {
    if (!code.trim()) { toast.error('Nothing to run'); return }
    setIsRunning(true)
    setOutput('')
    try {
      const res = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, code, stdin: input }),
      })
      const data = await res.json()
      const result = data.run
      const output = result.stdout || result.stderr || 'No output'
      if (result.stdout) toast.success('Ran successfully')
      else toast.error('Check output for errors')
      setOutput(output)
      // Broadcast output to all other users in the room
      const socket = getSocket()
      socket.emit('code-output', { roomId, output, runner: username })
    } catch {
      setOutput('Error: could not execute code')
      toast.error('Execution failed')
    } finally {
      setIsRunning(false)
    }
  }, [code, language, input, roomId, username])

  // Follow the newest output, like a real terminal
  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight
    }
  }, [output])

  // Drag the top edge to resize the terminal panel, VSCode-style
  const startTerminalResize = useCallback((e) => {
    e.preventDefault()
    const startY = e.clientY
    const startHeight = terminalHeight

    function onMove(ev) {
      const next = startHeight + (startY - ev.clientY)
      setTerminalHeight(Math.min(560, Math.max(120, next)))
    }
    function onUp() {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    document.body.style.cursor = 'row-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [terminalHeight])

  const handleLeave = useCallback(() => {
    const socket = getSocket()
    socket.emit('leave-room', { roomId })
    socket.disconnect()
    router.push('/')
  }, [roomId, router])

  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId)
    toast.success('Room ID copied!')
  }

  const switchTab = (tab) => {
    setActiveTab(tab)
    activeTabRef.current = tab
    setSidebarOpen(false)
    if (tab === 'Chat') setUnreadCount(0)
  }

  // ── Full-screen connection loader ──
  if (connecting) {
    return (
      <div className="min-h-screen bg-[#080910] flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center shadow-[0_0_28px_rgba(99,102,241,.45)]">
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
          </svg>
        </div>
        <p className="text-[#e8e9f5] font-semibold text-lg">DevSync</p>
        <p className="text-[#6b7280] text-sm">Connecting to room…</p>
        <svg className="w-5 h-5 animate-spin text-indigo-400 mt-2" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
        </svg>
      </div>
    )
  }

  const sidebar = (
    <aside className="w-60 flex-shrink-0 bg-[#0c0d16] border-r border-white/10 flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 py-4 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center flex-shrink-0">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
            </svg>
          </div>
          <span className="text-[#e8e9f5] font-bold text-base tracking-tight">DevSync</span>
        </div>

        <button
          onClick={copyRoomId}
          title="Click to copy full Room ID"
          className="mt-3 w-full flex items-center gap-2 bg-[#080910] border border-white/10 rounded-lg px-3 py-1.5 hover:border-indigo-500 transition group"
        >
          <span className="text-[#6b7280] text-[10px] font-semibold uppercase tracking-wider">Room</span>
          <span className="text-[#c8cce0] text-xs font-mono truncate flex-1 text-left">
            {roomId?.slice(0, 8)}…
          </span>
          <svg className="w-3 h-3 text-[#6b7280] group-hover:text-indigo-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        </button>
      </div>

      {/* Participants */}
      <div className="px-4 pt-4 pb-2">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#6b7280] mb-3">
          Participants ({clients.length})
        </p>
        <ul className="space-y-2 max-h-44 overflow-y-auto pr-1">
          {clients.map((client) => (
            <li key={client.socketId} className="flex items-center gap-2.5">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0 ${avatarColor(client.socketId)}`}>
                {getInitials(client.username)}
              </div>
              <span className="text-[#c8cce0] text-sm truncate flex-1">
                {client.username}{client.socketId === mySocketId ? ' (you)' : ''}
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
            </li>
          ))}
        </ul>
      </div>

      <div className="mx-4 my-3 h-px bg-white/10" />

      {/* Language */}
      <div className="px-4 mb-4">
        <label className="block text-[10px] font-semibold uppercase tracking-widest text-[#6b7280] mb-2">
          Language
        </label>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="w-full bg-[#080910] border border-white/10 text-[#c8cce0] text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500 cursor-pointer"
        >
          {LANGUAGES.map((lang) => (
            <option key={lang.value} value={lang.value}>{lang.label}</option>
          ))}
        </select>
      </div>

      {/* Tabs */}
      <div className="px-4 mb-2">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#6b7280] mb-2">Workspace</p>
      </div>
      <nav className="px-3 flex-1 space-y-1">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => switchTab(tab)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              activeTab === tab
                ? 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white'
                : 'text-[#7879a0] hover:bg-white/[.06] hover:text-[#e8e9f5]'
            }`}
          >
            {TAB_ICONS[tab]}
            {tab}
            {tab === 'Chat' && unreadCount > 0 && (
              <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* Leave */}
      <div className="p-4 border-t border-white/10">
        <button
          onClick={handleLeave}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-600/10 hover:bg-rose-600/20 border border-rose-600/30 text-rose-400 hover:text-rose-300 rounded-xl text-sm font-medium transition"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Leave Room
        </button>
      </div>
    </aside>
  )

  return (
    <div className="flex h-screen bg-[#080910] overflow-hidden">
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#0d0e18',
            color: '#e8e9f5',
            border: '1px solid rgba(255,255,255,.1)',
            fontSize: '13px',
          },
        }}
      />

      {/* Desktop sidebar */}
      <div className="hidden md:flex">{sidebar}</div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="w-60 h-full flex flex-col">{sidebar}</div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden min-w-0 min-h-0">
        {/* Top bar */}
        <div className="h-11 flex-shrink-0 border-b border-white/10 flex items-center px-4 gap-3">
          {/* Hamburger — mobile only */}
          <button
            className="md:hidden text-[#7879a0] hover:text-[#e8e9f5] p-1"
            onClick={() => setSidebarOpen(true)}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <span className="text-[#7879a0] text-sm hidden sm:block">
            <span className="text-[#4b4d63]">Signed in as </span>
            <span className="text-[#e8e9f5] font-medium">{username}</span>
          </span>

          {/* Active tab label — mobile */}
          <span className="text-[#e8e9f5] text-sm font-medium sm:hidden">{activeTab}</span>

          <span className={`ml-auto flex items-center gap-1.5 text-xs ${socketReady ? 'text-emerald-400' : 'text-amber-400'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${socketReady ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            <span className="hidden sm:inline">{socketReady ? 'Connected' : 'Connecting…'}</span>
          </span>
        </div>

        {/* Tab content + video panel */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        <div className="flex-1 overflow-hidden min-w-0 min-h-0">
          <ErrorBoundary>
            {activeTab === 'Code' && (
              <div className="h-full flex flex-col">
                <div className="flex-1 overflow-hidden min-h-0">
                  <CollaborativeEditor
                    roomId={roomId}
                    username={username}
                    language={language}
                    onCodeChange={setCode}
                  />
                </div>

                {/* Terminal panel */}
                <div
                  className="flex-shrink-0 flex flex-col min-h-0"
                  style={{ height: terminalHeight }}
                >
                  {/* Drag handle — resize like VSCode's terminal */}
                  <div
                    onMouseDown={startTerminalResize}
                    title="Drag to resize"
                    className="h-1.5 flex-shrink-0 cursor-row-resize bg-white/10 hover:bg-indigo-500/50 transition-colors"
                  />
                  <div className="flex-1 min-h-0 flex flex-col bg-[#0c0d16]">
                  <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 flex-shrink-0">
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-[#6b7280]">Terminal</span>
                    <button
                      onClick={runCode}
                      disabled={isRunning}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg transition"
                    >
                      {isRunning ? (
                        <>
                          <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                          </svg>
                          Running…
                        </>
                      ) : (
                        <>
                          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                          Run
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-1 min-h-0 overflow-hidden">
                    {/* Stdin */}
                    <div className="flex flex-col w-1/3 min-w-0 border-r border-white/10">
                      <span className="px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-[#6b7280] border-b border-white/10 flex-shrink-0">
                        Stdin
                      </span>
                      <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Enter input..."
                        className="flex-1 min-h-0 bg-transparent text-[#c8cce0] text-xs font-mono px-3 py-2 resize-none focus:outline-none placeholder:text-[#4b4d63]"
                      />
                    </div>

                    {/* Output */}
                    <div className="flex flex-col flex-1 min-w-0">
                      <span className="px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-[#6b7280] border-b border-white/10 flex-shrink-0">
                        Output
                      </span>
                      <pre
                        ref={outputRef}
                        className="flex-1 min-h-0 overflow-auto text-xs font-mono px-3 py-2 text-[#c8cce0] whitespace-pre-wrap break-words"
                      >
                        {output || <span className="text-[#4b4d63]">Output will appear here…</span>}
                      </pre>
                    </div>
                  </div>
                  </div>
                </div>
              </div>
            )}
            {activeTab === 'Whiteboard' && <WhiteBoard roomId={roomId} />}
            {activeTab === 'Chat' && (
              <ChatBox
                socket={socketReady ? getSocket() : null}
                roomId={roomId}
                username={username}
                messages={messages}
              />
            )}
            {activeTab === 'AI Agent' && (
              <AiAgent code={code} language={language} messages={aiMessages} setMessages={setAiMessages} />
            )}
          </ErrorBoundary>
        </div>

        {/* Video panel — bottom strip on mobile, right-docked column on large screens */}
        {mySocketId && (
          <ErrorBoundary>
            <VideoPanel socketId={mySocketId} clients={clients} roomId={roomId} />
          </ErrorBoundary>
        )}
        </div>
      </main>
    </div>
  )
}
