import { io } from 'socket.io-client'

const SOCKET_URL = import.meta.env.VITE_API_URL || undefined

let socket = null
let activeToken = null

export function connectSocket(token) {
  if (!token) {
    disconnectSocket()
    return null
  }

  if (!socket) {
    socket = io(SOCKET_URL, {
      auth: { token },
      autoConnect: false,
      transports: ['websocket', 'polling'],
    })
  }

  if (activeToken !== token) {
    activeToken = token
    socket.auth = { token }
    if (socket.connected) {
      socket.disconnect()
    }
  }

  if (!socket.connected) {
    socket.connect()
  }

  return socket
}

export function disconnectSocket() {
  activeToken = null
  if (socket) {
    socket.disconnect()
  }
}

export function getSocket() {
  return socket
}

export function subscribeConnectionStatus(listener) {
  if (!socket) {
    listener(false)
    return () => {}
  }

  listener(socket.connected)
  const onConnect = () => listener(true)
  const onDisconnect = () => listener(false)

  socket.on('connect', onConnect)
  socket.on('disconnect', onDisconnect)
  socket.on('connect_error', onDisconnect)

  return () => {
    socket.off('connect', onConnect)
    socket.off('disconnect', onDisconnect)
    socket.off('connect_error', onDisconnect)
  }
}

export function subscribeSocketEvents(events, handler) {
  if (!socket) return () => {}

  const list = Array.isArray(events) ? events : [events]
  list.forEach((event) => socket.on(event, handler))

  return () => {
    list.forEach((event) => socket.off(event, handler))
  }
}
