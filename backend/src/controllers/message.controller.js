
const prisma = require('../config/prisma')

// GET: Fetch messages for a workspace
const getWorkspaceMessages = async (req, res) => {
  try {
    const { workspaceId } = req.params
    const userId = req.userId

    // Check whether user belongs to this workspace
    const membership = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId,
          workspaceId
        }
      }
    })

    if (!membership) {
      return res.status(403).json({
        message: 'You are not a member of this workspace'
      })
    }

    // Fetch messages
    const messages = await prisma.message.findMany({
      where: {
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
      },
      orderBy: {
        createdAt: 'asc'
      }
    })

    return res.status(200).json({
      message: 'Messages fetched successfully',
      messages
    })

  } catch (error) {
    console.error('Get messages error:', error)

    return res.status(500).json({
      message: 'Failed to fetch messages'
    })
  }
}


// POST: Send a message to a workspace
const sendWorkspaceMessage = async (req, res) => {
  try {
    const { workspaceId } = req.params
    const userId = req.userId
    const { content } = req.body

    // Validate message content
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({
        message: 'Message content is required'
      })
    }

    if (content.trim().length > 5000) {
      return res.status(400).json({
        message: 'Message cannot exceed 5000 characters'
      })
    }

    // Check workspace membership
    const membership = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId,
          workspaceId
        }
      }
    })

    if (!membership) {
      return res.status(403).json({
        message: 'You are not a member of this workspace'
      })
    }

    // Save message in database
    const message = await prisma.message.create({
      data: {
        content: content.trim(),
        senderId: userId,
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

    return res.status(201).json({
      message: 'Message sent successfully',
      data: message
    })

  } catch (error) {
    console.error('Send message error:', error)

    return res.status(500).json({
      message: 'Failed to send message'
    })
  }
}

module.exports = {
  getWorkspaceMessages,
  sendWorkspaceMessage
}
