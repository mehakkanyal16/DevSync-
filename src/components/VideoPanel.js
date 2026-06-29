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

export default function VideoPanel({ socketId, roomId, clients }) {
  const [localStream, setLocalStream] = useState(null)
  const [remoteStreams, setRemoteStreams] = useState({})
  const [muted, setMuted] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [mediaError, setMediaError] = useState(null)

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

  return (
    <div className="flex-shrink-0 border-t border-[#2d3148] bg-[#13151f] px-4 py-2 flex items-center gap-3">
      <VideoTile stream={localStream} username="You" muted={muted} isLocal />

      {Object.entries(remoteStreams).map(([id, stream]) => (
        <VideoTile
          key={id}
          stream={stream}
          username={usernameMap.current[id] || 'Peer'}
          muted={false}
          isLocal={false}
        />
      ))}

      {mediaError && (
        <span className="text-xs text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2 py-1 rounded-lg">
          {mediaError}
        </span>
      )}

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
