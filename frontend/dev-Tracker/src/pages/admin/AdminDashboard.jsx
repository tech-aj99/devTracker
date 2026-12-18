import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { taskApi } from '../../services/api'
import { useRealtime } from '../../hooks/useRealtime'

const ADMIN_DASHBOARD_EVENTS = [
  'project:created',
  'project:updated',
  'project:deleted',
  'project:member_added',
  'project:member_removed',
  'task:created',
  'task:updated',
  'task:deleted',
]

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const data = await taskApi.dashboardStats()
      setStats(data.stats)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useRealtime(ADMIN_DASHBOARD_EVENTS, load)

  if (loading) return <p className="muted">Loading admin analytics…</p>
  if (error) return <p className="form-error">{error}</p>

  const cards = [
    { label: 'All Projects', value: stats.totalProjects, to: '/admin/projects' },
    { label: 'All Tasks', value: stats.totalTasks, to: '/admin/tasks' },
    { label: 'Completed', value: stats.completedTasks, to: '/admin/tasks' },
    { label: 'Overdue', value: stats.overdueTasks, to: '/admin/tasks' },
  ]

  const completionRate = stats.totalTasks
    ? Math.round((stats.completedTasks / stats.totalTasks) * 100)
    : 0
  const todoCount = stats.todoTasks ?? 0
  const inProgressCount = stats.inProgressTasks ?? 0
  const doneCount = stats.completedTasks ?? 0
  const totalForBar = stats.totalTasks || 1

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <h1>Admin Dashboard</h1>
          <p className="lede">
            Organization-wide progress across {stats.totalProjects} projects and{' '}
            {stats.totalMembers ?? 0} team members ({completionRate}% completion).
          </p>
        </div>
        <div className="btn-row">
          <Link to="/admin/projects" className="btn ghost btn-sm">
            Projects
          </Link>
          <Link to="/admin/tasks" className="btn primary btn-sm">
            + Assign task
          </Link>
        </div>
      </header>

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
          <h2>Task status breakdown</h2>
          <span className="muted">{completionRate}% completed</span>
        </div>
        <div className="segmented-bar" aria-label="Task status distribution">
          <div
            className="seg-todo"
            style={{ width: `${(todoCount / totalForBar) * 100}%` }}
            title={`To Do: ${todoCount}`}
          />
          <div
            className="seg-progress"
            style={{ width: `${(inProgressCount / totalForBar) * 100}%` }}
            title={`In Progress: ${inProgressCount}`}
          />
          <div
            className="seg-done"
            style={{ width: `${(doneCount / totalForBar) * 100}%` }}
            title={`Completed: ${doneCount}`}
          />
        </div>
        <div className="legend-row">
          <span className="legend-item">
            <span className="legend-dot seg-todo" /> To Do ({todoCount})
          </span>
          <span className="legend-item">
            <span className="legend-dot seg-progress" /> In Progress ({inProgressCount})
          </span>
          <span className="legend-item">
            <span className="legend-dot seg-done" /> Completed ({doneCount})
          </span>
        </div>
      </section>

      <section className="panel progress-panel">
        <div className="panel-head">
          <h2>Project progress</h2>
          <Link to="/admin/projects" className="text-link">
            Manage projects →
          </Link>
        </div>
        {!stats.projectProgress || stats.projectProgress.length === 0 ? (
          <p className="muted">No projects created yet.</p>
        ) : (
          <div className="progress-list">
            {stats.projectProgress.map((project) => {
              const pct = project.totalTasks
                ? Math.round((project.completedTasks / project.totalTasks) * 100)
                : 0
              return (
                <Link
                  key={project._id}
                  to={`/admin/projects/${project._id}`}
                  className="progress-item"
                >
                  <div className="progress-meta">
                    <span className="progress-name">{project.name}</span>
                    <span className="muted">
                      {project.completedTasks}/{project.totalTasks} tasks ({pct}%)
                    </span>
                  </div>
                  <div className="progress-track" aria-hidden="true">
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </section>
  )
}
