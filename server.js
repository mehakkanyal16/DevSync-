const { createServer } = require('http')
const { parse } = require('url')
const next = require('next')
const { Server } = require('socket.io')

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

  // Map: socketId → { username, roomId }
  const socketUserMap = {}

  io.on('connection', (socket) => {
    socket.on('join-room', ({ roomId, username }) => {
      socket.join(roomId)
      socketUserMap[socket.id] = { username, roomId }

      // Build the current user list for this room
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

    socket.on('leave-room', ({ roomId }) => {
      socket.leave(roomId)
      delete socketUserMap[socket.id]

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
