
const { z } = require('zod')
const prisma = require('../config/prisma')

// Validate workspace input
const workspaceSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).optional()
})

// Validate add member input
const addMemberSchema = z.object({
  email: z.string().trim().email().max(255)
})

// Create workspace
const createWorkspace = async (req, res) => {
  try {
    const validation = workspaceSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid workspace details',
        errors: validation.error.issues
      })
    }

    const { name, description } = validation.data

    const workspace = await prisma.$transaction(async (tx) => {
      const newWorkspace = await tx.workspace.create({
        data: {
          name,
          description,
          ownerId: req.userId
        }
      })

      await tx.workspaceMember.create({
        data: {
          userId: req.userId,
          workspaceId: newWorkspace.id,
          role: 'OWNER'
        }
      })

      return newWorkspace
    })

    return res.status(201).json({
      success: true,
      message: 'Workspace created successfully!',
      workspace
    })

  } catch (error) {
    console.error('Create workspace error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to create workspace'
    })
  }
}

// Get all workspaces of logged-in user
const getMyWorkspaces = async (req, res) => {
  try {
    const memberships = await prisma.workspaceMember.findMany({
      where: {
        userId: req.userId
      },
      include: {
        workspace: {
          include: {
            owner: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            _count: {
              select: {
                members: true,
                projects: true
              }
            }
          }
        }
      },
      orderBy: {
        joinedAt: 'desc'
      }
    })

    const workspaces = memberships.map((membership) => ({
      ...membership.workspace,
      role: membership.role
    }))

    return res.status(200).json({
      success: true,
      count: workspaces.length,
      workspaces
    })

  } catch (error) {
    console.error('Get workspaces error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch workspaces'
    })
  }
}

// Get all members of a workspace
const getWorkspaceMembers = async (req, res) => {
  try {
    const { workspaceId } = req.params

    const membership = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: req.userId,
          workspaceId
        }
      }
    })

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this workspace'
      })
    }

    const members = await prisma.workspaceMember.findMany({
      where: {
        workspaceId
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        joinedAt: 'asc'
      }
    })

    return res.status(200).json({
      success: true,
      count: members.length,
      members: members.map((member) => ({
        id: member.user.id,
        name: member.user.name,
        email: member.user.email,
        role: member.role,
        joinedAt: member.joinedAt
      }))
    })

  } catch (error) {
    console.error('Get workspace members error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch workspace members'
    })
  }
}

// Add an existing user to a workspace
const addWorkspaceMember = async (req, res) => {
  try {
    const { workspaceId } = req.params

    // Validate email
    const validation = addMemberSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address',
        errors: validation.error.issues
      })
    }

    const email = validation.data.email.toLowerCase()

    // Check workspace and verify owner
    const workspace = await prisma.workspace.findUnique({
      where: {
        id: workspaceId
      },
      select: {
        id: true,
        ownerId: true
      }
    })

    if (!workspace) {
      return res.status(404).json({
        success: false,
        message: 'Workspace not found'
      })
    }

    if (workspace.ownerId !== req.userId) {
      return res.status(403).json({
        success: false,
        message: 'Only the workspace owner can add members'
      })
    }

    // Find registered user
    const user = await prisma.user.findUnique({
      where: {
        email
      },
      select: {
        id: true,
        name: true,
        email: true
      }
    })

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No registered user found with this email'
      })
    }

    // Prevent duplicate membership
    const existingMember = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: user.id,
          workspaceId
        }
      }
    })

    if (existingMember) {
      return res.status(409).json({
        success: false,
        message: 'This user is already a workspace member'
      })
    }

    // Add user as a member
    const newMember = await prisma.workspaceMember.create({
      data: {
        userId: user.id,
        workspaceId,
        role: 'MEMBER'
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })

    return res.status(201).json({
      success: true,
      message: 'Member added successfully!',
      member: {
        id: newMember.user.id,
        name: newMember.user.name,
        email: newMember.user.email,
        role: newMember.role,
        joinedAt: newMember.joinedAt
      }
    })

  } catch (error) {
    console.error('Add workspace member error:', error)

    // Handle duplicate membership safely
    if (error.code === 'P2002') {
      return res.status(409).json({
        success: false,
        message: 'This user is already a workspace member'
      })
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to add workspace member'
    })
  }
}

module.exports = {
  createWorkspace,
  getMyWorkspaces,
  getWorkspaceMembers,
  addWorkspaceMember
}
