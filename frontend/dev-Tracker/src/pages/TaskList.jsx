import { useEffect, useState } from 'react'
import { projectApi, taskApi, userApi } from '../services/api'
import { validateTask } from '../lib/validators'
import TaskCard from '../components/TaskCard'

const emptyForm = {
  title: '',
  description: '',
  project: '',
  assignee: '',
  status: 'todo',
  priority: 'medium',
  dueDate: '',
}

export default function TaskList() {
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
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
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
  }

  useEffect(() => {
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
  }, [filters.search, filters.status, filters.assignee, filters.project, filters.priority])

  const resetForm = () => {
    setForm(emptyForm)
    setEditingId(null)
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
      assignee: form.assignee || null,
      status: form.status,
      priority: form.priority,
      dueDate: form.dueDate || null,
    }

    try {
      if (editingId) {
        const { project: _project, ...updateBody } = payload
        await taskApi.update(editingId, updateBody)
      } else {
        await taskApi.create(payload)
      }
      resetForm()
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const onEdit = (task) => {
    setEditingId(task._id)
    setForm({
      title: task.title || '',
      description: task.description || '',
      project: task.project?._id || task.project || '',
      assignee: task.assignee?._id || '',
      status: task.status || 'todo',
      priority: task.priority || 'medium',
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
    })
  }

  const onStatusChange = async (task, status) => {
    try {
      await taskApi.update(task._id, { status })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const onDelete = async (task) => {
    if (!window.confirm(`Delete task “${task.title}”?`)) return
    try {
      await taskApi.remove(task._id)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const selectedProject = projects.find((project) => project._id === form.project)
  const projectTeam = [
    ...(selectedProject?.owner ? [selectedProject.owner] : []),
    ...(selectedProject?.members || []),
  ]

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <h1>Tasks</h1>
          <p className="lede">Filter, assign, and update status.</p>
        </div>
      </header>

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
          <option value="todo">To do</option>
          <option value="in-progress">In progress</option>
          <option value="review">Review</option>
          <option value="done">Done</option>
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
          <option value="">All assignees</option>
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

      <form className="stack-form panel" onSubmit={onSubmit}>
        <h2>{editingId ? 'Edit task' : 'New task'}</h2>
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
            onChange={(e) => setForm({ ...form, project: e.target.value })}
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
          Assignee
          <select
            value={form.assignee}
            onChange={(e) => setForm({ ...form, assignee: e.target.value })}
          >
            <option value="">Unassigned</option>
            {projectTeam.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <div className="inline-fields">
          <label>
            Status
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="todo">To do</option>
              <option value="in-progress">In progress</option>
              <option value="review">Review</option>
              <option value="done">Done</option>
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
            Due date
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
          {editingId && (
            <button type="button" className="btn ghost" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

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
