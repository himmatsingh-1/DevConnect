const jwt = require('jsonwebtoken')

const authenticateSocket = (socket, next) => {
  try {
    const token = socket.handshake.auth.token

    if (!token) {
      return next(new Error('Authentication token required'))
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    socket.userId = decoded.userId

    next()
  } catch (error) {
    next(new Error('Invalid or expired authentication token'))
  }
}

module.exports = authenticateSocket