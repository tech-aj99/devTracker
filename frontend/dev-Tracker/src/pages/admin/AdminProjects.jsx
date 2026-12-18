import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { projectApi, userApi } from '../../services/api'
import { validateProject } from '../../lib/validators'
import ProjectCard from '../../components/ProjectCard'
import { useAuth } from '../../hooks/useAuth'
import { useRealtime } from '../../hooks/useRealtime'

const ADMIN_PROJECT_EVENTS = [
  'project:created',
  'project:updated',
  'project:deleted',
  'project:member_added',
  'project:member_removed',
]

export default function AdminProjects() {
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()
  const [projects, setProjects] = useState([])
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [form, setForm] = useState({ name: '', description: '', members: [] })
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [projectData, userData] = await Promise.all([
        projectApi.list({ search, status }),
        userApi.list(),
      ])
      setProjects(projectData.projects)
      setUsers(userData.users)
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

  useRealtime(ADMIN_PROJECT_EVENTS, load)

  const toggleMember = (userId) => {
    setForm((prev) => ({
      ...prev,
      members: prev.members.includes(userId)
        ? prev.members.filter((id) => id !== userId)
        : [...prev.members, userId],
    }))
  }

  const onCreate = async (e) => {
    e.preventDefault()
    const result = validateProject(form)
    setErrors(result.errors)
    if (!result.ok) return
    try {
      await projectApi.create({
        name: form.name.trim(),
        description: form.description.trim(),
        members: form.members,
      })
      toast.success(`Project "${form.name.trim()}" created`)
      setForm({ name: '', description: '', members: [] })
      setShowCreateForm(false)
      await load()
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    }
  }

  const onDelete = async (project) => {
    if (!window.confirm(`Delete project “${project.name}” and all its tasks?`)) return
    try {
      await projectApi.remove(project._id)
      toast.success(`Project "${project.name}" deleted`)
      await load()
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    }
  }

  const selectableUsers = users.filter((u) => u._id !== currentUser?._id)
  const hasFilters = Boolean(search || status)

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <h1>Manage Projects</h1>
          <p className="lede">Create, search, configure, and remove organization projects.</p>
        </div>
        <button
          type="button"
          className={showCreateForm ? 'btn ghost' : 'btn primary'}
          onClick={() => setShowCreateForm((prev) => !prev)}
        >
          {showCreateForm ? 'Close form' : '+ New project'}
        </button>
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

      {showCreateForm && (
        <form className="stack-form panel animate-in" onSubmit={onCreate}>
          <div className="panel-head">
            <h2>New project</h2>
            <button
              type="button"
              className="btn ghost btn-sm"
              onClick={() => setShowCreateForm(false)}
            >
              Cancel
            </button>
          </div>
          <label>
            Name
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </label>
          <label>
            Description
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            {errors.description && <span className="field-error">{errors.description}</span>}
          </label>
          {selectableUsers.length > 0 && (
            <fieldset className="member-picker">
              <legend>Team members (optional)</legend>
              <div className="checkbox-grid">
                {selectableUsers.map((u) => (
                  <label key={u._id} className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={form.members.includes(u._id)}
                      onChange={() => toggleMember(u._id)}
                    />
                    <span>
                      {u.name} ({u.role === 'admin' ? 'Admin' : 'Team Member'})
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div className="btn-row">
            <button type="submit" className="btn primary">
              Create project
            </button>
          </div>
        </form>
      )}

      {error && <p className="form-error">{error}</p>}
      {loading ? (
        <p className="muted">Loading projects…</p>
      ) : projects.length === 0 ? (
        <p className="muted">No projects yet.</p>
      ) : (
        <div className="entity-list">
          {projects.map((project) => (
            <ProjectCard
              key={project._id}
              project={project}
              onOpen={(item) => navigate(`/admin/projects/${item._id}`)}
              onDelete={onDelete}
              canDelete
            />
          ))}
        </div>
      )}
    </section>
  )
}
