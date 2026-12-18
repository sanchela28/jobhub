import { useState, useEffect } from 'react';
import { timeAgo, prettyType, scoreColor, formatDesc, daysSince } from '../util.js';
import { STATUSES, STATUS_LABEL } from '../profile.js';

export default function JobDetails({ job, status, trackedAt, onSetStatus, onPrep }) {
  const [askApply, setAskApply] = useState(false);
  // Reset the "did you apply?" prompt whenever a different job is opened.
  useEffect(() => {
    setAskApply(false);
  }, [job?.id]);

  if (!job) {
    return (
      <div className="details empty">
        <p>Select a job from the list to see details.</p>
      </div>
    );
  }

  return (
    <div className="details">
      <div className="d-head">
        <div className="d-top-row">
          <span className="src-tag" data-src={job.source}>
            {job.source}
          </span>
          {job._isNew && <span className="new-badge">NEW</span>}
          {job._score != null && (
            <span className={`score score-${scoreColor(job._score)}`}>{job._score}% match</span>
          )}
        </div>
        <h2 className="d-title">{job.title}</h2>
        <p className="d-company">{job.company}</p>
        <p className="d-sub">
          {job.location}
          {job.postedAt && <> · Posted {timeAgo(job.postedAt)}</>}
        </p>

        <div className="d-pills">
          {job.remote ? <span className="pill">Remote</span> : <span className="pill gray">On-site</span>}
          {job.employmentType && <span className="pill gray">{prettyType(job.employmentType)}</span>}
          {job.salary && <span className="pill money">{job.salary}</span>}
        </div>

        <div className="d-cta">
          <a
            className="apply-btn"
            href={job.url}
            target="_blank"
            rel="noreferrer noopener"
            onClick={() => {
              if (status !== 'applied') setAskApply(true);
            }}
          >
            {status === 'applied' ? 'Apply again ↗' : 'Apply ↗'}
          </a>
          {onPrep && (
            <button className="prep-btn" onClick={onPrep}>
              🎤 Interview prep
            </button>
          )}
        </div>

        {status === 'applied' && (
          <div className="applied-banner">✓ You’ve applied to this job{trackedAt ? ` · ${daysSince(trackedAt)} ago` : ''}</div>
        )}

        {askApply && status !== 'applied' && (
          <div className="apply-prompt">
            <span className="ap-q">Opened the job page in a new tab. Did you apply?</span>
            <div className="ap-actions">
              <button
                className="ap-yes"
                onClick={() => {
                  onSetStatus(job, 'applied');
                  setAskApply(false);
                }}
              >
                ✓ Yes, mark as Applied
              </button>
              <button className="ap-no" onClick={() => setAskApply(false)}>
                Not yet
              </button>
            </div>
          </div>
        )}

        {/* Application tracker */}
        <div className="tracker-row">
          <span className="tracker-label">Status:</span>
          {STATUSES.map(([val, label]) => (
            <button
              key={val}
              className={`st-btn st-${val} ${status === val ? 'on' : ''}`}
              onClick={() => onSetStatus(job, status === val ? 'none' : val)}
            >
              {label}
            </button>
          ))}
        </div>
        {status && trackedAt && (
          <p className="tracked-note">
            {STATUS_LABEL[status]} · {daysSince(trackedAt)} ago
            {(status === 'applied' || status === 'interview') &&
              Math.floor((Date.now() - trackedAt) / 86400000) >= 7 && (
                <span className="followup-badge"> ⏰ time to follow up</span>
              )}
          </p>
        )}
      </div>

      {job._matched?.length > 0 && (
        <div className="d-skills">
          <h4>✓ Matched skills ({job._matched.length})</h4>
          <div className="skill-tags">
            {job._matched.map((s) => (
              <span className="skill-hit" key={s}>
                {s}
              </span>
            ))}
          </div>
        </div>
      )}

      {job._missing?.length > 0 && (
        <div className="d-skills">
          <h4>⚠ Missing from your résumé ({job._missing.length})</h4>
          <div className="skill-tags">
            {job._missing.map((s) => (
              <span className="skill-miss" key={s}>
                {s}
              </span>
            ))}
          </div>
          <p className="muted gap-note">
            This job mentions these and your résumé doesn’t. If you have the experience, add them in 📄 Résumé or ⚙ Skills.
          </p>
        </div>
      )}

      {job.tags?.length > 0 && (
        <div className="d-tags">
          {job.tags.slice(0, 10).map((t) => (
            <span className="tag" key={t}>
              {t}
            </span>
          ))}
        </div>
      )}

      <div className="d-body">
        <h4>About this job</h4>
        {job.description ? (
          formatDesc(job.description).map((block, i) =>
            block.type === 'ul' ? (
              <ul key={i}>
                {block.items.map((it, j) => (
                  <li key={j}>{it}</li>
                ))}
              </ul>
            ) : block.type === 'h' ? (
              <h5 className="jd-h" key={i}>
                {block.text}
              </h5>
            ) : (
              <p key={i}>{block.text}</p>
            )
          )
        ) : (
          <p className="muted">No description provided by this source. Click “Apply” to view the full posting.</p>
        )}
      </div>
    </div>
  );
}
