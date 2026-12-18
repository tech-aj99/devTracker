import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import { projectApi, taskApi } from '../../services/api'
import TaskCard from '../../components/TaskCard'
import { useRealtime } from '../../hooks/useRealtime'

const USER_STATUSES = ['todo', 'in-progress', 'done']
const USER_PROJECT_DETAIL_EVENTS = [
  'project:assigned',
  'project:removed',
  'project:updated',
  'project:deleted',
  'task:assigned',
  'task:unassigned',
  'task:updated',
  'task:deleted',
]

export default function UserProjectDetail() {
  const { id: projectId } = useParams()
  const navigate = useNavigate()
  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [projectData, taskData] = await Promise.all([
        projectApi.get(projectId),
        taskApi.list({ project: projectId }),
      ])
      setProject(projectData.project)
      setTasks(taskData.tasks)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    load()
  }, [load])

  useRealtime(USER_PROJECT_DETAIL_EVENTS, load)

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

  if (loading) return <p className="muted">Loading project…</p>
  if (!project) return <p className="form-error">{error || 'Project not found'}</p>

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <button
            type="button"
            className="text-link"
            onClick={() => navigate('/user/projects')}
          >
            ← Back to my projects
          </button>
          <h1>{project.name}</h1>
          <p className="lede">{project.description}</p>
          <div className="meta-row">
            <span className={`pill status-${project.status}`}>{project.status}</span>
            <span>Owner: {project.owner?.name}</span>
          </div>
        </div>
      </header>

      {error && <p className="form-error">{error}</p>}

      <section className="stack-form panel">
        <h2>Project team</h2>
        <ul className="plain-list">
          <li>{project.owner?.name} (owner)</li>
          {project.members?.map((member) => (
            <li key={member._id}>{member.name}</li>
          ))}
        </ul>
      </section>

      <div className="entity-list">
        <h2>My assigned tasks in this project</h2>
        {tasks.length === 0 ? (
          <p className="muted">No tasks assigned to you in this project.</p>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              allowedStatuses={USER_STATUSES}
              onStatusChange={onStatusChange}
            />
          ))
        )}
      </div>
    </section>
  )
}
