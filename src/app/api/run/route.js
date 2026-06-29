// Judge0 CE language IDs — https://ce.judge0.com/languages
const JUDGE0_LANG = {
  javascript: 63,  // Node.js
  typescript: 74,
  python:     71,  // Python 3
  java:       62,
  cpp:        54,  // C++ (GCC 9.2.0)
  go:         60,
  rust:       73,
}

const JUDGE0_URL = 'https://ce.judge0.com/submissions?wait=true'

export async function POST(request) {
  const { language, code, stdin } = await request.json()

  const languageId = JUDGE0_LANG[language]
  if (!languageId) {
    return Response.json({ run: { stdout: '', stderr: `Unsupported language: ${language}` } })
  }

  const res = await fetch(JUDGE0_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      language_id: languageId,
      source_code: code,
      stdin: stdin ?? '',
    }),
  })

  const data = await res.json()

  // Normalize to the shape the UI expects: { run: { stdout, stderr } }
  return Response.json({
    run: {
      stdout: data.stdout ?? '',
      stderr: data.stderr ?? data.compile_output ?? data.message ?? '',
    },
  })
}
