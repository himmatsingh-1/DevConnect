
const { z } = require('zod')
const prisma = require('../config/prisma')

// Validate task input
const taskSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).nullable().optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'COMPLETED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  assignedTo: z.string().uuid().nullable().optional()
})

// Check whether user belongs to the workspace
const checkWorkspaceMembership = async (projectId, userId) => {
  return await prisma.project.findFirst({
    where: {
      id: projectId,
      workspace: {
        members: {
          some: {
            userId
          }
        }
      }
    }
  })
}

// Check whether assignee belongs to the workspace
const validateAssignee = async (assignedTo, workspaceId) => {
  if (assignedTo === undefined || assignedTo === null) {
    return true
  }

  const membership = await prisma.workspaceMember.findFirst({
    where: {
      userId: assignedTo,
      workspaceId
    }
  })

  return Boolean(membership)
}

// Include creator and assignee details
const taskRelations = {
  creator: {
    select: {
      id: true,
      name: true,
      email: true
    }
  },
  assignee: {
    select: {
      id: true,
      name: true,
      email: true
    }
  }
}

// Create a task
const createTask = async (req, res) => {
  try {
    const { projectId } = req.params

    const validation = taskSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid task details',
        errors: validation.error.issues
      })
    }

    const project = await checkWorkspaceMembership(
      projectId,
      req.userId
    )

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or access denied'
      })
    }

    const { assignedTo, dueDate, ...taskData } = validation.data

    const isValidAssignee = await validateAssignee(
      assignedTo,
      project.workspaceId
    )

    if (!isValidAssignee) {
      return res.status(400).json({
        success: false,
        message: 'Assigned user is not a workspace member'
      })
    }

    const task = await prisma.task.create({
      data: {
        ...taskData,
        projectId,
        createdBy: req.userId,
        assignedTo: assignedTo ?? null,
        dueDate: dueDate ? new Date(dueDate) : null
      },
      include: taskRelations
    })

    return res.status(201).json({
      success: true,
      message: 'Task created successfully!',
      task
    })

  } catch (error) {
    console.error('Create task error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to create task'
    })
  }
}

// Get all tasks inside a project
const getProjectTasks = async (req, res) => {
  try {
    const { projectId } = req.params

    const project = await checkWorkspaceMembership(
      projectId,
      req.userId
    )

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or access denied'
      })
    }

    const tasks = await prisma.task.findMany({
      where: {
        projectId
      },
      include: taskRelations,
      orderBy: {
        createdAt: 'desc'
      }
    })

    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks
    })

  } catch (error) {
    console.error('Get tasks error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch tasks'
    })
  }
}

// Update a task
const updateTask = async (req, res) => {
  try {
    const { projectId, taskId } = req.params

    const validation = taskSchema.partial().safeParse(req.body)

    if (
      !validation.success ||
      Object.keys(validation.data || {}).length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid task update details',
        errors: validation.success ? [] : validation.error.issues
      })
    }

    const project = await checkWorkspaceMembership(
      projectId,
      req.userId
    )

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or access denied'
      })
    }

    const existingTask = await prisma.task.findFirst({
      where: {
        id: taskId,
        projectId
      }
    })

    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      })
    }

    const { assignedTo, dueDate, description, ...taskData } = validation.data

    const isValidAssignee = await validateAssignee(
      assignedTo,
      project.workspaceId
    )

    if (!isValidAssignee) {
      return res.status(400).json({
        success: false,
        message: 'Assigned user is not a workspace member'
      })
    }

    const updateData = { ...taskData }

    if (description !== undefined) {
      updateData.description = description
    }

    if (assignedTo !== undefined) {
      updateData.assignedTo = assignedTo
    }

    if (dueDate !== undefined) {
      updateData.dueDate = dueDate ? new Date(dueDate) : null
    }

    const task = await prisma.task.update({
      where: {
        id: taskId
      },
      data: updateData,
      include: taskRelations
    })

    return res.status(200).json({
      success: true,
      message: 'Task updated successfully!',
      task
    })

  } catch (error) {
    console.error('Update task error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to update task'
    })
  }
}

// Delete a task
const deleteTask = async (req, res) => {
  try {
    const { projectId, taskId } = req.params

    const project = await checkWorkspaceMembership(
      projectId,
      req.userId
    )

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or access denied'
      })
    }

    const existingTask = await prisma.task.findFirst({
      where: {
        id: taskId,
        projectId
      }
    })

    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      })
    }

    await prisma.task.delete({
      where: {
        id: taskId
      }
    })

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully!'
    })

  } catch (error) {
    console.error('Delete task error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to delete task'
    })
  }
}

module.exports = {
  createTask,
  getProjectTasks,
  updateTask,
  deleteTask
}
