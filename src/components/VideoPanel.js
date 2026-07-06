'use client'

import { useEffect, useRef, useState } from 'react'
import { getSocket } from '@/lib/socket'

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

function getInitials(name = '') {
  return name.trim().split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}

// Same hex family/hash as the sidebar's participant avatars, so a given
// socketId reads as the same color everywhere in the room.
const TILE_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e',
  '#f59e0b', '#14b8a6', '#06b6d4', '#10b981',
]

function colorForSocket(socketId = '') {
  const code = socketId.charCodeAt(0) + socketId.charCodeAt(1)
  return TILE_COLORS[code % TILE_COLORS.length]
}

function VideoTile({ stream, username, isLocal, micOn, cameraOn, borderColor }) {
  const videoRef = useRef(null)
  const showVideo = stream && (isLocal ? cameraOn : true)

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream
    }
  }, [stream])

  return (
    <div
      className="relative flex-shrink-0 w-40 lg:w-full aspect-video rounded-lg overflow-hidden bg-[#0d0e18]"
      style={{ border: `2px solid ${borderColor}` }}
    >
      {showVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal || !micOn}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold"
            style={{ backgroundColor: borderColor }}
          >
            {getInitials(username)}
          </div>
        </div>
      )}

      <span className="absolute bottom-1.5 left-1.5 text-[10px] font-medium text-white bg-black/60 px-1.5 py-0.5 rounded truncate max-w-[70%]">
        {isLocal ? 'You' : username}
      </span>

      <span
        className={`absolute top-1.5 right-1.5 w-[18px] h-[18px] rounded-full flex items-center justify-center border ${
          micOn ? 'bg-emerald-400/20 border-emerald-400/50' : 'bg-rose-500/20 border-rose-500/50'
        }`}
      >
        {micOn ? (
          <svg className="w-2.5 h-2.5 text-emerald-400" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 1a4 4 0 00-4 4v6a4 4 0 008 0V5a4 4 0 00-4-4zm-1 16.94V21H9v2h6v-2h-2v-3.06A9 9 0 0021 11h-2a7 7 0 01-14 0H3a9 9 0 008 8.94z"/>
          </svg>
        ) : (
          <svg className="w-2.5 h-2.5 text-rose-400" fill="currentColor" viewBox="0 0 24 24">
            <path d="M19 11a7 7 0 01-14 0H3a9 9 0 008 8.94V21H9v2h6v-2h-2v-1.06A9 9 0 0021 11h-2zM12 1a4 4 0 00-4 4v6a4 4 0 008 0V5a4 4 0 00-4-4z"/>
            <line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" strokeWidth="2"/>
          </svg>
        )}
      </span>
    </div>
  )
}

export default function VideoPanel({ socketId, roomId, clients }) {
  const [localStream, setLocalStream] = useState(null)
  const [remoteStreams, setRemoteStreams] = useState({})
  const [muted, setMuted] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [mediaError, setMediaError] = useState(null)
  const [collapsed, setCollapsed] = useState(false)

  const localStreamRef = useRef(null)
  const pcsRef = useRef({})
  const usernameMap = useRef({})

  useEffect(() => {
    clients.forEach((c) => { usernameMap.current[c.socketId] = c.username })
  }, [clients])

  function createPC(remoteSocketId) {
    if (pcsRef.current[remoteSocketId]) return pcsRef.current[remoteSocketId]

    const socket = getSocket()
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    pcsRef.current[remoteSocketId] = pc

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current)
      })
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        socket.emit('webrtc-ice-candidate', { to: remoteSocketId, candidate: e.candidate })
      }
    }

    pc.ontrack = (e) => {
      const [remoteStream] = e.streams
      if (remoteStream) {
        setRemoteStreams((prev) => ({ ...prev, [remoteSocketId]: remoteStream }))
      }
    }

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
        pc.close()
        delete pcsRef.current[remoteSocketId]
        setRemoteStreams((prev) => { const n = { ...prev }; delete n[remoteSocketId]; return n })
      }
    }

    return pc
  }

  useEffect(() => {
    if (!socketId || !roomId) return

    let destroyed = false
    const socket = getSocket()

    async function init() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        })
        if (destroyed) { stream.getTracks().forEach((t) => t.stop()); return }
        localStreamRef.current = stream
        setLocalStream(stream)
        setMediaError(null)
      } catch {
        setMediaError('Camera/mic access denied. Video disabled.')
      }

      if (destroyed) return
      socket.emit('video-ready', { roomId })
    }

    // A new user joined and is ready for video — we (the existing user) create the offer
    async function onVideoUserJoined({ socketId: remoteId }) {
      if (destroyed || remoteId === socketId) return
      const pc = createPC(remoteId)
      try {
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        socket.emit('webrtc-offer', { to: remoteId, offer })
      } catch (err) {
        console.warn('[WebRTC] offer error', err)
      }
    }

    // We received an offer — create answer
    async function onOffer({ from, offer }) {
      if (destroyed) return
      const pc = createPC(from)
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer))
        const answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        socket.emit('webrtc-answer', { to: from, answer })
      } catch (err) {
        console.warn('[WebRTC] answer error', err)
      }
    }

    // We received an answer to our offer
    async function onAnswer({ from, answer }) {
      if (destroyed) return
      const pc = pcsRef.current[from]
      if (pc) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(answer))
        } catch (err) {
          console.warn('[WebRTC] setRemoteDescription error', err)
        }
      }
    }

    // ICE candidate exchange
    async function onIceCandidate({ from, candidate }) {
      if (destroyed) return
      const pc = pcsRef.current[from]
      if (pc) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate))
        } catch (err) {
          console.warn('[WebRTC] addIceCandidate error', err)
        }
      }
    }

    socket.on('video-user-joined', onVideoUserJoined)
    socket.on('webrtc-offer', onOffer)
    socket.on('webrtc-answer', onAnswer)
    socket.on('webrtc-ice-candidate', onIceCandidate)

    init()

    return () => {
      destroyed = true
      socket.off('video-user-joined', onVideoUserJoined)
      socket.off('webrtc-offer', onOffer)
      socket.off('webrtc-answer', onAnswer)
      socket.off('webrtc-ice-candidate', onIceCandidate)
      Object.values(pcsRef.current).forEach((pc) => pc.close())
      pcsRef.current = {}
      localStreamRef.current?.getTracks().forEach((t) => t.stop())
      localStreamRef.current = null
    }
  }, [socketId, roomId])

  // Clean up peer connections for users who left
  useEffect(() => {
    const currentIds = new Set(clients.map((c) => c.socketId))
    Object.keys(pcsRef.current).forEach((id) => {
      if (!currentIds.has(id)) {
        pcsRef.current[id].close()
        delete pcsRef.current[id]
        setRemoteStreams((prev) => { const n = { ...prev }; delete n[id]; return n })
      }
    })
  }, [clients])

  function toggleMute() {
    if (!localStreamRef.current) return
    localStreamRef.current.getAudioTracks().forEach((t) => { t.enabled = !t.enabled })
    setMuted((m) => !m)
  }

  function toggleVideo() {
    if (!localStreamRef.current) return
    localStreamRef.current.getVideoTracks().forEach((t) => { t.enabled = !t.enabled })
    setHidden((h) => !h)
  }

  const activeCount = 1 + Object.keys(remoteStreams).length

  if (collapsed) {
    return (
      <div className="flex-shrink-0 lg:h-full lg:w-11 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0c0d16] flex items-center justify-center px-3 py-2 lg:px-0 lg:py-4">
        <button
          onClick={() => setCollapsed(false)}
          title="Show video"
          className="flex items-center gap-2 lg:flex-col lg:gap-2.5 text-[#7879a0] hover:text-[#e8e9f5] transition"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.069A1 1 0 0121 8.845v6.31a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          <span className="text-xs font-medium lg:hidden">Show video ({activeCount})</span>
          <span
            className="hidden lg:block text-[10px] font-medium tracking-wider"
            style={{ writingMode: 'vertical-rl' }}
          >
            Video · {activeCount}
          </span>
        </button>
      </div>
    )
  }

  return (
    <div className="flex-shrink-0 lg:flex-shrink lg:w-64 lg:h-full lg:overflow-y-auto border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0c0d16] px-4 py-2.5 lg:px-3.5 lg:py-3.5 flex items-center lg:flex-col lg:items-stretch gap-3">

      {/* Desktop header — hidden on the mobile strip */}
      <div className="hidden lg:flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-[#6b7280]">Live Video</span>
        <div className="flex items-center gap-2.5">
          <span className="flex items-center gap-1.5 text-[10px] font-medium text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,.8)]" />
            {activeCount} active
          </span>
          <button
            onClick={() => setCollapsed(true)}
            title="Hide video panel"
            className="text-[#7879a0] hover:text-[#e8e9f5] transition"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2.5 overflow-x-auto lg:flex-col lg:items-stretch lg:overflow-x-visible lg:overflow-y-auto lg:gap-2.5">
        <VideoTile
          stream={localStream}
          username="You"
          isLocal
          micOn={!muted}
          cameraOn={!hidden}
          borderColor="#6366f1"
        />

        {Object.entries(remoteStreams).map(([id, stream]) => (
          <VideoTile
            key={id}
            stream={stream}
            username={usernameMap.current[id] || 'Peer'}
            isLocal={false}
            micOn
            cameraOn
            borderColor={colorForSocket(id)}
          />
        ))}
      </div>

      {mediaError && (
        <span className="flex-shrink-0 text-xs text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2 py-1 rounded-lg lg:w-full">
          {mediaError}
        </span>
      )}

      <div className="ml-auto lg:ml-0 lg:mt-auto lg:w-full flex flex-shrink-0 items-center justify-end lg:justify-center gap-3 lg:gap-4 lg:pt-3 lg:border-t lg:border-white/10">
        <span className="hidden sm:flex lg:hidden items-center gap-1.5 text-xs text-[#6b7280]">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,.8)]" />
          {activeCount} active
        </span>
        <div className="hidden sm:block lg:hidden w-px h-5 bg-white/10" />
        <button
          onClick={toggleMute}
          title={muted ? 'Unmute' : 'Mute'}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
            muted ? 'bg-rose-600/20 text-rose-400' : 'bg-[#0d0e18] border border-white/10 text-[#7879a0] hover:text-[#e8e9f5]'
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
            hidden ? 'bg-rose-600/20 text-rose-400' : 'bg-[#0d0e18] border border-white/10 text-[#7879a0] hover:text-[#e8e9f5]'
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

        <div className="w-px h-5 bg-white/10 lg:hidden" />

        <button
          onClick={() => setCollapsed(true)}
          title="Hide video panel"
          className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center bg-[#0d0e18] border border-white/10 text-[#7879a0] hover:text-[#e8e9f5] transition"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  )
}
