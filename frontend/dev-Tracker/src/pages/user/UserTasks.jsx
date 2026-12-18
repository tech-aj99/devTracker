import { useCallback, useEffect, useState } from 'react'
import { toast } from 'react-toastify'
import { projectApi, taskApi } from '../../services/api'
import TaskCard from '../../components/TaskCard'
import { useRealtime } from '../../hooks/useRealtime'

const USER_STATUSES = ['todo', 'in-progress', 'done']
const USER_TASK_EVENTS = [
  'project:assigned',
  'project:removed',
  'project:deleted',
  'task:assigned',
  'task:unassigned',
  'task:updated',
  'task:deleted',
]

export default function UserTasks() {
  const [tasks, setTasks] = useState([])
  const [projects, setProjects] = useState([])
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    project: '',
    priority: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [taskData, projectData] = await Promise.all([
        taskApi.list(filters),
        projectApi.list(),
      ])
      setTasks(taskData.tasks)
      setProjects(projectData.projects)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
  }, [load])

  useRealtime(USER_TASK_EVENTS, load)

  const onStatusChange = async (task, status) => {
    try {
      await taskApi.updateStatus(task._id, status)
      toast.success('Task status updated')
      await load()
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    }
  }

  const hasFilters = Boolean(filters.search || filters.status || filters.priority || filters.project)

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <h1>My Tasks</h1>
          <p className="lede">Search, filter, and update the status of your assigned tasks.</p>
        </div>
      </header>

      <div className="filters-wrap">
        <form className="filters" onSubmit={(e) => e.preventDefault()}>
          <input
            type="search"
            placeholder="Search assigned tasks"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          />
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          >
            <option value="">All statuses</option>
            <option value="todo">To Do</option>
            <option value="in-progress">In Progress</option>
            <option value="done">Completed</option>
          </select>
          <select
            value={filters.priority}
            onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
          >
            <option value="">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
          <select
            value={filters.project}
            onChange={(e) => setFilters({ ...filters, project: e.target.value })}
          >
            <option value="">All assigned projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </form>
        <div className="filter-meta">
          <span className="muted">
            {loading ? 'Loading…' : `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`}
          </span>
          {hasFilters && (
            <button
              type="button"
              className="text-link"
              onClick={() =>
                setFilters({ search: '', status: '', project: '', priority: '' })
              }
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {error && <p className="form-error">{error}</p>}
      {loading ? (
        <p className="muted">Loading your tasks…</p>
      ) : tasks.length === 0 ? (
        <p className="muted">No assigned tasks match these filters.</p>
      ) : (
        <div className="entity-list">
          {tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              allowedStatuses={USER_STATUSES}
              onStatusChange={onStatusChange}
            />
          ))}
        </div>
      )}
    </section>
  )
}
