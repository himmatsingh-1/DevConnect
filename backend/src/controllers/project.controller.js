
const { z } = require('zod')
const prisma = require('../config/prisma')

// Validate project creation input
const projectSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  status: z.enum(['PLANNING', 'IN_PROGRESS', 'COMPLETED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  dueDate: z.string().datetime().optional()
})

// Validate project update input
const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  status: z.enum(['PLANNING', 'IN_PROGRESS', 'COMPLETED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  dueDate: z.string().datetime().nullable().optional()
}).refine((data) => Object.keys(data).length > 0, {
  message: 'At least one field is required to update the project'
})

// Check workspace membership
const checkWorkspaceMembership = async (workspaceId, userId) => {
  return await prisma.workspaceMember.findUnique({
    where: {
      userId_workspaceId: {
        userId,
        workspaceId
      }
    }
  })
}

// Create a project
const createProject = async (req, res) => {
  try {
    const { workspaceId } = req.params

    const validation = projectSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid project details',
        errors: validation.error.issues
      })
    }

    const membership = await checkWorkspaceMembership(
      workspaceId,
      req.userId
    )

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this workspace'
      })
    }

    const { name, description, status, priority, dueDate } =
      validation.data

    const project = await prisma.project.create({
      data: {
        name,
        description,
        status,
        priority,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        workspaceId,
        createdBy: req.userId
      },
      include: {
        creator: {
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
      message: 'Project created successfully!',
      project
    })
  } catch (error) {
    console.error('Create project error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to create project'
    })
  }
}

// Get all projects inside a workspace
const getWorkspaceProjects = async (req, res) => {
  try {
    const { workspaceId } = req.params

    const membership = await checkWorkspaceMembership(
      workspaceId,
      req.userId
    )

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this workspace'
      })
    }

    const projects = await prisma.project.findMany({
      where: {
        workspaceId
      },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return res.status(200).json({
      success: true,
      count: projects.length,
      projects
    })
  } catch (error) {
    console.error('Get workspace projects error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch projects'
    })
  }
}

// Update a project
const updateProject = async (req, res) => {
  try {
    const { workspaceId, projectId } = req.params

    const validation = updateProjectSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid project details',
        errors: validation.error.issues
      })
    }

    const membership = await checkWorkspaceMembership(
      workspaceId,
      req.userId
    )

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this workspace'
      })
    }

    const existingProject = await prisma.project.findFirst({
      where: {
        id: projectId,
        workspaceId
      }
    })

    if (!existingProject) {
      return res.status(404).json({
        success: false,
        message: 'Project not found in this workspace'
      })
    }

    const { dueDate, ...otherFields } = validation.data

    const updateData = {
      ...otherFields
    }

    if (dueDate !== undefined) {
      updateData.dueDate = dueDate ? new Date(dueDate) : null
    }

    const project = await prisma.project.update({
      where: {
        id: projectId
      },
      data: updateData,
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })

    return res.status(200).json({
      success: true,
      message: 'Project updated successfully!',
      project
    })
  } catch (error) {
    console.error('Update project error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to update project'
    })
  }
}

// Delete a project
const deleteProject = async (req, res) => {
  try {
    const { workspaceId, projectId } = req.params

    const membership = await checkWorkspaceMembership(
      workspaceId,
      req.userId
    )

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this workspace'
      })
    }

    const existingProject = await prisma.project.findFirst({
      where: {
        id: projectId,
        workspaceId
      }
    })

    if (!existingProject) {
      return res.status(404).json({
        success: false,
        message: 'Project not found in this workspace'
      })
    }

    await prisma.project.delete({
      where: {
        id: projectId
      }
    })

    return res.status(200).json({
      success: true,
      message: 'Project deleted successfully!'
    })
  } catch (error) {
    console.error('Delete project error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to delete project'
    })
  }
}

module.exports = {
  createProject,
  getWorkspaceProjects,
  updateProject,
  deleteProject
}
