import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { authStore } from '../store/authStore'
import { validateLogin } from '../lib/validators'
import { useAuth } from '../hooks/useAuth'
import { getHomePath } from '../lib/routes'

export default function Login() {
  const { loading, error } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})

  const onSubmit = async (e) => {
    e.preventDefault()
    const result = validateLogin(form)
    setErrors(result.errors)
    if (!result.ok) return
    try {
      const data = await authStore.login(form.email.trim(), form.password)
      toast.success(`Welcome back, ${data.user.name}`)
      navigate(getHomePath(data.user.role), { replace: true })
    } catch (err) {
      toast.error(err.message || 'Sign in failed')
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-panel">
        <p className="eyebrow">DevTrack</p>
        <h1>Welcome back</h1>
        <p className="lede">Sign in to access your workspace.</p>
        <form className="stack-form" onSubmit={onSubmit} noValidate>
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
              autoComplete="current-password"
            />
            {errors.password && <span className="field-error">{errors.password}</span>}
          </label>
          {error && <p className="form-error">{error}</p>}
          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          New here?{' '}
          <Link to="/register" className="text-link" onClick={() => authStore.clearError()}>
            Create an account
          </Link>
        </p>
      </div>
    </div>
  )
}
