const { createServer } = require('http')
const { parse } = require('url')
const next = require('next')
const { Server } = require('socket.io')
const Y = require('yjs')

const dev = process.env.NODE_ENV !== 'production'
const app = next({ dev })
const handle = app.getRequestHandler()

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url, true)
    handle(req, res, parsedUrl)
  })

  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  })

  const socketUserMap = {}
  const roomYjsState = {}

  io.on('connection', (socket) => {
    socket.on('join-room', ({ roomId, username }) => {
      socket.join(roomId)
      socketUserMap[socket.id] = { username, roomId }

      const roomSockets = io.sockets.adapter.rooms.get(roomId) || new Set()
      const users = [...roomSockets].map((id) => ({
        socketId: id,
        username: socketUserMap[id]?.username || 'Unknown',
      }))

      io.to(roomId).emit('room-users', users)
    })

    socket.on('chat-message', ({ roomId, username, message, timestamp }) => {
      io.to(roomId).emit('chat-message', { username, message, timestamp })
    })

    socket.on('code-output', ({ roomId, output, runner }) => {
      socket.to(roomId).emit('code-output', { output, runner })
    })

    // WebRTC signaling — relay offer/answer/ICE between specific peers
    socket.on('webrtc-offer', ({ to, offer }) => {
      io.to(to).emit('webrtc-offer', { from: socket.id, offer })
    })

    socket.on('webrtc-answer', ({ to, answer }) => {
      io.to(to).emit('webrtc-answer', { from: socket.id, answer })
    })

    socket.on('webrtc-ice-candidate', ({ to, candidate }) => {
      io.to(to).emit('webrtc-ice-candidate', { from: socket.id, candidate })
    })

    // New user signals they're ready for video — tell them who's already in the room
    socket.on('video-ready', ({ roomId }) => {
      socket.to(roomId).emit('video-user-joined', { socketId: socket.id })
    })

    socket.on('cursor-move', ({ roomId, username, color, line, col }) => {
      socket.to(roomId).emit('cursor-move', { username, color, line, col })
    })

    socket.on('cursor-leave', ({ roomId, username }) => {
      socket.to(roomId).emit('cursor-leave', { username })
    })

    socket.on('yjs-update', ({ roomId, update }) => {
      const updateBuf = Buffer.from(update)
      if (roomYjsState[roomId]) {
        roomYjsState[roomId] = Buffer.from(Y.mergeUpdates([roomYjsState[roomId], updateBuf]))
      } else {
        roomYjsState[roomId] = updateBuf
      }
      socket.to(roomId).emit('yjs-update', { update })
    })

    socket.on('yjs-sync-request', ({ roomId }) => {
      if (roomYjsState[roomId]) {
        socket.emit('yjs-sync', { update: Array.from(roomYjsState[roomId]) })
      }
    })

    socket.on('leave-room', ({ roomId }) => {
      const leaving = socketUserMap[socket.id]
      socket.leave(roomId)
      delete socketUserMap[socket.id]

      if (leaving) socket.to(roomId).emit('cursor-leave', { username: leaving.username })

      const roomSockets = io.sockets.adapter.rooms.get(roomId) || new Set()
      const users = [...roomSockets].map((id) => ({
        socketId: id,
        username: socketUserMap[id]?.username || 'Unknown',
      }))

      io.to(roomId).emit('room-users', users)
    })

    socket.on('disconnect', () => {
      const user = socketUserMap[socket.id]
      if (user) {
        const { roomId } = user
        delete socketUserMap[socket.id]

        const roomSockets = io.sockets.adapter.rooms.get(roomId) || new Set()
        const users = [...roomSockets].map((id) => ({
          socketId: id,
          username: socketUserMap[id]?.username || 'Unknown',
        }))

        io.to(roomId).emit('room-users', users)
      }
    })
  })

  const PORT = process.env.PORT || 3000
  httpServer.listen(PORT, () => {
    console.log(`> DevSync ready on http://localhost:${PORT}`)
  })
})
