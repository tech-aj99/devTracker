import { useEffect, useState } from 'react'
import { projectApi } from '../services/api'
import { validateProject } from '../lib/validators'
import ProjectCard from '../components/ProjectCard'
import { useAuth } from '../hooks/useAuth'

export default function ProjectList({ onOpenProject }) {
  const { user } = useAuth()
  const [projects, setProjects] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [form, setForm] = useState({ name: '', description: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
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
  }

  useEffect(() => {
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
  }, [search, status])

  const onCreate = async (e) => {
    e.preventDefault()
    const result = validateProject(form)
    setErrors(result.errors)
    if (!result.ok) return
    try {
      await projectApi.create({
        name: form.name.trim(),
        description: form.description.trim(),
      })
      setForm({ name: '', description: '' })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const onDelete = async (project) => {
    if (!window.confirm(`Delete project “${project.name}”?`)) return
    try {
      await projectApi.remove(project._id)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section className="section">
      <header className="section-head">
        <div>
          <h1>Projects</h1>
          <p className="lede">Create, search, and open your projects.</p>
        </div>
      </header>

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

      <form className="stack-form panel" onSubmit={onCreate}>
        <h2>New project</h2>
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
        <button type="submit" className="btn primary">
          Create project
        </button>
      </form>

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
              onOpen={onOpenProject}
              onDelete={onDelete}
              canDelete={project.owner?._id === user?._id || user?.role === 'admin'}
            />
          ))}
        </div>
      )}
    </section>
  )
}
