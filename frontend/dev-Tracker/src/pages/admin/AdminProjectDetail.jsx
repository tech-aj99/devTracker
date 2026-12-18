import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import { projectApi, taskApi, userApi } from '../../services/api'
import TaskCard from '../../components/TaskCard'
import { validateProject, validateTask } from '../../lib/validators'
import { useRealtime } from '../../hooks/useRealtime'

const ADMIN_PROJECT_DETAIL_EVENTS = [
  'project:updated',
  'project:deleted',
  'project:member_added',
  'project:member_removed',
  'task:created',
  'task:updated',
  'task:deleted',
]

const emptyTaskForm = {
  title: '',
  description: '',
  teamMember: '',
  status: 'todo',
  priority: 'medium',
  dueDate: '',
}

export default function AdminProjectDetail() {
  const { id: projectId } = useParams()
  const navigate = useNavigate()
  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [users, setUsers] = useState([])
  const [editingProject, setEditingProject] = useState(false)
  const [projectForm, setProjectForm] = useState({ name: '', description: '', status: 'active' })
  const [memberId, setMemberId] = useState('')
  const [memberError, setMemberError] = useState('')
  const [taskForm, setTaskForm] = useState(emptyTaskForm)
  const [editingTaskId, setEditingTaskId] = useState(null)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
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
  }, [projectId])

  useEffect(() => {
    load()
  }, [load])

  useRealtime(ADMIN_PROJECT_DETAIL_EVENTS, load)

  const rawTeam = [
    ...(project?.owner ? [project.owner] : []),
    ...(project?.members || []).filter(Boolean),
  ]
  const seenMemberIds = new Set()
  const projectTeam = rawTeam.filter((member) => {
    const id = (member._id || member).toString()
    if (seenMemberIds.has(id)) return false
    seenMemberIds.add(id)
    return true
  })
  const existingProjectMemberIds = seenMemberIds

  const onUpdateProject = async (e) => {
    e.preventDefault()
    const result = validateProject(projectForm)
    setErrors(result.errors)
    if (!result.ok) return
    try {
      const data = await projectApi.update(projectId, projectForm)
      setProject(data.project)
      setEditingProject(false)
      toast.success('Project updated')
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    }
  }

  const onAddMember = async (e) => {
    e.preventDefault()
    if (!memberId) {
      setMemberError('Please select a user to add')
      return
    }
    setMemberError('')
    setError('')
    try {
      const data = await projectApi.addMember(projectId, memberId)
      setProject(data.project)
      setMemberId('')
      toast.success('Team member added to project')
      await load()
    } catch (err) {
      setMemberError(err.message)
      toast.error(err.message)
    }
  }

  const onRemoveMember = async (member) => {
    if (!window.confirm(`Remove ${member.name} from this project?`)) return
    try {
      await projectApi.removeMember(projectId, member._id)
      toast.success(`${member.name} removed from project`)
      await load()
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    }
  }

  const resetTaskForm = () => {
    setTaskForm(emptyTaskForm)
    setEditingTaskId(null)
    setErrors({})
  }

  const onEditTask = (task) => {
    setEditingTaskId(task._id)
    setErrors({})
    setTaskForm({
      title: task.title || '',
      description: task.description || '',
      teamMember: task.assignee?._id || '',
      status: task.status || 'todo',
      priority: task.priority || 'medium',
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onSaveTask = async (e) => {
    e.preventDefault()
    const payload = {
      ...taskForm,
      project: projectId,
      teamMember: taskForm.teamMember || null,
    }
    const result = validateTask(payload)
    setErrors(result.errors)
    if (!result.ok) return
    try {
      if (editingTaskId) {
        await taskApi.update(editingTaskId, {
          title: payload.title.trim(),
          description: payload.description.trim(),
          teamMember: payload.teamMember,
          status: payload.status,
          priority: payload.priority,
          dueDate: payload.dueDate || null,
        })
        toast.success('Task updated')
      } else {
        await taskApi.create({
          title: payload.title.trim(),
          description: payload.description.trim(),
          project: projectId,
          teamMember: payload.teamMember || undefined,
          priority: payload.priority,
          dueDate: payload.dueDate || undefined,
        })
        toast.success('Task created')
      }
      resetTaskForm()
      await load()
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    }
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

  const onDeleteTask = async (task) => {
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

  if (loading) return <p className="muted">Loading project…</p>
  if (!project) return <p className="form-error">{error || 'Project not found'}</p>

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <button
            type="button"
            className="text-link"
            onClick={() => navigate('/admin/projects')}
          >
            ← Back to projects
          </button>
          <h1>{project.name}</h1>
          <p className="lede">{project.description}</p>
          <div className="meta-row">
            <span className={`pill status-${project.status}`}>{project.status}</span>
            <span>Owner: {project.owner?.name}</span>
          </div>
        </div>
        <button
          type="button"
          className="btn ghost btn-sm"
          onClick={() => setEditingProject((value) => !value)}
        >
          {editingProject ? 'Cancel edit' : 'Edit project'}
        </button>
      </header>

      {error && <p className="form-error">{error}</p>}

      {editingProject && (
        <form className="stack-form panel animate-in" onSubmit={onUpdateProject}>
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
          <button type="submit" className="btn primary">
            Save project
          </button>
        </form>
      )}

      <div className="split-panels">
        <section className="stack-form panel">
          <h2>Team members</h2>
          <ul className="plain-list member-list">
            <li>{project.owner?.name} (owner)</li>
            {project.members?.map((member) => (
              <li key={member._id} className="member-item">
                <span>
                  {member.name}
                  {member.email ? ` (${member.email})` : ''}
                </span>
                <button
                  type="button"
                  className="text-link danger-link"
                  onClick={() => onRemoveMember(member)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <form className="stack-form" onSubmit={onAddMember}>
            <label>
              Add member
              <select
                value={memberId}
                onChange={(e) => {
                  setMemberId(e.target.value)
                  setMemberError('')
                }}
              >
                <option value="">Select user</option>
                {users
                  .filter((u) => !existingProjectMemberIds.has(u._id))
                  .map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.email}) — {u.role === 'admin' ? 'Admin' : 'Team Member'}
                    </option>
                  ))}
              </select>
              {memberError && <span className="field-error">{memberError}</span>}
            </label>
            <button type="submit" className="btn primary">
              Add member
            </button>
          </form>
        </section>

        <form className="stack-form panel" onSubmit={onSaveTask}>
          <h2>{editingTaskId ? 'Edit / reassign task' : 'Assign new task'}</h2>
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
            Team Member
            <select
              value={taskForm.teamMember}
              onChange={(e) => setTaskForm({ ...taskForm, teamMember: e.target.value })}
            >
              <option value="">Unassigned</option>
              {projectTeam.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u._id === project.owner?._id ? 'Owner' : 'Member'})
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
            Deadline
            <input
              type="date"
              value={taskForm.dueDate}
              onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
            />
          </label>
          <div className="btn-row">
            <button type="submit" className="btn primary">
              {editingTaskId ? 'Save changes' : 'Create task'}
            </button>
            {editingTaskId && (
              <button type="button" className="btn ghost" onClick={resetTaskForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="entity-list">
        <h2>Project tasks</h2>
        {tasks.length === 0 ? (
          <p className="muted">No tasks in this project.</p>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              onStatusChange={onStatusChange}
              onEdit={onEditTask}
              onDelete={onDeleteTask}
            />
          ))
        )}
      </div>
    </section>
  )
}
