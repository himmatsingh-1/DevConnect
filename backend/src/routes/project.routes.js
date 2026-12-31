
const express = require('express')
const router = express.Router()

const authenticateUser = require('../middleware/auth.middleware')

const {
  createProject,
  getWorkspaceProjects,
  updateProject,
  deleteProject
} = require('../controllers/project.controller')

// All project routes require authentication
router.use(authenticateUser)

// Create a project inside a workspace
router.post('/workspaces/:workspaceId', createProject)

// Get all projects inside a workspace
router.get('/workspaces/:workspaceId', getWorkspaceProjects)

// Update a project
router.patch('/workspaces/:workspaceId/:projectId', updateProject)

// Delete a project
router.delete('/workspaces/:workspaceId/:projectId', deleteProject)

module.exports = router
