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

// Judge0 always runs `java Main`, so the entry class must be named Main.
// Find whichever class contains `public static void main` and rename it.
function prepareJavaCode(code) {
  const match = code.match(/class\s+(\w+)[^{]*\{[\s\S]*?public\s+static\s+void\s+main/)
  if (!match || match[1] === 'Main') return code
  const className = match[1]
  return code.replace(new RegExp(`\\b${className}\\b`, 'g'), 'Main')
}

export async function POST(request) {
  const { language, code, stdin } = await request.json()

  const languageId = JUDGE0_LANG[language]
  if (!languageId) {
    return Response.json({ run: { stdout: '', stderr: `Unsupported language: ${language}` } })
  }

  const sourceCode = language === 'java' ? prepareJavaCode(code) : code

  const res = await fetch(JUDGE0_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      language_id: languageId,
      source_code: sourceCode,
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
