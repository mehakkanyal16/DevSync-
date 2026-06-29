'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { v4 as uuidv4 } from 'uuid'
import toast, { Toaster } from 'react-hot-toast'

export default function HomePage() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [roomId, setRoomId] = useState('')
  const [loading, setLoading] = useState(false)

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

  function handleCreateRoom() {
    const validName = validateUsername()
    if (!validName) return

    const newRoomId = uuidv4()
    localStorage.setItem('devsync_username', validName)
    setLoading(true)
    toast.success('Room created! Joining...')
    router.push(`/room/${newRoomId}`)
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
    toast.success('Joining room...')
    router.push(`/room/${trimmedRoom}`)
  }

  // Enter on username: create room if no room ID typed, join if room ID is present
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

  return (
    <main className="min-h-screen bg-[#0f1117] flex items-center justify-center px-4">
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: '#1e2030',
            color: '#e2e8f0',
            border: '1px solid #2d3148',
          },
        }}
      />

      <div className="w-full max-w-md">
        {/* Logo + title */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-600 mb-4">
            <svg
              className="w-8 h-8 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
              />
            </svg>
          </div>
          <h1 className="text-4xl font-bold text-white tracking-tight">DevSync</h1>
          <p className="text-slate-400 mt-2 text-sm">
            Real-time collaborative coding, whiteboard &amp; AI
          </p>
        </div>

        {/* Card */}
        <div className="bg-[#1a1d2e] border border-[#2d3148] rounded-2xl p-8 shadow-2xl">
          {/* Username */}
          <div className="mb-5">
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Your Name
            </label>
            <input
              type="text"
              placeholder="e.g. Mehak"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={handleUsernameKeyDown}
              maxLength={30}
              className="w-full bg-[#0f1117] border border-[#2d3148] rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
            />
          </div>

          {/* Create Room */}
          <button
            onClick={handleCreateRoom}
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-colors duration-200 mb-4"
          >
            Create New Room
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-px bg-[#2d3148]" />
            <span className="text-slate-500 text-xs font-medium">OR JOIN EXISTING</span>
            <div className="flex-1 h-px bg-[#2d3148]" />
          </div>

          {/* Room ID */}
          <div className="mb-5">
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Room ID
            </label>
            <input
              type="text"
              placeholder="Paste room ID here"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              onKeyDown={handleRoomKeyDown}
              className="w-full bg-[#0f1117] border border-[#2d3148] rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
            />
          </div>

          <button
            onClick={handleJoinRoom}
            disabled={loading}
            className="w-full bg-[#2d3148] hover:bg-[#363b5e] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-colors duration-200"
          >
            Join Room
          </button>
        </div>

        <p className="text-center text-slate-600 text-xs mt-6">
          Share your Room ID with teammates to collaborate instantly
        </p>
      </div>
    </main>
  )
}
