import { timeAgo, scoreColor, daysSince } from '../util.js';
import { STATUS_LABEL } from '../profile.js';

export default function JobListItem({ job, active, status, trackedAt, onSelect, onQuickToggle, onHide }) {
  const days = trackedAt ? Math.floor((Date.now() - trackedAt) / 86400000) : 0;
  const needsFollowUp = trackedAt && (status === 'applied' || status === 'interview') && days >= 7;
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
      {job.salary && <p className="li-salary">💰 {job.salary}</p>}
      <div className="li-meta">
        <span className="src-tag" data-src={job.source}>
          {job.source}
        </span>
        {job.postedAt && <span className="li-time">{timeAgo(job.postedAt)}</span>}
        {status ? (
          <>
            <span className={`status-chip st-${status}`}>{STATUS_LABEL[status]}</span>
            {trackedAt && <span className="li-tracked">{daysSince(trackedAt)}</span>}
            {needsFollowUp && <span className="followup-badge">⏰ follow up</span>}
          </>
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
