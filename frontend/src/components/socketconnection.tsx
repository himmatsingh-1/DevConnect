
import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { socket } from '../socket'

type SocketConnectionProps = {
  workspaceIds: string[]
}

function SocketConnection({ workspaceIds }: SocketConnectionProps) {
  const navigate = useNavigate()

  // Keep the latest workspace IDs available to the connection handler
  const workspaceIdsRef = useRef(workspaceIds)

  useEffect(() => {
    workspaceIdsRef.current = workspaceIds
  }, [workspaceIds])

  // Request to join an authorized workspace room
  const joinWorkspace = (workspaceId: string) => {
    socket.emit(
      'join-workspace',
      workspaceId,
      (response: { success: boolean; message: string }) => {
        if (response.success) {
          console.log('Workspace joined:', workspaceId)
        } else {
          console.error('Workspace join failed:', response.message)
        }
      }
    )
  }

  // Connect authenticated user
  useEffect(() => {
    const token = sessionStorage.getItem('devconnect_token')

    if (!token) {
      navigate('/login', { replace: true })
      return
    }

    socket.auth = { token }

    const handleConnect = () => {
      console.log('Socket connected:', socket.id)

      // Join all available workspace rooms
      workspaceIdsRef.current.forEach(joinWorkspace)
    }

    const handleConnectError = (error: Error) => {
      console.error('Socket connection error:', error.message)
    }

    socket.on('connect', handleConnect)
    socket.on('connect_error', handleConnectError)

    socket.connect()

    return () => {
      socket.off('connect', handleConnect)
      socket.off('connect_error', handleConnectError)
      socket.disconnect()
    }
  }, [navigate])

  // Join newly loaded workspaces without reconnecting
  useEffect(() => {
    if (socket.connected) {
      workspaceIds.forEach(joinWorkspace)
    }
  }, [workspaceIds])

  return null
}

export default SocketConnection
