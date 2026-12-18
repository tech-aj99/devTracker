const API_BASE = import.meta.env.VITE_API_URL || ''

const getToken = () => localStorage.getItem('devtrack_token')

export async function api(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }

  const token = getToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  let data = null
  const text = await response.text()
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = { message: text }
    }
  }

  if (response.status === 401) {
    localStorage.removeItem('devtrack_token')
    localStorage.removeItem('devtrack_user')
    if (!window.location.hash.includes('login')) {
      window.dispatchEvent(new CustomEvent('devtrack:unauthorized'))
    }
  }

  if (!response.ok) {
    const error = new Error(data?.message || 'Request failed')
    error.status = response.status
    error.errors = data?.errors
    error.data = data
    throw error
  }

  return data
}

export const authApi = {
  register: (body) => api('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => api('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => api('/api/auth/me'),
}

export const projectApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    ).toString()
    return api(`/api/projects${qs ? `?${qs}` : ''}`)
  },
  get: (id) => api(`/api/projects/${id}`),
  create: (body) => api('/api/projects', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) =>
    api(`/api/projects/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (id) => api(`/api/projects/${id}`, { method: 'DELETE' }),
  addMember: (id, userId) =>
    api(`/api/projects/${id}/members`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  removeMember: (id, userId) =>
    api(`/api/projects/${id}/members`, {
      method: 'DELETE',
      body: JSON.stringify({ userId }),
    }),
}

export const taskApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    ).toString()
    return api(`/api/tasks${qs ? `?${qs}` : ''}`)
  },
  get: (id) => api(`/api/tasks/${id}`),
  create: (body) => api('/api/tasks', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) => api(`/api/tasks/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateStatus: (id, status) =>
    api(`/api/tasks/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  remove: (id) => api(`/api/tasks/${id}`, { method: 'DELETE' }),
  dashboardStats: () => api('/api/tasks/stats/dashboard'),
}

export const userApi = {
  list: () => api('/api/users'),
}
