
const express = require('express')
const cors = require('cors')
const http = require('http')
const { Server } = require('socket.io')
require('dotenv').config()

const prisma = require('./config/prisma')
const authenticateSocket = require('./middleware/socket.middleware')

// Import routes
const authRoutes = require('./routes/auth.routes')
const workspaceRoutes = require('./routes/workspace.routes')
const projectRoutes = require('./routes/project.routes')
const taskRoutes = require('./routes/task.routes')
const messageRoutes = require('./routes/message.routes')

const app = express()
const server = http.createServer(app)

// Socket.IO server
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true
  }
})

// Middleware
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}))

app.use(express.json())

// API routes
app.use('/api/auth', authRoutes)
app.use('/api/workspaces', workspaceRoutes)
app.use('/api/projects', projectRoutes)
app.use('/api/tasks', taskRoutes)
app.use('/api/messages', messageRoutes)

// Welcome route
app.get('/', (req, res) => {
  res.send('Welcome to DevConnect Backend!')
})

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'DevConnect backend is running successfully!'
  })
})

// Database connection test
app.get('/api/db-check', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`

    res.json({
      success: true,
      message: 'PostgreSQL connected successfully!'
    })
  } catch (error) {
    console.error('Database connection error:', error)

    res.status(500).json({
      success: false,
      message: 'Database connection failed'
    })
  }
})

// Socket.IO authentication
io.use(authenticateSocket)

// Socket.IO connection
io.on('connection', (socket) => {
  console.log('Authenticated user connected:', socket.userId)

  // Join workspace chat room
  socket.on('join-workspace', async (workspaceId, callback) => {
    try {
      if (
        typeof workspaceId !== 'string' ||
        !workspaceId.trim()
      ) {
        return callback?.({
          success: false,
          message: 'Valid workspace ID is required'
        })
      }

      const membership = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: socket.userId,
            workspaceId
          }
        }
      })

      if (!membership) {
        return callback?.({
          success: false,
          message: 'You are not a member of this workspace'
        })
      }

      const room = `workspace:${workspaceId}`

      await socket.join(room)

      console.log(`User ${socket.userId} joined ${room}`)

      return callback?.({
        success: true,
        message: 'Joined workspace successfully'
      })

    } catch (error) {
      console.error('Join workspace error:', error)

      return callback?.({
        success: false,
        message: 'Failed to join workspace'
      })
    }
  })

  // Send a real-time workspace message
  socket.on('send-message', async (data, callback) => {
    try {
      const { workspaceId, content } = data || {}

      // Validate workspace ID
      if (
        typeof workspaceId !== 'string' ||
        !workspaceId.trim()
      ) {
        return callback?.({
          success: false,
          message: 'Valid workspace ID is required'
        })
      }

      // Validate message content
      if (
        typeof content !== 'string' ||
        !content.trim()
      ) {
        return callback?.({
          success: false,
          message: 'Message content is required'
        })
      }

      if (content.trim().length > 5000) {
        return callback?.({
          success: false,
          message: 'Message cannot exceed 5000 characters'
        })
      }

      // Verify workspace membership
      const membership = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: socket.userId,
            workspaceId
          }
        }
      })

      if (!membership) {
        return callback?.({
          success: false,
          message: 'You are not a member of this workspace'
        })
      }

      const room = `workspace:${workspaceId}`

      // Ensure socket joined workspace
      if (!socket.rooms.has(room)) {
        return callback?.({
          success: false,
          message: 'Join the workspace before sending messages'
        })
      }

      // Save message in PostgreSQL
      const newMessage = await prisma.message.create({
        data: {
          content: content.trim(),
          senderId: socket.userId,
          workspaceId
        },
        include: {
          sender: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      })

      // Broadcast message to workspace members
      io.to(room).emit('new-message', newMessage)

      console.log(`New message sent in workspace: ${workspaceId}`)

      return callback?.({
        success: true,
        message: 'Message sent successfully'
      })

    } catch (error) {
      console.error('Send real-time message error:', error)

      return callback?.({
        success: false,
        message: 'Failed to send message'
      })
    }
  })

  // Acknowledge message delivery
  socket.on('message-delivery-ack', async ({ workspaceId, messageId } = {}, callback) => {
    try {
      if (
        typeof workspaceId !== 'string' ||
        !workspaceId.trim() ||
        typeof messageId !== 'string' ||
        !messageId.trim()
      ) {
        return callback?.({
          success: false,
          message: 'Invalid message information.'
        })
      }

      // Verify workspace membership
      const membership = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: socket.userId,
            workspaceId
          }
        }
      })

      if (!membership) {
        return callback?.({
          success: false,
          message: 'You are not a member of this workspace.'
        })
      }

      const room = `workspace:${workspaceId}`

      // Verify socket joined the workspace
      if (!socket.rooms.has(room)) {
        return callback?.({
          success: false,
          message: 'You have not joined this workspace.'
        })
      }

      // Verify message exists
      const message = await prisma.message.findFirst({
        where: {
          id: messageId,
          workspaceId
        },
        select: {
          id: true,
          senderId: true
        }
      })

      if (!message) {
        return callback?.({
          success: false,
          message: 'Message not found.'
        })
      }

      // Sender cannot acknowledge their own message
      if (message.senderId === socket.userId) {
        return callback?.({
          success: false,
          message: 'Sender cannot acknowledge their own message.'
        })
      }

      // Notify workspace clients
      io.to(room).emit('message-delivered', {
        workspaceId,
        messageId,
        deliveredTo: socket.userId
      })

      console.log(`Message ${messageId} delivered to user ${socket.userId}`)

      return callback?.({
        success: true,
        message: 'Delivery acknowledged successfully.'
      })

    } catch (error) {
      console.error('Message delivery acknowledgement error:', error)

      return callback?.({
        success: false,
        message: 'Failed to acknowledge message delivery.'
      })
    }
  })

  // Disconnect
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.userId)
  })
})

// Start server
const PORT = process.env.PORT || 5000

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
  console.log('Socket.IO server is ready!')
})
