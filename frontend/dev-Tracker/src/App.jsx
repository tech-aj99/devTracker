import { useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom'
import { ToastContainer, toast } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import AdminLayout from './components/AdminLayout'
import UserLayout from './components/UserLayout'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import Register from './pages/Register'
import NotFound from './pages/NotFound'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminProjects from './pages/admin/AdminProjects'
import AdminProjectDetail from './pages/admin/AdminProjectDetail'
import AdminTasks from './pages/admin/AdminTasks'
import UserDashboard from './pages/user/UserDashboard'
import UserProjects from './pages/user/UserProjects'
import UserProjectDetail from './pages/user/UserProjectDetail'
import UserTasks from './pages/user/UserTasks'
import { authStore } from './store/authStore'
import { useAuth } from './hooks/useAuth'
import { getHomePath } from './lib/routes'
import { connectSocket, disconnectSocket } from './services/socket'
import './App.css'

const STATUS_LABELS = {
  todo: 'To Do',
  'in-progress': 'In Progress',
  review: 'Review',
  done: 'Completed',
}

function HomeRedirect() {
  const { token, user } = useAuth()
  if (token && user) {
    return <Navigate to={getHomePath(user.role)} replace />
  }
  return <Navigate to="/login" replace />
}

function PublicOnlyRoute() {
  const { token, user } = useAuth()
  if (token && user) {
    return <Navigate to={getHomePath(user.role)} replace />
  }
  return <Outlet />
}

export default function App() {
  const { token, user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (token) authStore.refreshMe()
  }, [token])

  useEffect(() => {
    if (!token || !user?._id) {
      disconnectSocket()
      return undefined
    }

    const socket = connectSocket(token)
    if (!socket) return undefined

    const isSelf = (payload) =>
      payload?.actorId && payload.actorId.toString().toLowerCase() === user._id.toLowerCase()

    const onProjectAssigned = (payload) => {
      if (!isSelf(payload)) toast.info(`Added to project: ${payload.projectName}`)
    }
    const onProjectRemoved = (payload) => {
      if (!isSelf(payload)) toast.warn(`Removed from project: ${payload.projectName}`)
    }
    const onProjectUpdated = (payload) => {
      if (!isSelf(payload)) toast.info(`Project updated: ${payload.projectName}`)
    }
    const onProjectDeleted = (payload) => {
      if (!isSelf(payload)) toast.warn(`Project deleted: ${payload.projectName}`)
    }
    const onTaskAssigned = (payload) => {
      if (!isSelf(payload)) toast.info(`Task assigned to you: ${payload.title}`)
    }
    const onTaskUnassigned = (payload) => {
      if (!isSelf(payload)) toast.warn(`Unassigned from task: ${payload.title}`)
    }
    const onTaskUpdated = (payload) => {
      if (isSelf(payload)) return
      const statusText = payload?.status ? ` (${STATUS_LABELS[payload.status] || payload.status})` : ''
      const actorPrefix = payload?.actorName ? `${payload.actorName} updated` : 'Task updated:'
      toast.info(`${actorPrefix} "${payload?.title || 'Task'}"${statusText}`)
    }
    const onTaskDeleted = (payload) => {
      if (!isSelf(payload)) toast.warn(`Task deleted: ${payload.title}`)
    }
    const onTaskCreated = (payload) => {
      if (!isSelf(payload) && user.role === 'admin') {
        toast.info(`New task created: ${payload.title}`)
      }
    }

    socket.on('project:assigned', onProjectAssigned)
    socket.on('project:removed', onProjectRemoved)
    socket.on('project:updated', onProjectUpdated)
    socket.on('project:deleted', onProjectDeleted)
    socket.on('task:assigned', onTaskAssigned)
    socket.on('task:unassigned', onTaskUnassigned)
    socket.on('task:updated', onTaskUpdated)
    socket.on('task:deleted', onTaskDeleted)
    socket.on('task:created', onTaskCreated)

    return () => {
      socket.off('project:assigned', onProjectAssigned)
      socket.off('project:removed', onProjectRemoved)
      socket.off('project:updated', onProjectUpdated)
      socket.off('project:deleted', onProjectDeleted)
      socket.off('task:assigned', onTaskAssigned)
      socket.off('task:unassigned', onTaskUnassigned)
      socket.off('task:updated', onTaskUpdated)
      socket.off('task:deleted', onTaskDeleted)
      socket.off('task:created', onTaskCreated)
    }
  }, [token, user?._id, user?.role])

  useEffect(() => {
    const onUnauthorized = () => {
      disconnectSocket()
      authStore.logout()
      toast.error('Session expired. Please sign in again.')
      navigate('/login', { replace: true })
    }
    window.addEventListener('devtrack:unauthorized', onUnauthorized)
    return () => window.removeEventListener('devtrack:unauthorized', onUnauthorized)
  }, [navigate])

  return (
    <>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />

        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route element={<AdminLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="projects" element={<AdminProjects />} />
            <Route path="projects/:id" element={<AdminProjectDetail />} />
            <Route path="tasks" element={<AdminTasks />} />
          </Route>
        </Route>

        <Route path="/user" element={<ProtectedRoute allowedRoles={['user']} />}>
          <Route element={<UserLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<UserDashboard />} />
            <Route path="projects" element={<UserProjects />} />
            <Route path="projects/:id" element={<UserProjectDetail />} />
            <Route path="tasks" element={<UserTasks />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
      <ToastContainer position="top-right" autoClose={3500} newestOnTop closeOnClick pauseOnHover theme="light" />
    </>
  )
}
