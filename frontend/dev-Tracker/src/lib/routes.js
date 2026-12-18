export function getHomePath(role) {
  return role === 'admin' ? '/admin/dashboard' : '/user/dashboard'
}
