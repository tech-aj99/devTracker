import { useEffect, useState } from 'react'
import { taskApi } from '../services/api'

export default function Dashboard({ onNavigate }) {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const data = await taskApi.dashboardStats()
        if (active) setStats(data.stats)
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  if (loading) return <p className="muted">Loading dashboard…</p>
  if (error) return <p className="form-error">{error}</p>

  const cards = [
    { label: 'Projects', value: stats.totalProjects, action: () => onNavigate('projects') },
    { label: 'Tasks', value: stats.totalTasks, action: () => onNavigate('tasks') },
    { label: 'Completed', value: stats.completedTasks, action: () => onNavigate('tasks') },
    { label: 'Overdue', value: stats.overdueTasks, action: () => onNavigate('tasks') },
  ]

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <h1>Dashboard</h1>
          <p className="lede">A quick read on your workload.</p>
        </div>
      </header>
      <div className="stat-grid">
        {cards.map((card) => (
          <button key={card.label} type="button" className="stat-tile" onClick={card.action}>
            <span className="stat-value">{card.value}</span>
            <span className="stat-label">{card.label}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
