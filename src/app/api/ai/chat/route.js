const MODEL = 'gemini-3.1-flash-lite'

export async function POST(request) {
  try {
    const { message, code, language, useCode } = await request.json()

    if (!message?.trim()) {
      return Response.json({ error: 'Message is required' }, { status: 400 })
    }

    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return Response.json({ error: 'GEMINI_API_KEY not set in .env.local' }, { status: 500 })
    }

    let prompt
    if (useCode && code?.trim()) {
      prompt = `You are DevSync AI, an expert coding assistant embedded in a real-time collaborative IDE.

The user is currently working on the following ${language} code:

\`\`\`${language}
${code}
\`\`\`

User question: ${message}

Give a clear, helpful, and concise answer. If suggesting code changes, wrap code in triple backticks with the language name.`
    } else {
      prompt = `You are DevSync AI, an expert coding assistant embedded in a real-time collaborative IDE.

User question: ${message}

Give a clear, helpful, and concise answer. If suggesting code, wrap it in triple backticks with the language name.`
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    })

    if (!res.ok) {
      const body = await res.text().catch(() => '')
      console.error(`[AI route] Gemini ${res.status}: ${body.slice(0, 300)}`)
      return Response.json({ error: 'AI request failed' }, { status: 500 })
    }

    const data = await res.json()
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text

    if (!reply) {
      return Response.json({ error: 'Empty response from AI' }, { status: 500 })
    }

    return Response.json({ reply })
  } catch (err) {
    console.error('[AI route error]', err)
    return Response.json({ error: 'AI request failed' }, { status: 500 })
  }
}
