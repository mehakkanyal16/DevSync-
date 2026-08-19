<div align="center">

# DevSync

### Code together, in real time.

A real-time collaborative coding platform with a shared Monaco editor, live
code execution, an AI coding assistant, a collaborative whiteboard, group
chat, and peer-to-peer video/audio — all inside one shareable room.

</div>

## What the application delivers

- Instant room creation — a UUID room ID, no signup, no account
- Shared Monaco editor with conflict-free concurrent edits (CRDT-based)
- Live remote cursors, per-user colors, and join/leave presence toasts
- Multi-language code execution (JS, TS, Python, Java, C++, Go, Rust) with stdin
- Output broadcast to every participant in the room, not just the runner
- Room-scoped group text chat with unread-count badges
- Collaborative whiteboard (freehand drawing, shapes, diagrams) shared per room
- Peer-to-peer video and audio between every participant, with mute/hide controls
- Gemini-powered AI assistant that can see the current editor code on request
- Two interchangeable real-time transports: an integrated Next.js server or a
  standalone Socket.IO server for split frontend/backend deployment

## System architecture

```mermaid
flowchart TB
    Client(["Browser client<br/>React / Next.js"])

    subgraph App["Next.js application"]
        Pages["Pages (/, /room/[roomId])"]
        APIRun["/api/run"]
        APIChat["/api/ai/chat"]
    end

    subgraph RT["Real-time server (server.js or standalone-server.js)"]
        SocketIO["Socket.IO"]
        RoomState["In-memory room state<br/>users, chat relay, Yjs doc buffer"]
    end

    subgraph External["External services"]
        Judge0[("Judge0 CE<br/>code execution sandbox")]
        Gemini[("Google Gemini<br/>generateContent")]
        TldrawSync[("tldraw sync demo server<br/>whiteboard CRDT")]
        STUN[("Public STUN servers")]
    end

    Client -->|"HTTP"| Pages
    Client -->|"POST code + stdin"| APIRun --> Judge0
    Client -->|"POST message + code"| APIChat --> Gemini

    Client <-->|"WebSocket: join-room, chat, cursor,<br/>code-output, yjs-update"| SocketIO
    SocketIO <--> RoomState

    Client <-->|"Tldraw store sync"| TldrawSync
    Client <-->|"ICE candidates"| STUN
    Client <-->|"webrtc-offer/answer/ice<br/>(relayed via Socket.IO)"| SocketIO
    Client <-.->|"media stream (P2P, post-handshake)"| Client
```

> Every collaboration surface (editor, chat, cursors, video signaling) rides
> the same Socket.IO connection and is scoped to a `roomId`. The whiteboard
> and video streams are the two pieces that leave the app's own server once
> connected: the whiteboard syncs through tldraw's hosted sync server, and
> video media flows directly peer-to-peer after signaling.

## Room and editor flow

```mermaid
sequenceDiagram
    actor U as User
    participant H as Home page
    participant R as Room page
    participant S as Socket.IO server
    participant Y as Yjs doc (per room, in memory)

    U->>H: Enter name, create or paste Room ID
    H->>H: Store username in localStorage
    H->>R: Navigate to /room/:roomId
    R->>S: connect + join-room {roomId, username}
    S-->>R: room-users (current participant list)
    R->>S: yjs-sync-request {roomId}
    S-->>R: yjs-sync {update} (accumulated document state)
    R->>R: Y.applyUpdate → Monaco shows current code

    U->>R: Types in editor
    R->>R: Yjs doc emits local update
    R->>S: yjs-update {roomId, update}
    S->>S: merge into room's Yjs state buffer
    S-->>R: yjs-update broadcast to other room members
```

Cursor position, chat messages, and code-run output follow the same
join-room → emit → broadcast-to-room pattern over the same socket.

## Code execution flow

```mermaid
sequenceDiagram
    actor U as User
    participant R as Room page
    participant API as /api/run
    participant J as Judge0 CE
    participant S as Socket.IO server

    U->>R: Click Run (language, code, stdin)
    R->>API: POST {language, code, stdin}
    API->>API: Map language → Judge0 language_id<br/>(Java: rename entry class to Main)
    API->>J: POST /submissions?wait=true
    J-->>API: {stdout, stderr, compile_output}
    API-->>R: {run: {stdout, stderr}}
    R->>R: Show output in terminal panel
    R->>S: code-output {roomId, output, runner}
    S-->>R: broadcast to the rest of the room
```

## AI assistant and video call flow

```mermaid
sequenceDiagram
    actor U as User
    participant R as Room page (AI Agent tab)
    participant API as /api/ai/chat
    participant G as Gemini

    U->>R: Ask a question (optionally "use current code")
    R->>API: POST {message, code, language, useCode}
    API->>API: Build prompt (with or without code context)
    API->>G: generateContent
    G-->>API: candidate text
    API-->>R: {reply}
```

```mermaid
sequenceDiagram
    actor A as User A (already in room)
    actor B as User B (joins)
    participant S as Socket.IO server

    B->>S: join-room, then video-ready
    S-->>A: video-user-joined {socketId: B}
    A->>A: createOffer / setLocalDescription
    A->>S: webrtc-offer {to: B, offer}
    S-->>B: webrtc-offer {from: A, offer}
    B->>B: setRemoteDescription, createAnswer
    B->>S: webrtc-answer {to: A, answer}
    S-->>A: webrtc-answer {from: B, answer}
    A->>S: webrtc-ice-candidate (repeated)
    B->>S: webrtc-ice-candidate (repeated)
    S-->>B: relay ICE candidates
    S-->>A: relay ICE candidates
    A-->>B: media stream (peer-to-peer, post-handshake)
```

Video is a full mesh: every pair of participants negotiates its own
`RTCPeerConnection`, signaled through Socket.IO but carrying media directly.

## Technology stack

| Category | Choice |
|---|---|
| Framework | Next.js 14 (App Router), React 18 |
| Real-time transport | Socket.IO (custom Node HTTP server) |
| Collaborative editing | Yjs (CRDT) + `y-monaco` binding + Monaco Editor |
| Collaborative whiteboard | `tldraw` + `@tldraw/sync` (hosted demo sync server) |
| Video / audio | WebRTC (mesh), PeerJS dependency, STUN-only signaling |
| Code execution | Judge0 CE (public hosted sandbox), 7 languages |
| AI assistant | Google Gemini (`@google/generative-ai`, `generateContent`) |
| Styling | Tailwind CSS |
| Notifications | `react-hot-toast` |
| IDs | `uuid` (room IDs) |

## Repository structure

```text
DevSync/
├── server.js                    # Integrated Next.js + Socket.IO server (dev/start)
├── standalone-server.js         # Socket.IO-only server, for split deployment
├── src/
│   ├── app/
│   │   ├── page.js              # Home — create/join room
│   │   ├── layout.js
│   │   ├── globals.css
│   │   ├── room/[roomId]/page.js  # Room shell — tabs, sidebar, socket lifecycle
│   │   └── api/
│   │       ├── run/route.js       # Judge0 code execution proxy
│   │       └── ai/chat/route.js   # Gemini chat proxy
│   ├── components/
│   │   ├── CollaborativeEditor.js # Monaco + Yjs + remote cursors
│   │   ├── WhiteBoard.js / WhiteBoardContent.js  # tldraw, lazy-loaded
│   │   ├── ChatBox.js
│   │   ├── AiAgent.js
│   │   ├── VideoPanel.js          # WebRTC mesh + call controls
│   │   └── ErrorBoundary.js
│   └── lib/
│       └── socket.js              # Singleton Socket.IO client
├── next.config.js                # Externalizes monaco-editor on the server
├── tailwind.config.js
└── package.json
```

## Getting started

### Prerequisites

- Node.js 18+
- A Google AI Studio API key for Gemini

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Create `.env.local` in the project root:

```env
GEMINI_API_KEY=your-google-ai-studio-key
NEXT_PUBLIC_SOCKET_URL=http://localhost:3000
```

`NEXT_PUBLIC_SOCKET_URL` must point at wherever the Socket.IO server actually
runs — the integrated server below on the same port, or a separate
`standalone-server.js` deployment (e.g. Vercel frontend + a small Node host
for sockets, since Vercel doesn't support long-lived WebSocket servers).

### 3. Run it

```bash
npm run dev
```

This starts `server.js`, which serves the Next.js app and the Socket.IO
server from a single Node process at `http://localhost:3000`.

To run the Socket.IO server standalone instead (splitting real-time traffic
from the Next.js app):

```bash
npm run start-socket
```

## API overview

| Route | Method | Purpose |
|---|---|---|
| `/api/run` | `POST` | Runs `{language, code, stdin}` on Judge0 CE, returns `{run: {stdout, stderr}}` |
| `/api/ai/chat` | `POST` | Sends `{message, code, language, useCode}` to Gemini, returns `{reply}` |

| Socket.IO event | Direction | Purpose |
|---|---|---|
| `join-room` / `leave-room` | client → server | Enter/exit a room, updates presence |
| `room-users` | server → room | Current participant list |
| `yjs-update` / `yjs-sync-request` / `yjs-sync` | both | Editor CRDT sync, including late-joiner catch-up |
| `cursor-move` / `cursor-leave` | both | Remote cursor decorations |
| `chat-message` | both | Room-scoped chat |
| `code-output` | both | Broadcasts the last run's output to the room |
| `webrtc-offer` / `webrtc-answer` / `webrtc-ice-candidate` / `video-ready` / `video-user-joined` | both | WebRTC signaling relay for the video mesh |

## Important notes & assumptions

- **No database, no persistence** — room membership, chat history, and the
  Yjs document buffer live only in the Socket.IO server's memory; a server
  restart clears every room
- **Single-instance real-time server** — room state is a plain in-memory
  object, so horizontal scaling would need a shared adapter (e.g. Redis) for
  Socket.IO, which isn't wired up here
- **Rooms have no access control** — a room ID is a shared secret by
  convention only; anyone with the UUID can join
- **Whiteboard data leaves this app** — it syncs through tldraw's public
  hosted demo sync server, not through DevSync's own backend
- **Video is a full mesh over public STUN only** — no TURN server is
  configured, so calls can fail to connect across restrictive NATs/firewalls;
  and mesh topology means bandwidth/CPU cost grows with participant count
- **Judge0 CE is the free, public, rate-limited endpoint** — not suited to
  heavy or production traffic
- Built as a learning project exploring CRDT-based collaborative editing,
  WebRTC signaling, and AI-assisted developer tooling

## License

Personal / educational project. No license granted for commercial use.
