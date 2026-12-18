import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { getHomePath } from '../lib/routes'

export default function NotFound() {
  const { token, user } = useAuth()
  const target = token && user ? getHomePath(user.role) : '/login'

  return (
    <div className="auth-screen">
      <div className="auth-panel not-found">
        <p className="eyebrow">404</p>
        <h1>Page not found</h1>
        <p className="lede">The page you requested does not exist or you do not have access to it.</p>
        <div className="btn-row">
          <Link to={target} className="btn primary">
            {token && user ? 'Back to dashboard' : 'Go to sign in'}
          </Link>
        </div>
      </div>
    </div>
  )
}
