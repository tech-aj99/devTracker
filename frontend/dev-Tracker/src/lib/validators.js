// Plain validators (zod is backend-only; plan forbids adding frontend deps)

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateLogin(values) {
  const errors = {}
  if (!values.email?.trim()) errors.email = 'Email is required'
  else if (!emailRegex.test(values.email.trim())) errors.email = 'Enter a valid email'
  if (!values.password) errors.password = 'Password is required'
  return { ok: Object.keys(errors).length === 0, errors }
}

export function validateRegister(values) {
  const errors = {}
  if (!values.name?.trim()) errors.name = 'Name is required'
  else if (values.name.trim().length > 50) errors.name = 'Name is too long'
  if (!values.email?.trim()) errors.email = 'Email is required'
  else if (!emailRegex.test(values.email.trim())) errors.email = 'Enter a valid email'
  if (!values.password) errors.password = 'Password is required'
  else if (values.password.length < 6) errors.password = 'Password must be at least 6 characters'
  return { ok: Object.keys(errors).length === 0, errors }
}

export function validateProject(values) {
  const errors = {}
  if (!values.name?.trim()) errors.name = 'Project name is required'
  else if (values.name.trim().length > 100) errors.name = 'Name is too long'
  if (!values.description?.trim()) errors.description = 'Description is required'
  else if (values.description.trim().length > 500) errors.description = 'Description is too long'
  return { ok: Object.keys(errors).length === 0, errors }
}

export function validateTask(values) {
  const errors = {}
  if (!values.title?.trim()) errors.title = 'Title is required'
  else if (values.title.trim().length > 200) errors.title = 'Title is too long'
  if (!values.project) errors.project = 'Project is required'
  return { ok: Object.keys(errors).length === 0, errors }
}
