
const express = require('express')
const router = express.Router()

const authenticateUser = require('../middleware/auth.middleware')

const {
  createTask,
  getProjectTasks,
  updateTask,
  deleteTask
} = require('../controllers/task.controller')

// All task routes require authentication
router.use(authenticateUser)

// Create a task inside a project
router.post('/projects/:projectId', createTask)

// Get all tasks inside a project
router.get('/projects/:projectId', getProjectTasks)

// Update a task
router.patch('/projects/:projectId/:taskId', updateTask)

// Delete a task
router.delete('/projects/:projectId/:taskId', deleteTask)

module.exports = router
