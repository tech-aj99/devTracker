const ALL_STATUSES = [
  { value: 'todo', label: 'To Do' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'review', label: 'Review' },
  { value: 'done', label: 'Completed' },
]

export default function TaskStatusSelector({
  value,
  onChange,
  disabled,
  allowedValues = ['todo', 'in-progress', 'review', 'done'],
}) {
  const options = ALL_STATUSES.filter(
    (s) => allowedValues.includes(s.value) || s.value === value
  )

  return (
    <select
      className="select"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Task status"
    >
      {options.map((s) => (
        <option
          key={s.value}
          value={s.value}
          disabled={!allowedValues.includes(s.value)}
        >
          {s.label}
        </option>
      ))}
    </select>
  )
}
