import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { projectApi } from '../../services/api'
import ProjectCard from '../../components/ProjectCard'
import { useRealtime } from '../../hooks/useRealtime'

const USER_PROJECT_EVENTS = [
  'project:assigned',
  'project:removed',
  'project:updated',
  'project:deleted',
]

export default function UserProjects() {
  const navigate = useNavigate()
  const [projects, setProjects] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await projectApi.list({ search, status })
      setProjects(data.projects)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [search, status])

  useEffect(() => {
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
  }, [load])

  useRealtime(USER_PROJECT_EVENTS, load)

  const hasFilters = Boolean(search || status)

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <h1>Assigned Projects</h1>
          <p className="lede">Projects you have been assigned to by an admin.</p>
        </div>
      </header>

      <div className="filters-wrap">
        <form className="filters" onSubmit={(e) => e.preventDefault()}>
          <input
            type="search"
            placeholder="Search by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="completed">Completed</option>
          </select>
        </form>
        <div className="filter-meta">
          <span className="muted">
            {loading ? 'Loading…' : `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`}
          </span>
          {hasFilters && (
            <button
              type="button"
              className="text-link"
              onClick={() => {
                setSearch('')
                setStatus('')
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {error && <p className="form-error">{error}</p>}
      {loading ? (
        <p className="muted">Loading projects…</p>
      ) : projects.length === 0 ? (
        <p className="muted">No projects assigned to you yet.</p>
      ) : (
        <div className="entity-list">
          {projects.map((project) => (
            <ProjectCard
              key={project._id}
              project={project}
              onOpen={(item) => navigate(`/user/projects/${item._id}`)}
              canDelete={false}
            />
          ))}
        </div>
      )}
    </section>
  )
}
