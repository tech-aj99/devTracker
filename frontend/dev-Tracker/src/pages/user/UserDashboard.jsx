import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { taskApi } from '../../services/api'
import TaskCard from '../../components/TaskCard'
import { useRealtime } from '../../hooks/useRealtime'

const USER_STATUSES = ['todo', 'in-progress', 'done']
const USER_DASHBOARD_EVENTS = [
  'project:assigned',
  'project:removed',
  'project:updated',
  'project:deleted',
  'task:assigned',
  'task:unassigned',
  'task:updated',
  'task:deleted',
]

export default function UserDashboard() {
  const navigate = useNavigate()
  const [stats, setStats] = useState(null)
  const [tasks, setTasks] = useState([])
  const [statusTab, setStatusTab] = useState('all')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setError('')
    try {
      const [statsData, taskData] = await Promise.all([
        taskApi.dashboardStats(),
        taskApi.list(),
      ])
      setStats(statsData.stats)
      setTasks(taskData.tasks)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useRealtime(USER_DASHBOARD_EVENTS, load)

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

  if (loading) return <p className="muted">Loading personal dashboard…</p>
  if (error && !stats) return <p className="form-error">{error}</p>

  const completionRate = stats.totalTasks
    ? Math.round((stats.completedTasks / stats.totalTasks) * 100)
    : 0
  const filteredTasks =
    statusTab === 'all' ? tasks : tasks.filter((task) => task.status === statusTab)

  const cards = [
    { label: 'Assigned Projects', value: stats.totalProjects, to: '/user/projects' },
    { label: 'Assigned Tasks', value: stats.totalTasks, to: '/user/tasks' },
    { label: 'To Do', value: stats.todoTasks ?? 0, to: '/user/tasks' },
    { label: 'In Progress', value: stats.inProgressTasks ?? 0, to: '/user/tasks' },
    { label: 'Completed', value: stats.completedTasks, to: '/user/tasks' },
    { label: 'Overdue', value: stats.overdueTasks, to: '/user/tasks' },
  ]

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <h1>My Dashboard</h1>
          <p className="lede">
            Your assigned projects and personal task progress ({completionRate}% completed).
          </p>
        </div>
        <Link to="/user/tasks" className="btn ghost btn-sm">
          Open My Tasks →
        </Link>
      </header>
      {error && <p className="form-error">{error}</p>}
      <div className="stat-grid">
        {cards.map((card) => (
          <button
            key={card.label}
            type="button"
            className="stat-tile"
            onClick={() => navigate(card.to)}
          >
            <span className="stat-value">{card.value}</span>
            <span className="stat-label">{card.label}</span>
          </button>
        ))}
      </div>

      <section className="panel progress-panel">
        <div className="panel-head">
          <h2>Assigned to me</h2>
          <Link to="/user/tasks" className="text-link">
            Filter all tasks →
          </Link>
        </div>

        <div className="tab-pills" role="tablist" aria-label="Filter assigned tasks by status">
          {[
            { id: 'all', label: `All (${tasks.length})` },
            { id: 'todo', label: `To Do (${stats.todoTasks ?? 0})` },
            { id: 'in-progress', label: `In Progress (${stats.inProgressTasks ?? 0})` },
            { id: 'done', label: `Completed (${stats.completedTasks ?? 0})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusTab === tab.id}
              className={statusTab === tab.id ? 'tab-pill active' : 'tab-pill'}
              onClick={() => setStatusTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredTasks.length === 0 ? (
          <p className="muted">
            {tasks.length === 0
              ? 'No tasks assigned to you yet.'
              : 'No tasks match the selected status.'}
          </p>
        ) : (
          <div className="entity-list">
            {filteredTasks.map((task) => (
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
    </section>
  )
}
