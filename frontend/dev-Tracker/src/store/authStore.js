import { authApi } from '../services/api'

const listeners = new Set()

const readStoredUser = () => {
  try {
    const raw = localStorage.getItem('devtrack_user')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

let state = {
  user: readStoredUser(),
  token: localStorage.getItem('devtrack_token'),
  loading: false,
  error: null,
}

const emit = () => {
  listeners.forEach((listener) => listener(state))
}

const setState = (partial) => {
  state = { ...state, ...partial }
  emit()
}

const persist = (token, user) => {
  if (token) localStorage.setItem('devtrack_token', token)
  else localStorage.removeItem('devtrack_token')
  if (user) localStorage.setItem('devtrack_user', JSON.stringify(user))
  else localStorage.removeItem('devtrack_user')
}

export const authStore = {
  getState: () => state,
  subscribe: (listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  clearError: () => setState({ error: null }),
  logout: () => {
    persist(null, null)
    setState({ user: null, token: null, error: null, loading: false })
  },
  login: async (email, password) => {
    setState({ loading: true, error: null })
    try {
      const data = await authApi.login({ email, password })
      persist(data.token, data.user)
      setState({ user: data.user, token: data.token, loading: false })
      return data
    } catch (err) {
      setState({ loading: false, error: err.message })
      throw err
    }
  },
  register: async (name, email, password, role = 'user') => {
    setState({ loading: true, error: null })
    try {
      const data = await authApi.register({ name, email, password, role })
      persist(data.token, data.user)
      setState({ user: data.user, token: data.token, loading: false })
      return data
    } catch (err) {
      setState({ loading: false, error: err.message })
      throw err
    }
  },
  refreshMe: async () => {
    if (!state.token) return null
    try {
      const data = await authApi.me()
      persist(state.token, data.user)
      setState({ user: data.user, error: null })
      return data.user
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        authStore.logout()
      } else {
        setState({ error: `Unable to verify your session: ${err.message}` })
      }
      return null
    }
  },
}
