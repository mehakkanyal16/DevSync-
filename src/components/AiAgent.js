'use client'

import { useRef, useState } from 'react'
import axios from 'axios'

function formatResponse(text) {
  return (
    text
      // **bold** → <b>
      .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
      // inline `code` → styled <code>
      .replace(
        /`([^`\n]+)`/g,
        '<code style="background:#1e2030;padding:1px 5px;border-radius:4px;font-family:monospace;font-size:12px;color:#a5b4fc">$1</code>'
      )
      // fenced ```lang ... ``` → <pre><code>
      .replace(
        /```[\w]*\n?([\s\S]*?)```/g,
        '<pre style="background:#1e2030;border:1px solid #2d3148;border-radius:8px;padding:12px;margin:8px 0;overflow-x:auto;font-size:12px;font-family:monospace;color:#e2e8f0;white-space:pre">$1</pre>'
      )
      // newlines → <br>
      .replace(/\n/g, '<br>')
  )
}

export default function AiAgent({ code, language }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [useCode, setUseCode] = useState(false)
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  async function sendMessage() {
    const text = input.trim()
    if (!text || loading) return

    const userMsg = { role: 'user', content: text }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)

    // Scroll after user message renders
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)

    try {
      const { data } = await axios.post('/api/ai/chat', {
        message: text,
        code,
        language,
        useCode,
      })

      const aiMsg = { role: 'ai', content: data.reply }
      setMessages((prev) => [...prev, aiMsg])
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'ai', content: 'Something went wrong. Please check your Gemini API key in `.env.local`.' },
      ])
    } finally {
      setLoading(false)
      setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
        inputRef.current?.focus()
      }, 50)
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#0f1117]">

      {/* Header */}
      <div className="flex-shrink-0 px-5 py-3 border-b border-[#2d3148] flex items-center gap-2">
        <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2" />
        </svg>
        <span className="text-sm font-semibold text-slate-300">AI Agent</span>
        <span className="ml-1 text-[10px] bg-indigo-600/20 text-indigo-400 border border-indigo-600/30 px-2 py-0.5 rounded-full font-medium">
          Gemini 2.0 Flash
        </span>

        {/* Use current code toggle */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-slate-500">Use editor code</span>
          <button
            onClick={() => setUseCode((v) => !v)}
            className={`relative w-9 h-5 rounded-full transition-colors ${
              useCode ? 'bg-indigo-600' : 'bg-[#2d3148]'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                useCode ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Context indicator */}
      {useCode && (
        <div className="flex-shrink-0 mx-4 mt-3 px-3 py-2 bg-indigo-600/10 border border-indigo-600/20 rounded-lg flex items-center gap-2">
          <svg className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-xs text-indigo-300">
            AI will read your current <span className="font-semibold">{language}</span> code from the editor
          </span>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-600">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 border border-indigo-600/20 flex items-center justify-center">
              <svg className="w-6 h-6 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2" />
              </svg>
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-slate-400">DevSync AI</p>
              <p className="text-xs mt-1">Ask anything about your code, algorithms, or debugging</p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center mt-2">
              {['Explain this code', 'Find bugs', 'Optimize performance', 'Write tests'].map((s) => (
                <button
                  key={s}
                  onClick={() => setInput(s)}
                  className="text-xs px-3 py-1.5 bg-[#1e2030] border border-[#2d3148] rounded-lg text-slate-400 hover:text-slate-200 hover:border-indigo-500 transition"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            {/* Avatar */}
            <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
              msg.role === 'user' ? 'bg-indigo-600' : 'bg-[#1e2030] border border-[#2d3148]'
            }`}>
              {msg.role === 'user' ? (
                <svg className="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/>
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2" />
                </svg>
              )}
            </div>

            {/* Bubble */}
            <div className={`max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
              {msg.role === 'user' ? (
                <div className="px-3 py-2 rounded-2xl rounded-tr-sm bg-indigo-600 text-white text-sm leading-relaxed">
                  {msg.content}
                </div>
              ) : (
                <div
                  className="px-3 py-2.5 rounded-2xl rounded-tl-sm bg-[#1e2030] border border-[#2d3148] text-slate-200 text-sm leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: formatResponse(msg.content) }}
                />
              )}
            </div>
          </div>
        ))}

        {/* Loading indicator */}
        {loading && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-full bg-[#1e2030] border border-[#2d3148] flex items-center justify-center flex-shrink-0">
              <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2" />
              </svg>
            </div>
            <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-[#1e2030] border border-[#2d3148] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex-shrink-0 px-4 py-3 border-t border-[#2d3148]">
        <div className="flex gap-2 items-end">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask the AI anything… (Enter to send)"
            rows={1}
            disabled={loading}
            className="flex-1 bg-[#1e2030] border border-[#2d3148] rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none leading-relaxed disabled:opacity-50"
            style={{ maxHeight: '120px', overflowY: 'auto' }}
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || loading}
            className="flex-shrink-0 w-9 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
          >
            <svg className="w-4 h-4 text-white rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
        <p className="text-[10px] text-slate-600 mt-1.5 pl-1">Shift+Enter for new line</p>
      </div>
    </div>
  )
}
