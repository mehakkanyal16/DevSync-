'use client'

import { useEffect, useRef } from 'react'
import dynamic from 'next/dynamic'
import * as Y from 'yjs'
import { MonacoBinding } from 'y-monaco'
import { getSocket } from '@/lib/socket'

const MonacoEditor = dynamic(() => import('@monaco-editor/react'), { ssr: false })

const CURSOR_COLORS = [
  '#f59e0b', '#10b981', '#3b82f6', '#ec4899',
  '#8b5cf6', '#ef4444', '#06b6d4', '#84cc16',
]

function pickColor() {
  return CURSOR_COLORS[Math.floor(Math.random() * CURSOR_COLORS.length)]
}

export default function CollaborativeEditor({ roomId, username, language, onCodeChange }) {
  const editorRef = useRef(null)
  const monacoRef = useRef(null)
  const docRef = useRef(null)
  const bindingRef = useRef(null)

  // Language change handler
  useEffect(() => {
    if (editorRef.current && monacoRef.current) {
      monacoRef.current.editor.setModelLanguage(editorRef.current.getModel(), language)
    }
  }, [language])

  // Socket listeners live in their own effect so React Strict Mode's
  // mount→cleanup→remount cycle re-registers them correctly each time.
  // docRef lets the handlers always reach the current Y.Doc.
  useEffect(() => {
    const socket = getSocket()

    const onYjsUpdate = ({ update }) => {
      if (docRef.current) {
        Y.applyUpdate(docRef.current, new Uint8Array(update), 'socket-io')
      }
    }

    const onYjsSync = ({ update }) => {
      if (update && docRef.current) {
        Y.applyUpdate(docRef.current, new Uint8Array(update), 'socket-io')
      }
    }

    socket.on('yjs-update', onYjsUpdate)
    socket.on('yjs-sync', onYjsSync)

    // Ask for the room's accumulated state (for late joiners)
    socket.emit('yjs-sync-request', { roomId })

    return () => {
      // Remove only the specific handlers we added — not all yjs-update listeners
      socket.off('yjs-update', onYjsUpdate)
      socket.off('yjs-sync', onYjsSync)
    }
  }, [roomId])

  // Unmount cleanup for Yjs/Monaco
  useEffect(() => {
    return () => {
      bindingRef.current?.destroy()
      docRef.current?.destroy()
    }
  }, [])

  function handleEditorDidMount(editor, monaco) {
    editorRef.current = editor
    monacoRef.current = monaco

    const doc = new Y.Doc()
    docRef.current = doc

    const yText = doc.getText('monaco')
    bindingRef.current = new MonacoBinding(yText, editor.getModel(), new Set([editor]))

    const socket = getSocket()
    const color = pickColor()

    // Forward every locally-generated Yjs update to the server
    doc.on('update', (update, origin) => {
      if (origin === 'socket-io') return
      socket.emit('yjs-update', { roomId, update: Array.from(update) })
    })

    // Cursor broadcasting
    editor.onDidChangeCursorPosition(() => {
      const pos = editor.getPosition()
      socket.emit('cursor-move', { roomId, username, color, line: pos.lineNumber, col: pos.column })
    })

    // Remote cursors via decorations
    const remoteDecorations = {}

    socket.on('cursor-move', ({ username: peer, color: peerColor, line, col }) => {
      if (peer === username) return
      const key = `cursor-${peer}`
      remoteDecorations[key] = editor.deltaDecorations(remoteDecorations[key] || [], [{
        range: new monaco.Range(line, col, line, col),
        options: {
          stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          overviewRuler: { color: peerColor, position: monaco.editor.OverviewRulerLane.Right },
        },
      }])
    })

    socket.on('cursor-leave', ({ username: peer }) => {
      const key = `cursor-${peer}`
      if (remoteDecorations[key]) {
        editor.deltaDecorations(remoteDecorations[key], [])
        delete remoteDecorations[key]
      }
    })

    editor.onDidChangeModelContent(() => {
      if (onCodeChange) onCodeChange(editor.getValue())
    })
  }

  return (
    <div className="h-full w-full">
      <MonacoEditor
        height="100%"
        language={language}
        theme="vs-dark"
        onMount={handleEditorDidMount}
        options={{
          fontSize: 14,
          fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
          fontLigatures: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          wordWrap: 'on',
          automaticLayout: true,
          tabSize: 2,
          lineHeight: 22,
          cursorBlinking: 'smooth',
          smoothScrolling: true,
          padding: { top: 16 },
        }}
      />
    </div>
  )
}
