import { useEffect, useState, useCallback, useMemo } from 'react';
import { fetchJobs } from './api.js';
import { categoryOf, CATEGORY_NAMES, parseAnnualINR, matchScore, cachedAgo } from './util.js';
import { DEFAULT_SKILLS, STATUSES } from './profile.js';
import FilterBar from './components/FilterBar.jsx';
import JobListItem from './components/JobListItem.jsx';
import JobDetails from './components/JobDetails.jsx';

const ROLE_PRESETS = [
  ['Full Stack', 'Full Stack Developer'],
  ['MERN', 'MERN Stack Developer'],
  ['React', 'React Developer'],
  ['Node', 'Node.js Developer'],
  ['Vue', 'Vue.js Developer'],
];
const CITY_PRESETS = ['Pune', 'Remote', 'Mumbai', 'Ahmedabad', 'Surat', 'Hyderabad', 'Bengaluru'];

// Selected city chips -> the location string sent to the proxy (Remote -> India-wide).
function citiesToParam(cities) {
  const locs = [...new Set(cities.map((c) => (c === 'Remote' ? 'India' : c)).filter(Boolean))];
  return (locs.length ? locs : ['India']).join(',');
}

const TRACKER_KEY = 'jobhub.tracker.v1';
const SKILLS_KEY = 'jobhub.skills.v1';
const OLD_SAVED_KEY = 'jobhub.saved.v1';
const DEFAULT_FILTERS = {
  date: 'any',
  workplace: 'any',
  experience: 'any',
  jobType: 'any',
  category: 'All',
  salary: 'any',
  source: 'All',
};

function loadSkills() {
  try {
    const s = JSON.parse(localStorage.getItem(SKILLS_KEY));
    if (Array.isArray(s) && s.length) return s;
  } catch {
    /* ignore */
  }
  return DEFAULT_SKILLS;
}

function loadTracker() {
  try {
    const t = JSON.parse(localStorage.getItem(TRACKER_KEY));
    if (t && typeof t === 'object') return t;
  } catch {
    /* ignore */
  }
  // Migrate the old saved list into the tracker as "interested".
  try {
    const old = JSON.parse(localStorage.getItem(OLD_SAVED_KEY)) || [];
    const migrated = {};
    for (const job of old) migrated[job.id] = { job, status: 'interested', date: Date.now() };
    return migrated;
  } catch {
    return {};
  }
}

// filter helpers
function expLevel(title = '') {
  const t = title.toLowerCase();
  if (/\b(intern|internship|trainee|graduate|fresher|entry|junior|jr\.?)\b/.test(t)) return 'entry';
  if (/\b(senior|sr\.?|lead|principal|staff|architect|manager|head|director)\b/.test(t)) return 'senior';
  return 'mid';
}
function empType(job) {
  const s = (job.employmentType || '').toLowerCase();
  if (/intern/.test(s)) return 'internship';
  if (/part/.test(s)) return 'part-time';
  if (/contract|contractor|temporary|temp|freelance/.test(s)) return 'contract';
  if (/full/.test(s)) return 'full-time';
  return '';
}
function withinDays(postedAt, days) {
  if (!postedAt) return false;
  const d = Date.parse(postedAt);
  if (Number.isNaN(d)) return false;
  return Date.now() - d <= days * 86400000;
}

export default function App() {
  const [q, setQ] = useState('Full Stack Developer');
  const [cities, setCities] = useState(['Pune']);

  const [jobs, setJobs] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, experience: 'senior', date: '1' });
  const [sortMode, setSortMode] = useState('match'); // 'match' | 'latest'
  const [tab, setTab] = useState('all'); // 'all' | 'tracker'
  const [selectedId, setSelectedId] = useState(null);

  const [prevVisit, setPrevVisit] = useState(0);
  const [tracker, setTracker] = useState(loadTracker);
  const [skills, setSkills] = useState(loadSkills);
  const [showSkills, setShowSkills] = useState(false);
  const [skillsDraft, setSkillsDraft] = useState('');

  const run = useCallback(
    async (override = {}) => {
      const qq = override.q ?? q;
      const loc = citiesToParam(override.cities ?? cities);
      setLoading(true);
      setError('');
      setPage(1);
      try {
        const result = await fetchJobs({ q: qq, location: loc, page: 1, force: override.force });
        setJobs(result.jobs);
        setMeta(result);
        setHasMore(result.hasMore);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    },
    [q, cities]
  );

  const pickRole = (val) => {
    setQ(val);
    run({ q: val });
  };
  const toggleCity = (label) => {
    const next = cities.includes(label) ? cities.filter((c) => c !== label) : [...cities, label];
    setCities(next);
    run({ cities: next });
  };

  const loadMore = useCallback(async () => {
    const next = page + 1;
    setLoadingMore(true);
    try {
      const result = await fetchJobs({ q, location: citiesToParam(cities), page: next });
      setJobs((prev) => {
        const ids = new Set(prev.map((j) => j.id));
        const fresh = result.jobs.filter((j) => !ids.has(j.id));
        setHasMore(fresh.length > 0 && result.hasMore);
        return [...prev, ...fresh];
      });
      setPage(next);
    } catch (e) {
      setError(e.message);
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  }, [q, cities, page]);

  useEffect(() => {
    run();
    // Record this visit; keep the previous one as the "new since" baseline.
    const prev = Number(localStorage.getItem('jobhub.lastVisit.v1')) || 0;
    setPrevVisit(prev);
    localStorage.setItem('jobhub.lastVisit.v1', String(Date.now()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    localStorage.setItem(TRACKER_KEY, JSON.stringify(tracker));
  }, [tracker]);
  useEffect(() => {
    localStorage.setItem(SKILLS_KEY, JSON.stringify(skills));
  }, [skills]);

  // --- tracker actions ---
  const statusOf = (id) => tracker[id]?.status || null;
  const setStatus = (job, status) =>
    setTracker((prev) => {
      const next = { ...prev };
      if (status === 'none') delete next[job.id];
      else next[job.id] = { job, status, date: Date.now() };
      return next;
    });
  const quickToggle = (job) => setStatus(job, statusOf(job.id) ? 'none' : 'interested');

  const onSubmit = (e) => {
    e.preventDefault();
    run();
  };

  const sources = meta?.sources || [];
  const baseList = tab === 'tracker' ? Object.values(tracker).map((e) => e.job) : jobs;

  const availableCategories = useMemo(() => {
    const present = new Set(baseList.map(categoryOf));
    return CATEGORY_NAMES.filter((c) => present.has(c));
  }, [baseList]);

  const onlyRemote = tab === 'all' && cities.length > 0 && cities.every((c) => c === 'Remote');

  const list = useMemo(() => {
    let arr = baseList.filter((j) => {
      if (onlyRemote && !j.remote) return false;
      if (filters.source !== 'All' && j.source !== filters.source) return false;
      if (filters.category !== 'All' && categoryOf(j) !== filters.category) return false;
      if (filters.workplace === 'remote' && !j.remote) return false;
      if (filters.workplace === 'onsite' && j.remote) return false;
      if (filters.experience !== 'any' && expLevel(j.title) !== filters.experience) return false;
      if (filters.jobType !== 'any' && empType(j) !== filters.jobType) return false;
      if (filters.date !== 'any' && !withinDays(j.postedAt, Number(filters.date))) return false;
      if (filters.salary !== 'any') {
        if (filters.salary === 'disclosed') {
          if (!j.salary) return false;
        } else {
          const v = parseAnnualINR(j.salary);
          if (v == null || v < Number(filters.salary)) return false;
        }
      }
      return true;
    });
    // decorate with match score + "new since last visit"
    arr = arr.map((j) => {
      const m = matchScore(j, skills);
      const isNew = prevVisit > 0 && j.postedAt && Date.parse(j.postedAt) > prevVisit;
      return { ...j, _score: m.score, _matched: m.matched, _isNew: isNew };
    });
    if (sortMode === 'match') arr = [...arr].sort((a, b) => (b._score ?? -1) - (a._score ?? -1));
    return arr;
  }, [baseList, filters, skills, sortMode, onlyRemote, prevVisit]);

  const newCount = list.filter((j) => j._isNew).length;

  useEffect(() => {
    if (list.length === 0) setSelectedId(null);
    else if (!list.some((j) => j.id === selectedId)) setSelectedId(list[0].id);
  }, [list, selectedId]);

  const selected = list.find((j) => j.id === selectedId) || null;
  const trackerCount = Object.keys(tracker).length;

  const openSkills = () => {
    setSkillsDraft(skills.join(', '));
    setShowSkills(true);
  };
  const saveSkills = () => {
    const arr = skillsDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setSkills(arr.length ? arr : DEFAULT_SKILLS);
    setShowSkills(false);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          Job<span>Hub</span>
        </div>
        <form className="search" onSubmit={onSubmit}>
          <input type="text" placeholder="Title, skill or company" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="submit">Search</button>
        </form>
      </header>

      <div className="presets">
        <div className="preset-group">
          <span className="pg-label">Role</span>
          {ROLE_PRESETS.map(([label, val]) => (
            <button key={val} className={`preset ${q === val ? 'on' : ''}`} onClick={() => pickRole(val)}>
              {label}
            </button>
          ))}
        </div>
        <div className="preset-group">
          <span className="pg-label">City</span>
          {CITY_PRESETS.map((label) => (
            <button
              key={label}
              className={`preset ${cities.includes(label) ? 'on' : ''}`}
              onClick={() => toggleCity(label)}
            >
              {label}
            </button>
          ))}
          <span className="pg-hint">pick multiple</span>
        </div>
      </div>

      <div className="tabs-row">
        <div className="tabs">
          <button className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>
            All jobs {meta ? `(${jobs.length})` : ''}
          </button>
          <button className={tab === 'tracker' ? 'active' : ''} onClick={() => setTab('tracker')}>
            Tracker ({trackerCount})
          </button>
        </div>
        <button className="skills-btn" onClick={openSkills}>
          ⚙ Your skills ({skills.length})
        </button>
      </div>

      {showSkills && (
        <div className="skills-editor">
          <p>Comma-separated skills — used to score how well each job matches you.</p>
          <textarea value={skillsDraft} onChange={(e) => setSkillsDraft(e.target.value)} rows={4} />
          <div className="se-actions">
            <button className="primary" onClick={saveSkills}>
              Save
            </button>
            <button onClick={() => setShowSkills(false)}>Cancel</button>
            <button className="link" onClick={() => setSkillsDraft(DEFAULT_SKILLS.join(', '))}>
              Reset to resume defaults
            </button>
          </div>
        </div>
      )}

      <FilterBar
        filters={filters}
        setFilters={setFilters}
        sources={sources}
        categories={availableCategories}
        onReset={() => setFilters(DEFAULT_FILTERS)}
      />

      {meta?.keyStatus && tab === 'all' && !meta.keyStatus['Google Jobs'] && (
        <div className="notice">
          Add free API keys in <code>server/.env</code> (JSearch, Jooble, Adzuna) to unlock big-board India jobs.
        </div>
      )}
      {meta?.errors?.length > 0 && (
        <div className="notice warn">
          Some sources failed: {[...new Set(meta.errors.map((e) => e.source))].join(', ')}
        </div>
      )}
      {meta?._cached && tab === 'all' && (
        <div className="notice cached">
          Showing saved results from {cachedAgo(meta._cachedAt)} (no API call used).{' '}
          <button className="link-btn" onClick={() => run({ force: true })}>
            Refresh
          </button>
        </div>
      )}

      {loading && <div className="state">Loading jobs…</div>}
      {error && <div className="state error">⚠ {error}</div>}
      {!loading && !error && list.length === 0 && (
        <div className="state">
          {tab === 'tracker' ? 'No tracked jobs yet. Use “+ Track” or the Status buttons on a job.' : 'No jobs match these filters.'}
        </div>
      )}

      {!loading && list.length > 0 && (
        <div className="split">
          <div className="list">
            <div className="list-head">
              <span>
                {list.length} result{list.length !== 1 ? 's' : ''}
                {newCount > 0 && <span className="new-count"> · {newCount} new</span>}
              </span>
              <span className="sort-toggle">
                <button className={sortMode === 'match' ? 'on' : ''} onClick={() => setSortMode('match')}>
                  Best match
                </button>
                <button className={sortMode === 'latest' ? 'on' : ''} onClick={() => setSortMode('latest')}>
                  Latest
                </button>
              </span>
            </div>
            {list.map((job) => (
              <JobListItem
                key={job.id}
                job={job}
                active={job.id === selectedId}
                status={statusOf(job.id)}
                onSelect={(j) => setSelectedId(j.id)}
                onQuickToggle={quickToggle}
              />
            ))}

            {tab === 'all' && hasMore && (
              <div className="load-more">
                <button onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? 'Loading…' : 'Load more jobs'}
                </button>
              </div>
            )}
          </div>

          <div className="detail-col">
            <JobDetails job={selected} status={selected ? statusOf(selected.id) : null} onSetStatus={setStatus} />
          </div>
        </div>
      )}

      <footer className="foot">Sources: {sources.join(' · ') || '—'}. Aggregated for personal job search.</footer>
    </div>
  );
}
