import { useSyncExternalStore } from 'react'
import { authStore } from '../store/authStore'

export function useAuth() {
  return useSyncExternalStore(authStore.subscribe, authStore.getState, authStore.getState)
}
