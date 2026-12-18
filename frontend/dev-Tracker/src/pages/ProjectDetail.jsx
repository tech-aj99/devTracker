import { useEffect, useState } from 'react'
import { projectApi, taskApi, userApi } from '../services/api'
import TaskCard from '../components/TaskCard'
import { validateProject, validateTask } from '../lib/validators'
import { useAuth } from '../hooks/useAuth'

export default function ProjectDetail({ projectId, onBack }) {
  const { user } = useAuth()
  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [users, setUsers] = useState([])
  const [editingProject, setEditingProject] = useState(false)
  const [projectForm, setProjectForm] = useState({ name: '', description: '', status: 'active' })
  const [memberId, setMemberId] = useState('')
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    assignee: '',
    priority: 'medium',
    dueDate: '',
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [projectData, taskData, userData] = await Promise.all([
        projectApi.get(projectId),
        taskApi.list({ project: projectId }),
        userApi.list(),
      ])
      setProject(projectData.project)
      setProjectForm({
        name: projectData.project.name,
        description: projectData.project.description,
        status: projectData.project.status,
      })
      setTasks(taskData.tasks)
      setUsers(userData.users)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [projectId])

  const canManageProject =
    project?.owner?._id === user?._id || user?.role === 'admin'
  const projectTeam = [
    ...(project?.owner ? [project.owner] : []),
    ...(project?.members || []),
  ]
  const existingProjectMemberIds = new Set(projectTeam.map((member) => member._id))

  const onUpdateProject = async (e) => {
    e.preventDefault()
    const result = validateProject(projectForm)
    setErrors(result.errors)
    if (!result.ok) return
    try {
      const data = await projectApi.update(projectId, projectForm)
      setProject(data.project)
      setEditingProject(false)
    } catch (err) {
      setError(err.message)
    }
  }

  const onAddMember = async (e) => {
    e.preventDefault()
    if (!memberId) return
    try {
      const data = await projectApi.addMember(projectId, memberId)
      setProject(data.project)
      setMemberId('')
    } catch (err) {
      setError(err.message)
    }
  }

  const onCreateTask = async (e) => {
    e.preventDefault()
    const payload = {
      ...taskForm,
      project: projectId,
      assignee: taskForm.assignee || null,
    }
    const result = validateTask(payload)
    setErrors(result.errors)
    if (!result.ok) return
    try {
      await taskApi.create({
        title: payload.title.trim(),
        description: payload.description.trim(),
        project: projectId,
        assignee: payload.assignee || undefined,
        priority: payload.priority,
        dueDate: payload.dueDate || undefined,
      })
      setTaskForm({
        title: '',
        description: '',
        assignee: '',
        priority: 'medium',
        dueDate: '',
      })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const onStatusChange = async (task, status) => {
    try {
      await taskApi.update(task._id, { status })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const onDeleteTask = async (task) => {
    if (!window.confirm(`Delete task “${task.title}”?`)) return
    try {
      await taskApi.remove(task._id)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading) return <p className="muted">Loading project…</p>
  if (!project) return <p className="form-error">{error || 'Project not found'}</p>

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <button type="button" className="text-link" onClick={onBack}>
            ← Back to projects
          </button>
          <h1>{project.name}</h1>
          <p className="lede">{project.description}</p>
          <div className="meta-row">
            <span className={`pill status-${project.status}`}>{project.status}</span>
            <span>Owner: {project.owner?.name}</span>
          </div>
          {canManageProject && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => setEditingProject((value) => !value)}
            >
              {editingProject ? 'Cancel edit' : 'Edit project'}
            </button>
          )}
        </div>
      </header>

      {error && <p className="form-error">{error}</p>}

      {editingProject && canManageProject && (
        <form className="stack-form panel" onSubmit={onUpdateProject}>
          <h2>Edit project</h2>
          <label>
            Name
            <input
              value={projectForm.name}
              onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })}
            />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </label>
          <label>
            Description
            <textarea
              rows={3}
              value={projectForm.description}
              onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
            />
            {errors.description && <span className="field-error">{errors.description}</span>}
          </label>
          <label>
            Status
            <select
              value={projectForm.status}
              onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value })}
            >
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="completed">Completed</option>
            </select>
          </label>
          <button type="submit" className="btn primary">Save project</button>
        </form>
      )}

      <div className="split-panels">
        <section className="stack-form panel">
          <h2>Members</h2>
          <ul className="plain-list">
            <li>{project.owner?.name} (owner)</li>
            {project.members?.map((m) => (
              <li key={m._id}>{m.name}</li>
            ))}
          </ul>
          {canManageProject && (
            <form className="stack-form" onSubmit={onAddMember}>
              <label>
                Add member
                <select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
                  <option value="">Select user</option>
                  {users.filter((u) => !existingProjectMemberIds.has(u._id)).map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="btn primary">
                Add member
              </button>
            </form>
          )}
        </section>

        <form className="stack-form panel" onSubmit={onCreateTask}>
          <h2>New task</h2>
          <label>
            Title
            <input
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
            />
            {errors.title && <span className="field-error">{errors.title}</span>}
          </label>
          <label>
            Description
            <textarea
              rows={2}
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
            />
          </label>
          <label>
            Assignee
            <select
              value={taskForm.assignee}
              onChange={(e) => setTaskForm({ ...taskForm, assignee: e.target.value })}
            >
              <option value="">Unassigned</option>
              {projectTeam.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select
              value={taskForm.priority}
              onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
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
              value={taskForm.dueDate}
              onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
            />
          </label>
          <button type="submit" className="btn primary">
            Create task
          </button>
        </form>
      </div>

      <div className="entity-list">
        <h2>Tasks</h2>
        {tasks.length === 0 ? (
          <p className="muted">No tasks in this project.</p>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              onStatusChange={onStatusChange}
              onDelete={onDeleteTask}
            />
          ))
        )}
      </div>
    </section>
  )
}
