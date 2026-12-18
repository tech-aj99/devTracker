import { authStore } from '../store/authStore'
import { useAuth } from '../hooks/useAuth'

const NAV = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'projects', label: 'Projects' },
  { id: 'tasks', label: 'Tasks' },
]

export default function Layout({ view, onNavigate, children }) {
  const { user, error } = useAuth()

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-block">
          <button type="button" className="brand" onClick={() => onNavigate('dashboard')}>
            DevTrack
          </button>
          <p className="brand-tag">Projects & tasks in one place</p>
        </div>
        <nav className="nav" aria-label="Main">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={view === item.id || (view === 'project-detail' && item.id === 'projects') ? 'nav-link active' : 'nav-link'}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="user-chip">
          <span>{user?.name}</span>
          <button type="button" className="btn ghost" onClick={() => authStore.logout()}>
            Log out
          </button>
        </div>
      </header>
      <main className="page">
        {error && <p className="form-error" role="alert">{error}</p>}
        {children}
      </main>
    </div>
  )
}
