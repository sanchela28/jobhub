function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - Date.parse(dateStr);
  if (Number.isNaN(diff)) return '';
  const days = Math.floor(diff / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

const SOURCE_COLORS = {
  Adzuna: '#6366f1',
  Remotive: '#10b981',
  RemoteOK: '#f59e0b',
};

export default function JobCard({ job, saved, onToggleSave }) {
  return (
    <article className="card">
      <div className="card-top">
        <span className="source" style={{ background: SOURCE_COLORS[job.source] || '#64748b' }}>
          {job.source}
        </span>
        <button
          className={`save-btn ${saved ? 'saved' : ''}`}
          onClick={() => onToggleSave(job)}
          title={saved ? 'Remove from saved' : 'Save job'}
          aria-label={saved ? 'Remove from saved' : 'Save job'}
        >
          {saved ? '★' : '☆'}
        </button>
      </div>

      <h3 className="title">
        <a href={job.url} target="_blank" rel="noreferrer noopener">
          {job.title}
        </a>
      </h3>
      <p className="company">{job.company}</p>

      <div className="meta">
        <span>📍 {job.location}</span>
        {job.remote && <span className="pill">Remote</span>}
        {job.salary && <span>💰 {job.salary}</span>}
        {job.postedAt && <span>🕑 {timeAgo(job.postedAt)}</span>}
      </div>

      {job.tags?.length > 0 && (
        <div className="tags">
          {job.tags.slice(0, 5).map((t) => (
            <span className="tag" key={t}>
              {t}
            </span>
          ))}
        </div>
      )}

      <a className="apply" href={job.url} target="_blank" rel="noreferrer noopener">
        View &amp; apply →
      </a>
    </article>
  );
}
