'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import toast, { Toaster } from 'react-hot-toast'
import { getSocket } from '@/lib/socket'
import dynamic from 'next/dynamic'
import ChatBox from '@/components/ChatBox'
import WhiteBoard from '@/components/WhiteBoard'
import AiAgent from '@/components/AiAgent'
import VideoPanel from '@/components/VideoPanel'

const CollaborativeEditor = dynamic(
  () => import('@/components/CollaborativeEditor'),
  { ssr: false, loading: () => (
    <div className="h-full flex items-center justify-center text-slate-500">
      <p className="text-sm">Loading editor…</p>
    </div>
  )}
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
  return name
    .trim()
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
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
      setMySocketId(socket.id)
      socket.emit('join-room', { roomId, username: stored })
      toast.success('Connected to room!')
    })

    socket.on('room-users', (users) => {
      setClients(users)
    })

    socket.on('connect_error', () => {
      toast.error('Connection failed — retrying...')
    })

    return () => {
      socket.emit('leave-room', { roomId })
      socket.off('connect')
      socket.off('room-users')
      socket.off('connect_error')
      socket.disconnect()
    }
  }, [roomId, router])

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

  return (
    <div className="flex h-screen bg-[#0f1117] overflow-hidden">
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#1e2030',
            color: '#e2e8f0',
            border: '1px solid #2d3148',
            fontSize: '13px',
          },
        }}
      />

      {/* ── Sidebar ── */}
      <aside className="w-60 flex-shrink-0 bg-[#13151f] border-r border-[#2d3148] flex flex-col h-full">

        {/* Logo */}
        <div className="px-5 py-4 border-b border-[#2d3148]">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
            </div>
            <span className="text-white font-bold text-base tracking-tight">DevSync</span>
          </div>

          {/* Room ID chip */}
          <button
            onClick={copyRoomId}
            title="Click to copy full Room ID"
            className="mt-3 w-full flex items-center gap-2 bg-[#0f1117] border border-[#2d3148] rounded-lg px-3 py-1.5 hover:border-indigo-500 transition group"
          >
            <span className="text-slate-500 text-[10px] font-semibold uppercase tracking-wider">Room</span>
            <span className="text-slate-300 text-xs font-mono truncate flex-1 text-left">
              {roomId?.slice(0, 8)}…
            </span>
            <svg className="w-3 h-3 text-slate-500 group-hover:text-indigo-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          </button>
        </div>

        {/* Connected Users */}
        <div className="px-4 pt-4 pb-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-3">
            Participants ({clients.length})
          </p>
          <ul className="space-y-2 max-h-44 overflow-y-auto pr-1">
            {clients.map((client) => (
              <li key={client.socketId} className="flex items-center gap-2.5">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0 ${avatarColor(client.socketId)}`}>
                  {getInitials(client.username)}
                </div>
                <span className="text-slate-300 text-sm truncate flex-1">{client.username}</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" title="Online" />
              </li>
            ))}
            {clients.length === 0 && (
              <li className="text-slate-600 text-xs italic">Connecting…</li>
            )}
          </ul>
        </div>

        <div className="mx-4 my-3 h-px bg-[#2d3148]" />

        {/* Language Selector */}
        <div className="px-4 mb-4">
          <label className="block text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-2">
            Language
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full bg-[#0f1117] border border-[#2d3148] text-slate-300 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        {/* Tab Navigation */}
        <div className="px-4 mb-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-2">
            Workspace
          </p>
        </div>
        <nav className="px-3 flex-1 space-y-1">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                activeTab === tab
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:bg-[#1e2030] hover:text-slate-200'
              }`}
            >
              {TAB_ICONS[tab]}
              {tab}
            </button>
          ))}
        </nav>

        {/* Leave Room */}
        <div className="p-4 border-t border-[#2d3148]">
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

      {/* ── Main Content ── */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="h-11 flex-shrink-0 border-b border-[#2d3148] flex items-center px-5 gap-3">
          <span className="text-slate-400 text-sm">
            <span className="text-slate-600">Signed in as </span>
            <span className="text-white font-medium">{username}</span>
          </span>
          <span className={`ml-auto flex items-center gap-1.5 text-xs ${socketReady ? 'text-emerald-400' : 'text-amber-400'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${socketReady ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            {socketReady ? 'Connected' : 'Connecting…'}
          </span>
        </div>

        {/* Tab content area */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'Code' && (
            <CollaborativeEditor
              roomId={roomId}
              username={username}
              language={language}
              onCodeChange={setCode}
            />
          )}
          {activeTab === 'Whiteboard' && (
            <WhiteBoard roomId={roomId} />
          )}
          {activeTab === 'Chat' && (
            <ChatBox
              socket={socketReady ? getSocket() : null}
              roomId={roomId}
              username={username}
            />
          )}
          {activeTab === 'AI Agent' && (
            <AiAgent code={code} language={language} />
          )}
        </div>
        {/* Video strip — always visible at the bottom */}
        {mySocketId && (
          <VideoPanel socketId={mySocketId} clients={clients} />
        )}
      </main>
    </div>
  )
}
