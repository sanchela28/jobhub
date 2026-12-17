import { timeAgo, scoreColor } from '../util.js';
import { STATUS_LABEL } from '../profile.js';

export default function JobListItem({ job, active, status, onSelect, onQuickToggle, onHide }) {
  return (
    <div className={`list-item ${active ? 'active' : ''}`} onClick={() => onSelect(job)}>
      <div className="li-head">
        <h3 className="li-title">
          {job._isNew && <span className="new-badge">NEW</span>}
          {job.title}
        </h3>
        <div className="li-head-right">
          {job._score != null && <span className={`score score-${scoreColor(job._score)}`}>{job._score}%</span>}
          {onHide && (
            <button
              className="dismiss-btn"
              onClick={(e) => {
                e.stopPropagation();
                onHide(job);
              }}
              title="Not interested — hide this job"
            >
              ✕
            </button>
          )}
        </div>
      </div>
      <p className="li-company">{job.company}</p>
      <p className="li-loc">
        {job.location}
        {job.remote && <span className="dot-remote"> · Remote</span>}
      </p>
      <div className="li-meta">
        <span className="src-tag" data-src={job.source}>
          {job.source}
        </span>
        {job.postedAt && <span className="li-time">{timeAgo(job.postedAt)}</span>}
        {status ? (
          <span className={`status-chip st-${status}`}>{STATUS_LABEL[status]}</span>
        ) : (
          <button
            className="track-quick"
            onClick={(e) => {
              e.stopPropagation();
              onQuickToggle(job);
            }}
            title="Mark interested"
          >
            + Track
          </button>
        )}
      </div>
    </div>
  );
}
