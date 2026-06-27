'use client'

import { useEffect, useRef, useState } from 'react'

const MAX_RETRIES = 3
const RETRY_DELAY = 3000

function getInitials(name = '') {
  return name
    .trim()
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

function VideoTile({ stream, username, muted, isLocal }) {
  const videoRef = useRef(null)

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream
    }
  }, [stream])

  return (
    <div className="relative flex-shrink-0 w-36 h-24 rounded-xl overflow-hidden bg-[#1a1d2e] border border-[#2d3148]">
      {stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal || muted}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-bold">
            {getInitials(username)}
          </div>
        </div>
      )}

      {/* Name tag */}
      <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between">
        <span className="text-[10px] text-white bg-black/50 px-1.5 py-0.5 rounded truncate max-w-[80px]">
          {isLocal ? 'You' : username}
        </span>
        {isLocal && muted && (
          <span className="w-4 h-4 rounded-full bg-rose-500/80 flex items-center justify-center">
            <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19 11a7 7 0 01-14 0H3a9 9 0 008 8.94V21H9v2h6v-2h-2v-1.06A9 9 0 0021 11h-2z"/>
            </svg>
          </span>
        )}
      </div>
    </div>
  )
}

export default function VideoPanel({ socketId, clients }) {
  const [localStream, setLocalStream] = useState(null)
  const [peers, setPeers] = useState({})   // socketId → { stream, username, call }
  const [muted, setMuted] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [mediaError, setMediaError] = useState(null)

  const peerRef = useRef(null)
  const retriesRef = useRef(0)

  // Map socketId → username from clients list
  const usernameMap = useRef({})
  useEffect(() => {
    clients.forEach((c) => { usernameMap.current[c.socketId] = c.username })
  }, [clients])

  // ── Init PeerJS + getUserMedia ──
  useEffect(() => {
    if (!socketId) return

    let peer = null
    let stream = null

    async function init() {
      // 1. Get local camera/mic
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
        setLocalStream(stream)
        setMediaError(null)
      } catch (err) {
        setMediaError('Camera/mic access denied. Video disabled.')
        stream = null
      }

      // 2. Create PeerJS instance using socket.id as peerId
      const { Peer } = await import('peerjs')
      peer = new Peer(socketId, {
        host: '0.peerjs.com',
        port: 443,
        secure: true,
      })
      peerRef.current = peer

      // 3. Answer incoming calls
      peer.on('call', (call) => {
        call.answer(stream || undefined)
        call.on('stream', (remoteStream) => {
          const remoteId = call.peer
          setPeers((prev) => ({
            ...prev,
            [remoteId]: { stream: remoteStream, username: usernameMap.current[remoteId] || 'Peer', call },
          }))
        })
        call.on('close', () => {
          setPeers((prev) => {
            const next = { ...prev }
            delete next[call.peer]
            return next
          })
        })
      })

      peer.on('error', (err) => {
        if (retriesRef.current < MAX_RETRIES) {
          retriesRef.current++
          setTimeout(init, RETRY_DELAY)
        } else {
          setMediaError(`PeerJS error: ${err.type}`)
        }
      })
    }

    init()

    return () => {
      peerRef.current?.destroy()
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [socketId])

  // ── Call new peers when clients list updates ──
  useEffect(() => {
    const peer = peerRef.current
    const stream = localStream

    if (!peer || !peer.id) return

    clients.forEach((client) => {
      if (client.socketId === socketId) return        // skip self
      if (peers[client.socketId]) return              // already connected

      const call = peer.call(client.socketId, stream || new MediaStream())
      if (!call) return

      call.on('stream', (remoteStream) => {
        setPeers((prev) => ({
          ...prev,
          [client.socketId]: { stream: remoteStream, username: client.username, call },
        }))
      })
      call.on('close', () => {
        setPeers((prev) => {
          const next = { ...prev }
          delete next[client.socketId]
          return next
        })
      })
    })

    // Clean up peers who left the room
    Object.keys(peers).forEach((id) => {
      const stillHere = clients.some((c) => c.socketId === id)
      if (!stillHere) {
        peers[id]?.call?.close()
        setPeers((prev) => {
          const next = { ...prev }
          delete next[id]
          return next
        })
      }
    })
  }, [clients, localStream, socketId])

  function toggleMute() {
    if (!localStream) return
    localStream.getAudioTracks().forEach((t) => { t.enabled = !t.enabled })
    setMuted((m) => !m)
  }

  function toggleVideo() {
    if (!localStream) return
    localStream.getVideoTracks().forEach((t) => { t.enabled = !t.enabled })
    setHidden((h) => !h)
  }

  const remoteEntries = Object.entries(peers)

  return (
    <div className="flex-shrink-0 border-t border-[#2d3148] bg-[#13151f] px-4 py-2 flex items-center gap-3">

      {/* Local tile */}
      <VideoTile
        stream={localStream}
        username="You"
        muted={muted}
        isLocal
      />

      {/* Remote tiles */}
      {remoteEntries.map(([id, { stream, username }]) => (
        <VideoTile key={id} stream={stream} username={username} muted={false} isLocal={false} />
      ))}

      {/* Error banner */}
      {mediaError && (
        <span className="text-xs text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2 py-1 rounded-lg">
          {mediaError}
        </span>
      )}

      {/* Controls */}
      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={toggleMute}
          title={muted ? 'Unmute' : 'Mute'}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
            muted ? 'bg-rose-600/20 text-rose-400' : 'bg-[#1e2030] text-slate-400 hover:text-white'
          }`}
        >
          {muted ? (
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19 11a7 7 0 01-14 0H3a9 9 0 008 8.94V21H9v2h6v-2h-2v-1.06A9 9 0 0021 11h-2zM12 1a4 4 0 00-4 4v6a4 4 0 008 0V5a4 4 0 00-4-4z"/>
              <line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" strokeWidth="2"/>
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 1a4 4 0 00-4 4v6a4 4 0 008 0V5a4 4 0 00-4-4zm-1 16.94V21H9v2h6v-2h-2v-3.06A9 9 0 0021 11h-2a7 7 0 01-14 0H3a9 9 0 008 8.94z"/>
            </svg>
          )}
        </button>

        <button
          onClick={toggleVideo}
          title={hidden ? 'Show camera' : 'Hide camera'}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
            hidden ? 'bg-rose-600/20 text-rose-400' : 'bg-[#1e2030] text-slate-400 hover:text-white'
          }`}
        >
          {hidden ? (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3l18 18" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.069A1 1 0 0121 8.845v6.31a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          )}
        </button>
      </div>
    </div>
  )
}
