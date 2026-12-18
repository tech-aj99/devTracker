import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { authStore } from '../store/authStore'
import { validateRegister } from '../lib/validators'
import { useAuth } from '../hooks/useAuth'
import { getHomePath } from '../lib/routes'

export default function Register() {
  const { loading, error } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'user' })
  const [errors, setErrors] = useState({})

  const onSubmit = async (e) => {
    e.preventDefault()
    const result = validateRegister(form)
    setErrors(result.errors)
    if (!result.ok) return
    try {
      const data = await authStore.register(
        form.name.trim(),
        form.email.trim(),
        form.password,
        form.role
      )
      toast.success(`Account created! Welcome, ${data.user.name}`)
      navigate(getHomePath(data.user.role), { replace: true })
    } catch (err) {
      toast.error(err.message || 'Registration failed')
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-panel">
        <p className="eyebrow">DevTrack</p>
        <h1>Create account</h1>
        <p className="lede">Choose your workspace role and get started.</p>
        <form className="stack-form" onSubmit={onSubmit} noValidate>
          <label>
            Name
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoComplete="name"
            />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </label>
          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              autoComplete="email"
            />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </label>
          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete="new-password"
            />
            {errors.password && <span className="field-error">{errors.password}</span>}
          </label>
          <label>
            Account role
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="user">Team Member (User)</option>
              <option value="admin">Admin (Project Manager)</option>
            </select>
          </label>
          {error && <p className="form-error">{error}</p>}
          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? 'Creating…' : 'Create account'}
          </button>
        </form>
        <p className="auth-switch">
          Already have an account?{' '}
          <Link to="/login" className="text-link" onClick={() => authStore.clearError()}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
