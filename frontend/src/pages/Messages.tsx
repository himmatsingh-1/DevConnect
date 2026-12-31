
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MessageSquare,
  Clock,
  Send,
  Wifi,
  WifiOff,
  Check
} from 'lucide-react'

import SocketConnection from '../components/SocketConnection'
import { socket } from '../socket'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

// Format message date
function formatMessageDate(dateString: string) {
  const messageDate = new Date(dateString)
  const today = new Date()
  const yesterday = new Date()

  yesterday.setDate(today.getDate() - 1)

  const isSameDay = (first: Date, second: Date) =>
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()

  if (isSameDay(messageDate, today)) return 'Today'
  if (isSameDay(messageDate, yesterday)) return 'Yesterday'

  return messageDate.toLocaleDateString([], {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}

type Workspace = {
  id: string
  name: string
}

type Message = {
  id: string
  content: string
  senderId: string
  workspaceId: string
  createdAt: string
  sender: {
    id: string
    name: string
    email: string
  }
}

function Messages() {
  // Get current logged-in user
  const storedUser = sessionStorage.getItem('devconnect_user')

  let currentUser: { id?: string } | null = null

  try {
    currentUser = storedUser ? JSON.parse(storedUser) : null
  } catch {
    currentUser = null
  }

  const currentUserId = currentUser?.id

  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [selectedWorkspace, setSelectedWorkspace] = useState('')

  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')

  const [loading, setLoading] = useState(true)
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [isConnected, setIsConnected] = useState(socket.connected)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  // Store IDs of messages acknowledged as delivered
  const [deliveredMessageIds, setDeliveredMessageIds] = useState<string[]>([])

  // Prevent duplicate delivery acknowledgements
  const acknowledgedMessageIdsRef = useRef(new Set<string>())
  const pendingAcknowledgementsRef = useRef(new Set<string>())

  const messagesEndRef = useRef<HTMLDivElement>(null)

  const workspaceIds = useMemo(
    () => workspaces.map((workspace) => workspace.id),
    [workspaces]
  )

  // Fetch workspaces
  useEffect(() => {
    const fetchWorkspaces = async () => {
      try {
        const token = sessionStorage.getItem('devconnect_token')

        const response = await fetch(`${API_URL}/workspaces`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Failed to fetch workspaces')
        }

        const workspaceList: Workspace[] = data.workspaces || []

        setWorkspaces(workspaceList)

        if (workspaceList.length > 0) {
          setSelectedWorkspace(workspaceList[0].id)
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Something went wrong'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchWorkspaces()
  }, [])

  // Fetch message history
  useEffect(() => {
    if (!selectedWorkspace) {
      setMessages([])
      return
    }

    const controller = new AbortController()

    const fetchMessages = async () => {
      try {
        setMessages([])
        setMessagesLoading(true)
        setError('')

        const token = sessionStorage.getItem('devconnect_token')

        const response = await fetch(
          `${API_URL}/messages/${selectedWorkspace}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            },
            signal: controller.signal
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Failed to fetch messages')
        }

        setMessages((current) => {
          const combined = [...data.messages, ...current]

          const unique = Array.from(
            new Map(
              combined.map((message: Message) => [message.id, message])
            ).values()
          )

          return unique.sort(
            (a, b) =>
              new Date(a.createdAt).getTime() -
              new Date(b.createdAt).getTime()
          )
        })
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return

        setError(
          err instanceof Error ? err.message : 'Unable to load messages'
        )
      } finally {
        if (!controller.signal.aborted) {
          setMessagesLoading(false)
        }
      }
    }

    fetchMessages()

    return () => controller.abort()
  }, [selectedWorkspace])

  // Listen for real-time messages and connection status
  useEffect(() => {
    const handleNewMessage = (message: Message) => {
      if (message.workspaceId !== selectedWorkspace) return

      setMessages((current) => {
        if (current.some((item) => item.id === message.id)) {
          return current
        }

        return [...current, message]
      })
    }

    // Receive delivery confirmation from backend
    const handleMessageDelivered = (data: {
      workspaceId: string
      messageId: string
      deliveredTo: string
    }) => {
      if (data.workspaceId !== selectedWorkspace) return

      setDeliveredMessageIds((current) => {
        if (current.includes(data.messageId)) {
          return current
        }

        return [...current, data.messageId]
      })
    }

    const handleConnect = () => setIsConnected(true)
    const handleDisconnect = () => setIsConnected(false)

    socket.on('new-message', handleNewMessage)
    socket.on('message-delivered', handleMessageDelivered)
    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)

    setIsConnected(socket.connected)

    return () => {
      socket.off('new-message', handleNewMessage)
      socket.off('message-delivered', handleMessageDelivered)
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
    }
  }, [selectedWorkspace])

  // Automatically acknowledge messages received from other users
  useEffect(() => {
    if (!isConnected || !selectedWorkspace || !currentUserId) return

    messages.forEach((message) => {
      // Do not acknowledge our own messages
      if (message.senderId === currentUserId) return

      // Only acknowledge messages in selected workspace
      if (message.workspaceId !== selectedWorkspace) return

      // Avoid duplicate acknowledgements
      if (
        acknowledgedMessageIdsRef.current.has(message.id) ||
        pendingAcknowledgementsRef.current.has(message.id)
      ) {
        return
      }

      pendingAcknowledgementsRef.current.add(message.id)

      socket.emit(
        'message-delivery-ack',
        {
          workspaceId: message.workspaceId,
          messageId: message.id
        },
        (response: { success: boolean; message: string }) => {
          pendingAcknowledgementsRef.current.delete(message.id)

          if (response.success) {
            acknowledgedMessageIdsRef.current.add(message.id)
          } else {
            console.error(
              'Message delivery acknowledgement failed:',
              response.message
            )
          }
        }
      )
    })
  }, [messages, isConnected, selectedWorkspace, currentUserId])

  // Automatically scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth'
    })
  }, [messages])

  // Send message through Socket.IO
  const handleSendMessage = () => {
    const content = newMessage.trim()

    if (!content || !selectedWorkspace || sending) return

    if (!socket.connected) {
      setError('Not connected to the chat server. Please wait.')
      return
    }

    setSending(true)
    setError('')

    socket.emit(
      'send-message',
      {
        workspaceId: selectedWorkspace,
        content
      },
      (response: { success: boolean; message: string }) => {
        setSending(false)

        if (response.success) {
          setNewMessage('')
        } else {
          setError(response.message || 'Message could not be sent')
        }
      }
    )
  }

  return (
    <div className="min-h-screen bg-[#0b1120] p-8 text-white">

      {/* Socket connection */}
      {!loading && workspaces.length > 0 && (
        <SocketConnection workspaceIds={workspaceIds} />
      )}

      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-3">
          <MessageSquare size={28} className="text-emerald-400" />

          <h1 className="text-2xl font-bold">
            Workspace Messages
          </h1>
        </div>

        <div className="flex items-center gap-2 text-sm">
          {isConnected ? (
            <>
              <Wifi size={17} className="text-emerald-400" />
              <span className="text-emerald-400">Connected</span>
            </>
          ) : (
            <>
              <WifiOff size={17} className="text-red-400" />
              <span className="text-red-400">Disconnected</span>
            </>
          )}
        </div>

      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111c31] p-8">

        <h2 className="text-lg font-semibold">
          Real-Time Team Chat
        </h2>

        {/* Workspace selection */}
        {loading && (
          <p className="mt-4 text-slate-400">
            Loading workspaces...
          </p>
        )}

        {!loading && workspaces.length === 0 && !error && (
          <p className="mt-4 text-slate-400">
            No workspaces found. Create a workspace first.
          </p>
        )}

        {!loading && workspaces.length > 0 && (
          <div className="mt-6">

            <label className="mb-2 block text-sm text-slate-400">
              Select Workspace
            </label>

            <select
              value={selectedWorkspace}
              onChange={(e) => setSelectedWorkspace(e.target.value)}
              className="w-full max-w-md rounded-lg border border-slate-700 bg-[#0b1120] p-3 text-white outline-none"
            >
              {workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>

          </div>
        )}

        {/* Conversation history */}
        <div className="mt-8 border-t border-slate-800 pt-6">

          <h3 className="mb-5 text-lg font-semibold">
            Conversation History
          </h3>

          <div className="mb-5 max-h-[450px] min-h-[200px] space-y-5 overflow-y-auto rounded-xl bg-[#0b1120] p-4">

            {messagesLoading && (
              <p className="text-sm text-slate-400">
                Loading messages...
              </p>
            )}

            {!messagesLoading && messages.length === 0 && selectedWorkspace && (
              <p className="py-10 text-center text-sm text-slate-400">
                No messages yet. Start the conversation!
              </p>
            )}

            {/* Messages with date separators */}
            {messages.map((message, index) => {
              const isOwnMessage = message.senderId === currentUserId

              const isDelivered = deliveredMessageIds.includes(message.id)

              const currentDate = new Date(message.createdAt).toDateString()

              const previousDate =
                index > 0
                  ? new Date(messages[index - 1].createdAt).toDateString()
                  : null

              const showDateSeparator = currentDate !== previousDate

              return (
                <div key={message.id} className="space-y-4">

                  {/* Date separator */}
                  {showDateSeparator && (
                    <div className="flex justify-center py-2">
                      <span className="rounded-full border border-slate-700 bg-[#172338] px-4 py-1.5 text-xs font-medium text-slate-400">
                        {formatMessageDate(message.createdAt)}
                      </span>
                    </div>
                  )}

                  {/* Chat bubble */}
                  <div
                    className={`flex w-full ${
                      isOwnMessage ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-[75%] rounded-2xl p-4 ${
                        isOwnMessage
                          ? 'rounded-br-sm bg-emerald-500 text-[#0b1120]'
                          : 'rounded-bl-sm border border-slate-700 bg-[#111c31] text-white'
                      }`}
                    >

                      <div className="mb-2 flex flex-wrap items-center justify-between gap-4">

                        <span
                          className={`text-sm font-semibold ${
                            isOwnMessage
                              ? 'text-[#0b1120]'
                              : 'text-emerald-400'
                          }`}
                        >
                          {isOwnMessage
                            ? 'You'
                            : message.sender?.name || 'Unknown User'}
                        </span>

                        <span
                          className={`flex items-center gap-1 text-xs ${
                            isOwnMessage
                              ? 'text-slate-800'
                              : 'text-slate-400'
                          }`}
                        >
                          <Clock size={12} />

                          {new Date(message.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>

                      </div>

                      <p className="break-words text-sm leading-6">
                        {message.content}
                      </p>

                      {/* Message delivery status */}
                      {isOwnMessage && (
                        <div className="mt-2 flex items-center justify-end gap-1 text-xs font-medium text-emerald-950">

                          {isDelivered ? (
                            <>
                              <span>Delivered</span>

                              <span className="flex items-center">
                                <Check size={14} strokeWidth={2.5} />
                                <Check
                                  size={14}
                                  strokeWidth={2.5}
                                  className="-ml-2"
                                />
                              </span>
                            </>
                          ) : (
                            <>
                              <span>Sent</span>
                              <Check size={14} strokeWidth={2.5} />
                            </>
                          )}

                        </div>
                      )}

                    </div>
                  </div>

                </div>
              )
            })}

            {/* Scroll target */}
            <div ref={messagesEndRef} />

          </div>

          {/* Message input */}
          <div className="flex flex-col gap-3 sm:flex-row">

            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSendMessage()
                }
              }}
              placeholder="Type your message..."
              maxLength={5000}
              disabled={!selectedWorkspace || sending}
              className="flex-1 rounded-xl border border-slate-700 bg-[#0b1120] px-4 py-3 text-white outline-none focus:border-emerald-400 disabled:opacity-50"
            />

            <button
              onClick={handleSendMessage}
              disabled={!newMessage.trim() || sending || !selectedWorkspace}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 font-semibold text-[#0b1120] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send size={17} />
              {sending ? 'Sending...' : 'Send'}
            </button>

          </div>

          <p className="mt-2 text-xs text-slate-500">
            Press Enter to send your message.
          </p>

          {error && (
            <p className="mt-3 text-sm text-red-400">
              {error}
            </p>
          )}

        </div>

      </div>
    </div>
  )
}

export default Messages
