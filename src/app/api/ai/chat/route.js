import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)

export async function POST(request) {
  try {
    const { message, code, language, useCode } = await request.json()

    if (!message?.trim()) {
      return Response.json({ error: 'Message is required' }, { status: 400 })
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' })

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

    const result = await model.generateContent(prompt)
    const reply = result.response.text()

    return Response.json({ reply })
  } catch (err) {
    console.error('[AI route error]', err)
    return Response.json(
      { error: 'AI request failed. Check your GEMINI_API_KEY.' },
      { status: 500 }
    )
  }
}
