import { Outlet } from 'react-router-dom'
import AppShell from './AppShell'

const ADMIN_NAV = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/projects', label: 'Projects' },
  { to: '/admin/tasks', label: 'Tasks' },
]

export default function AdminLayout() {
  return (
    <AppShell
      navItems={ADMIN_NAV}
      homePath="/admin/dashboard"
      subtitle="Admin workspace · projects, teams & analytics"
      roleLabel="Admin"
      roleTone="role-admin"
    >
      <Outlet />
    </AppShell>
  )
}
