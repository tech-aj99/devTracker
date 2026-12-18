import { Outlet } from 'react-router-dom'
import AppShell from './AppShell'

const USER_NAV = [
  { to: '/user/dashboard', label: 'Dashboard' },
  { to: '/user/projects', label: 'My Projects' },
  { to: '/user/tasks', label: 'My Tasks' },
]

export default function UserLayout() {
  return (
    <AppShell
      navItems={USER_NAV}
      homePath="/user/dashboard"
      subtitle="Team member workspace · assigned work"
      roleLabel="Team Member"
      roleTone="role-user"
    >
      <Outlet />
    </AppShell>
  )
}
