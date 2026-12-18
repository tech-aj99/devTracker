import { useEffect, useRef } from 'react'
import { useAuth } from './useAuth'
import { connectSocket, subscribeSocketEvents } from '../services/socket'

export function useRealtime(events, handler) {
  const { token, user } = useAuth()
  const handlerRef = useRef(handler)
  handlerRef.current = handler

  const eventKey = Array.isArray(events) ? events.join('|') : events

  useEffect(() => {
    if (!token || !user?._id) return undefined

    const socket = connectSocket(token)
    if (!socket) return undefined

    const listener = (payload) => handlerRef.current?.(payload)
    const eventList = eventKey.split('|').filter(Boolean)
    return subscribeSocketEvents(eventList, listener)
  }, [token, user?._id, eventKey])
}
