import { useState } from 'react'
import TaskStatusSelector from './TaskStatusSelector'

export default function TaskCard({
  task,
  onStatusChange,
  onEdit,
  onDelete,
  allowedStatuses,
}) {
  const [updating, setUpdating] = useState(false)
  const overdue =
    task.dueDate && task.status !== 'done' && new Date(task.dueDate) < new Date()

  const handleStatus = async (status) => {
    if (!onStatusChange || status === task.status) return
    setUpdating(true)
    try {
      await onStatusChange(task, status)
    } finally {
      setUpdating(false)
    }
  }

  return (
    <article
      className={`entity-row task-row priority-border-${task.priority || 'medium'}${overdue ? ' is-overdue' : ''}`}
    >
      <div className="entity-main">
        <div className="task-title-row">
          <h3>{task.title}</h3>
          <span className={`pill priority-${task.priority}`}>{task.priority}</span>
          {overdue && <span className="pill overdue">Overdue</span>}
        </div>
        {task.description ? <p>{task.description}</p> : null}
        <div className="meta-row">
          <span>Project: {task.project?.name || 'Project'}</span>
          <span>Team Member: {task.assignee?.name || 'Unassigned'}</span>
          {task.dueDate ? <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span> : null}
        </div>
      </div>
      <div className="task-actions">
        <TaskStatusSelector
          value={task.status}
          disabled={updating}
          allowedValues={allowedStatuses}
          onChange={handleStatus}
        />
        {onEdit && (
          <button type="button" className="btn ghost btn-sm" onClick={() => onEdit(task)}>
            Edit
          </button>
        )}
        {onDelete && (
          <button type="button" className="btn danger btn-sm" onClick={() => onDelete(task)}>
            Delete
          </button>
        )}
      </div>
    </article>
  )
}
