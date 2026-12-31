
const express = require('express')
const router = express.Router()

const authenticateUser = require('../middleware/auth.middleware')

const {
  createWorkspace,
  getMyWorkspaces,
  getWorkspaceMembers,
  addWorkspaceMember
} = require('../controllers/workspace.controller')

// All workspace routes require authentication
router.use(authenticateUser)

// Create workspace
router.post('/', createWorkspace)

// Get user's workspaces
router.get('/', getMyWorkspaces)

// Get members of a workspace
router.get('/:workspaceId/members', getWorkspaceMembers)

// Add an existing user to a workspace
router.post('/:workspaceId/members', addWorkspaceMember)

module.exports = router
