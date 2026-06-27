'use client'

import { useEffect, useRef } from 'react'
import dynamic from 'next/dynamic'
import * as Y from 'yjs'
import { WebrtcProvider } from 'y-webrtc'
import { MonacoBinding } from 'y-monaco'

const MonacoEditor = dynamic(() => import('@monaco-editor/react'), { ssr: false })

const CURSOR_COLORS = [
  '#f59e0b', '#10b981', '#3b82f6', '#ec4899',
  '#8b5cf6', '#ef4444', '#06b6d4', '#84cc16',
]

function pickColor() {
  return CURSOR_COLORS[Math.floor(Math.random() * CURSOR_COLORS.length)]
}

function injectCursorStyles(awareness) {
  const existing = document.getElementById('yjs-cursor-styles')
  if (existing) existing.remove()

  const rules = []
  awareness.getStates().forEach((state, clientId) => {
    if (clientId === awareness.clientID) return
    const user = state.user
    if (!user) return

    rules.push(`
      .yRemoteSelection-${clientId} {
        background-color: ${user.color}40;
      }
      .yRemoteSelectionHead-${clientId} {
        position: absolute;
        border-left: 2px solid ${user.color};
        height: 100%;
        box-sizing: border-box;
      }
      .yRemoteSelectionHead-${clientId}::after {
        content: "${user.name}";
        background: ${user.color};
        color: #fff;
        padding: 1px 6px;
        border-radius: 3px;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
        position: absolute;
        top: -18px;
        left: 0;
        pointer-events: none;
        z-index: 100;
      }
    `)
  })

  const style = document.createElement('style')
  style.id = 'yjs-cursor-styles'
  style.textContent = rules.join('\n')
  document.head.appendChild(style)
}

export default function CollaborativeEditor({ roomId, username, language, onCodeChange }) {
  const editorRef = useRef(null)
  const monacoRef = useRef(null)
  const providerRef = useRef(null)
  const docRef = useRef(null)
  const bindingRef = useRef(null)

  // When language prop changes, update Monaco model language
  useEffect(() => {
    if (editorRef.current && monacoRef.current) {
      monacoRef.current.editor.setModelLanguage(
        editorRef.current.getModel(),
        language
      )
    }
  }, [language])

  // Cleanup Yjs on unmount
  useEffect(() => {
    return () => {
      bindingRef.current?.destroy()
      providerRef.current?.destroy()
      docRef.current?.destroy()
      document.getElementById('yjs-cursor-styles')?.remove()
    }
  }, [])

  function handleEditorDidMount(editor, monaco) {
    editorRef.current = editor
    monacoRef.current = monaco

    // 1. Create the shared Yjs document
    const doc = new Y.Doc()
    docRef.current = doc

    // 2. Connect peers via WebRTC using the roomId as the shared channel name
    const provider = new WebrtcProvider(roomId, doc, {
      signaling: ['wss://signaling.yjs.dev'],
      peerOpts: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          {
            urls: 'turn:relay.metered.ca:80',
            username: 'openrelayproject',
            credential: 'openrelayproject',
          },
          {
            urls: 'turn:relay.metered.ca:443',
            username: 'openrelayproject',
            credential: 'openrelayproject',
          },
        ],
      },
    })
    providerRef.current = provider

    // 3. Announce this user's name + cursor color to all peers
    provider.awareness.setLocalStateField('user', {
      name: username,
      color: pickColor(),
    })

    // 4. Bind the shared Yjs text to Monaco's model
    const yText = doc.getText('monaco')
    const binding = new MonacoBinding(
      yText,
      editor.getModel(),
      new Set([editor]),
      provider.awareness
    )
    bindingRef.current = binding

    // 5. Inject cursor label CSS for every remote peer
    injectCursorStyles(provider.awareness)
    provider.awareness.on('change', () => injectCursorStyles(provider.awareness))

    // 6. Lift code value up to the room page (for AI Agent)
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
