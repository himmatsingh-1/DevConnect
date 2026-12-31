
const express = require('express')
const router = express.Router()

const authenticateUser = require('../middleware/auth.middleware')

const {
  getWorkspaceMessages,
  sendWorkspaceMessage
} = require('../controllers/message.controller')

// All message routes require authentication
router.use(authenticateUser)

router.get('/:workspaceId', getWorkspaceMessages)
router.post('/:workspaceId', sendWorkspaceMessage)

module.exports = router
