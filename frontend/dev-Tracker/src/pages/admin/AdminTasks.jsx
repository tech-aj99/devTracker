import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import { projectApi, taskApi, userApi } from '../../services/api'
import { validateTask } from '../../lib/validators'
import TaskCard from '../../components/TaskCard'
import { useRealtime } from '../../hooks/useRealtime'

const ADMIN_TASK_EVENTS = [
  'project:created',
  'project:updated',
  'project:deleted',
  'project:member_added',
  'project:member_removed',
  'task:created',
  'task:updated',
  'task:deleted',
]

const emptyForm = {
  title: '',
  description: '',
  project: '',
  teamMember: '',
  status: 'todo',
  priority: 'medium',
  dueDate: '',
}

export default function AdminTasks() {
  const [tasks, setTasks] = useState([])
  const [projects, setProjects] = useState([])
  const [users, setUsers] = useState([])
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    assignee: '',
    project: '',
    priority: '',
  })
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [taskData, projectData, userData] = await Promise.all([
        taskApi.list(filters),
        projectApi.list(),
        userApi.list(),
      ])
      setTasks(taskData.tasks)
      setProjects(projectData.projects)
      setUsers(userData.users)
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

  useRealtime(ADMIN_TASK_EVENTS, load)

  const resetForm = () => {
    setForm(emptyForm)
    setEditingId(null)
    setShowForm(false)
    setErrors({})
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    const result = validateTask(form)
    setErrors(result.errors)
    if (!result.ok) return

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      project: form.project,
      teamMember: form.teamMember || null,
      status: form.status,
      priority: form.priority,
      dueDate: form.dueDate || null,
    }

    try {
      if (editingId) {
        const { project: _project, ...updateBody } = payload
        await taskApi.update(editingId, updateBody)
        toast.success('Task updated')
      } else {
        await taskApi.create(payload)
        toast.success('Task created')
      }
      resetForm()
      await load()
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    }
  }

  const onEdit = (task) => {
    setEditingId(task._id)
    setShowForm(true)
    setForm({
      title: task.title || '',
      description: task.description || '',
      project: task.project?._id || task.project || '',
      teamMember: task.assignee?._id || '',
      status: task.status || 'todo',
      priority: task.priority || 'medium',
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onStatusChange = async (task, status) => {
    try {
      await taskApi.update(task._id, { status })
      toast.success('Task status updated')
      await load()
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    }
  }

  const onDelete = async (task) => {
    if (!window.confirm(`Delete task “${task.title}”?`)) return
    try {
      await taskApi.remove(task._id)
      toast.success('Task deleted')
      await load()
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    }
  }

  const selectedProject = projects.find((project) => project._id === form.project)
  const rawTeam = [
    ...(selectedProject?.owner ? [selectedProject.owner] : []),
    ...(selectedProject?.members || []).filter(Boolean),
  ]
  const seenMemberIds = new Set()
  const projectTeam = rawTeam.filter((member) => {
    const id = (member._id || member).toString()
    if (seenMemberIds.has(id)) return false
    seenMemberIds.add(id)
    return true
  })

  const hasFilters = Boolean(
    filters.search || filters.status || filters.priority || filters.assignee || filters.project
  )

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <h1>All Tasks</h1>
          <p className="lede">Create, assign, prioritize, set deadlines, and monitor all tasks.</p>
        </div>
        <button
          type="button"
          className={showForm ? 'btn ghost' : 'btn primary'}
          onClick={() => {
            if (showForm) resetForm()
            else setShowForm(true)
          }}
        >
          {showForm ? 'Close form' : '+ New task'}
        </button>
      </header>

      <div className="filters-wrap">
        <form className="filters" onSubmit={(e) => e.preventDefault()}>
          <input
            type="search"
            placeholder="Search tasks"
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
            <option value="review">Review</option>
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
            value={filters.assignee}
            onChange={(e) => setFilters({ ...filters, assignee: e.target.value })}
          >
            <option value="">All team members</option>
            {users.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name}
              </option>
            ))}
          </select>
          <select
            value={filters.project}
            onChange={(e) => setFilters({ ...filters, project: e.target.value })}
          >
            <option value="">All projects</option>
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
                setFilters({ search: '', status: '', assignee: '', project: '', priority: '' })
              }
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <form className="stack-form panel animate-in" onSubmit={onSubmit}>
          <div className="panel-head">
            <h2>{editingId ? 'Edit task' : 'New task'}</h2>
            <button type="button" className="btn ghost btn-sm" onClick={resetForm}>
              Cancel
            </button>
          </div>
          <label>
            Title
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            {errors.title && <span className="field-error">{errors.title}</span>}
          </label>
          <label>
            Description
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>
          <label>
            Project
            <select
              value={form.project}
              disabled={!!editingId}
              onChange={(e) => setForm({ ...form, project: e.target.value, teamMember: '' })}
            >
              <option value="">Select project</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
            {errors.project && <span className="field-error">{errors.project}</span>}
          </label>
          <label>
            Team Member
            <select
              value={form.teamMember}
              onChange={(e) => setForm({ ...form, teamMember: e.target.value })}
            >
              <option value="">Unassigned</option>
              {projectTeam.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u._id === selectedProject?.owner?._id ? 'Owner' : 'Member'})
                </option>
              ))}
            </select>
            {selectedProject && (
              <span className="field-hint">
                Missing someone?{' '}
                <Link to={`/admin/projects/${selectedProject._id}`} className="text-link">
                  Add members to {selectedProject.name} →
                </Link>
              </span>
            )}
          </label>
          <div className="inline-fields">
            <label>
              Status
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="todo">To Do</option>
                <option value="in-progress">In Progress</option>
                <option value="review">Review</option>
                <option value="done">Completed</option>
              </select>
            </label>
            <label>
              Priority
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>
            <label>
              Deadline
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </label>
          </div>
          <div className="btn-row">
            <button type="submit" className="btn primary">
              {editingId ? 'Save changes' : 'Create task'}
            </button>
            <button type="button" className="btn ghost" onClick={resetForm}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && <p className="form-error">{error}</p>}
      {loading ? (
        <p className="muted">Loading tasks…</p>
      ) : tasks.length === 0 ? (
        <p className="muted">No tasks match these filters.</p>
      ) : (
        <div className="entity-list">
          {tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              onStatusChange={onStatusChange}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </section>
  )
}
