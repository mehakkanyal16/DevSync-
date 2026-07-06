'use client'

import dynamic from 'next/dynamic'

const WhiteBoardContent = dynamic(
  () => import('./WhiteBoardContent'),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full flex items-center justify-center text-[#6b7280] bg-[#080910]">
        <div className="flex flex-col items-center gap-3">
          <svg className="w-8 h-8 animate-spin text-indigo-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
          <p className="text-sm">Loading whiteboard…</p>
        </div>
      </div>
    ),
  }
)

export default function WhiteBoard({ roomId }) {
  return (
    <div className="relative w-full h-full">
      <WhiteBoardContent roomId={roomId} />
    </div>
  )
}
