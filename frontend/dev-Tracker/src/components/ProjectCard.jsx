export default function ProjectCard({ project, onOpen, onDelete, canDelete }) {
  const members = (project.members || []).filter(Boolean)

  return (
    <article className="entity-row">
      <button type="button" className="entity-main" onClick={() => onOpen(project)}>
        <h3>{project.name}</h3>
        <p>{project.description}</p>
        <div className="meta-row">
          <span className={`pill status-${project.status}`}>{project.status}</span>
          <span>
            {members.length} {members.length === 1 ? 'member' : 'members'}
            {members.length > 0 ? `: ${members.map((m) => m.name).join(', ')}` : ''}
          </span>
          <span>Owner: {project.owner?.name || '—'}</span>
        </div>
      </button>
      {canDelete && (
        <button type="button" className="btn danger" onClick={() => onDelete(project)}>
          Delete
        </button>
      )}
    </article>
  )
}
