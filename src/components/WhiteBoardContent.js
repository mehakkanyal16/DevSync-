'use client'

import { Tldraw } from 'tldraw'
import { useSyncDemo } from '@tldraw/sync'
import 'tldraw/tldraw.css'

export default function WhiteBoardContent({ roomId }) {
  // useSyncDemo connects to tldraw's hosted demo sync server.
  // Prefix the roomId so our rooms are namespaced away from other apps.
  const store = useSyncDemo({ roomId: `devsync-${roomId}` })

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <Tldraw store={store} />
    </div>
  )
}
