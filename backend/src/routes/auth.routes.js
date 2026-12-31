
const express = require('express')
const router = express.Router()

const {
  registerUser,
  loginUser,
  getProfile
} = require('../controllers/auth.controller')

const authenticateUser = require('../middleware/auth.middleware')

// Registration route
router.post('/register', registerUser)

// Login route
router.post('/login', loginUser)

// Protected profile route
router.get('/profile', authenticateUser, getProfile)

module.exports = router
