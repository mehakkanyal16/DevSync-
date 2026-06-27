import './globals.css'

export const metadata = {
  title: 'DevSync',
  description: 'Real-time collaborative coding, whiteboard, and AI assistant',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
