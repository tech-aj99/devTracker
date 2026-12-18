import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { authStore } from '../store/authStore'
import { useAuth } from '../hooks/useAuth'
import { connectSocket, disconnectSocket, subscribeConnectionStatus } from '../services/socket'

export default function AppShell({ navItems, homePath, subtitle, roleLabel, roleTone, children }) {
  const { user, token, error } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [liveConnected, setLiveConnected] = useState(false)

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!token) {
      setLiveConnected(false)
      return undefined
    }
    connectSocket(token)
    return subscribeConnectionStatus(setLiveConnected)
  }, [token])

  const handleLogout = () => {
    disconnectSocket()
    authStore.logout()
    toast.info('Signed out')
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-head">
          <div className="brand-block">
            <NavLink to={homePath} className="brand">
              DevTrack
            </NavLink>
            <p className="brand-tag">{subtitle}</p>
          </div>
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span className="menu-icon" aria-hidden="true">
              {menuOpen ? '✕' : '☰'}
            </span>
          </button>
        </div>

        <div id="primary-navigation" className={menuOpen ? 'topbar-collapse open' : 'topbar-collapse'}>
          <nav className="nav" aria-label="Main">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="user-chip">
            <span
              className={liveConnected ? 'live-badge online' : 'live-badge offline'}
              title={liveConnected ? 'Real-time updates active' : 'Real-time updates reconnecting'}
            >
              <span className="live-dot" aria-hidden="true" />
              {liveConnected ? 'Live' : 'Offline'}
            </span>
            <span className={`pill ${roleTone}`}>{roleLabel}</span>
            <span className="user-name">{user?.name}</span>
            <button type="button" className="btn ghost btn-sm" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="page">
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {children}
      </main>
    </div>
  )
}
