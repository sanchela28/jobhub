import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { fetchJobs } from './api.js';
import { categoryOf, CATEGORY_NAMES, parseAnnualINR, matchScore, detectSkills, cachedAgo, expMatches } from './util.js';
import { DEFAULT_SKILLS, STATUS_LABEL } from './profile.js';
import { getToken, setToken, fetchMe, fetchData, saveData } from './auth.js';
import SearchBar from './components/SearchBar.jsx';
import FilterSidebar from './components/FilterSidebar.jsx';
import JobListItem from './components/JobListItem.jsx';
import JobDetails from './components/JobDetails.jsx';
import Landing from './components/Landing.jsx';
import AuthModal from './components/AuthModal.jsx';
import ResumePanel from './components/ResumePanel.jsx';
import InterviewPrep from './components/InterviewPrep.jsx';

const GUEST_KEY = 'jobhub.guest.v1';

const TRACKER_KEY = 'jobhub.tracker.v1';
const SKILLS_KEY = 'jobhub.skills.v1';
const RESUME_KEY = 'jobhub.resume.v1';
const OLD_SAVED_KEY = 'jobhub.saved.v1';
const SEARCH_KEY = 'jobhub.search.v1';
const HIDDEN_KEY = 'jobhub.hidden.v1';
const DEFAULT_FILTERS = {
  freshness: 'any',
  workplace: 'any',
  category: 'All',
  jobType: 'any',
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
  try {
    const old = JSON.parse(localStorage.getItem(OLD_SAVED_KEY)) || [];
    const migrated = {};
    for (const job of old) migrated[job.id] = { job, status: 'interested', date: Date.now() };
    return migrated;
  } catch {
    return {};
  }
}

function loadSearch() {
  try {
    const s = JSON.parse(localStorage.getItem(SEARCH_KEY));
    if (s && typeof s === 'object') return s;
  } catch {
    /* ignore */
  }
  return null;
}

function loadHidden() {
  try {
    const a = JSON.parse(localStorage.getItem(HIDDEN_KEY));
    if (Array.isArray(a)) return a;
  } catch {
    /* ignore */
  }
  return [];
}

// Trigger a client-side file download (used by tracker export).
function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Human "resets in 3h 20m" / "resets in 12 days" from an ISO timestamp.
function resetsIn(iso) {
  if (!iso) return '';
  const ms = Date.parse(iso) - Date.now();
  if (Number.isNaN(ms) || ms <= 0) return 'now';
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `in ${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `in ${hrs}h ${mins % 60}m`;
  const days = Math.round(hrs / 24);
  return `in ${days} day${days !== 1 ? 's' : ''}`;
}

const cleanKeywords = (s) => s.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
const parseLocations = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
function citiesToParam(cities) {
  const locs = [...new Set(cities.map((c) => (/^remote$/i.test(c) ? 'India' : c)).filter(Boolean))];
  return (locs.length ? locs : ['India']).join(',');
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
  const [saved] = useState(loadSearch);
  const [keywords, setKeywords] = useState(saved?.keywords ?? 'Full Stack Developer, React, Node');
  const [exp, setExp] = useState(saved?.exp ?? '5');
  const [locationsText, setLocationsText] = useState(saved?.locationsText ?? 'Pune, Mumbai');
  const [cities, setCities] = useState(Array.isArray(saved?.cities) && saved.cities.length ? saved.cities : ['Pune', 'Mumbai']);

  const [jobs, setJobs] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortMode, setSortMode] = useState('match');
  const [tab, setTab] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [showFilters, setShowFilters] = useState(false); // mobile toggle

  const [prevVisit, setPrevVisit] = useState(0);
  const [tracker, setTracker] = useState(loadTracker);
  const [skills, setSkills] = useState(loadSkills);
  const [hidden, setHidden] = useState(loadHidden);
  const [showSkills, setShowSkills] = useState(false);
  const [skillsDraft, setSkillsDraft] = useState('');
  const [resumeText, setResumeText] = useState(() => localStorage.getItem(RESUME_KEY) || '');
  const [showResume, setShowResume] = useState(false);
  const [prepJob, setPrepJob] = useState(null); // job open in the interview-prep modal
  const [showUsage, setShowUsage] = useState(false);
  const [usage, setUsage] = useState(null);

  // --- auth & cross-device sync ---
  const [user, setUser] = useState(null);
  const [guest, setGuest] = useState(() => localStorage.getItem(GUEST_KEY) === '1');
  const [authMode, setAuthMode] = useState(null); // null | 'login' | 'signup'
  const [syncState, setSyncState] = useState('idle'); // idle | saving | saved
  const syncReady = useRef(false); // gate: don't push to server while hydrating

  const hiddenSet = useMemo(() => new Set(hidden), [hidden]);

  // Restore a saved session on load: validate token, then pull the user's data.
  useEffect(() => {
    if (!getToken()) return;
    (async () => {
      try {
        const u = await fetchMe();
        setUser(u);
        await hydrateFromServer();
      } catch {
        setToken(''); // token invalid/expired
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pull server data into local state. If the server is empty but this device has
  // data (e.g. used as guest), seed the server with it so nothing is lost.
  async function hydrateFromServer() {
    const d = await fetchData();
    const serverHasData =
      (d.tracker && Object.keys(d.tracker).length) || (d.skills && d.skills.length) || d.savedSearch;
    syncReady.current = false;
    if (serverHasData) {
      if (d.tracker) setTracker(d.tracker);
      if (Array.isArray(d.skills) && d.skills.length) setSkills(d.skills);
      if (typeof d.resumeText === 'string') setResumeText(d.resumeText);
      if (Array.isArray(d.hidden)) setHidden(d.hidden);
      if (d.savedSearch) {
        const s = d.savedSearch;
        if (s.keywords != null) setKeywords(s.keywords);
        if (s.exp != null) setExp(s.exp);
        if (s.locationsText != null) setLocationsText(s.locationsText);
        if (Array.isArray(s.cities)) setCities(s.cities);
      }
    } else {
      await saveData({ tracker, skills, resumeText, hidden, savedSearch: { keywords, exp, locationsText, cities } });
    }
    // let state settle, then enable outgoing sync
    setTimeout(() => { syncReady.current = true; }, 0);
  }

  // Debounced push of any change to the server, once logged in.
  useEffect(() => {
    if (!user || !syncReady.current) return;
    setSyncState('saving');
    const t = setTimeout(async () => {
      try {
        await saveData({ tracker, skills, resumeText, hidden, savedSearch: { keywords, exp, locationsText, cities } });
        setSyncState('saved');
      } catch {
        setSyncState('idle');
      }
    }, 800);
    return () => clearTimeout(t);
  }, [user, tracker, skills, resumeText, hidden, keywords, exp, locationsText, cities]);

  async function onAuthed({ token, user: u }) {
    setToken(token);
    setUser(u);
    setAuthMode(null);
    setGuest(false);
    localStorage.removeItem(GUEST_KEY);
    try { await hydrateFromServer(); } catch { /* ignore */ }
  }

  function logout() {
    setToken('');
    setUser(null);
    syncReady.current = false;
    setSyncState('idle');
    setGuest(false);
    localStorage.removeItem(GUEST_KEY);
  }

  function continueAsGuest() {
    setGuest(true);
    localStorage.setItem(GUEST_KEY, '1');
  }

  const run = useCallback(
    async (override = {}) => {
      const qq = override.q ?? cleanKeywords(keywords);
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
    [keywords, cities]
  );

  const loadMore = useCallback(async () => {
    const next = page + 1;
    setLoadingMore(true);
    try {
      const result = await fetchJobs({ q: cleanKeywords(keywords), location: citiesToParam(cities), page: next });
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
  }, [keywords, cities, page]);

  const onSearch = () => {
    const cs = parseLocations(locationsText);
    const eff = cs.length ? cs : ['India'];
    setCities(eff);
    run({ q: cleanKeywords(keywords), cities: eff });
  };

  useEffect(() => {
    run();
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
  useEffect(() => {
    localStorage.setItem(RESUME_KEY, resumeText);
  }, [resumeText]);
  useEffect(() => {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(hidden));
  }, [hidden]);
  useEffect(() => {
    localStorage.setItem(SEARCH_KEY, JSON.stringify({ keywords, exp, locationsText, cities }));
  }, [keywords, exp, locationsText, cities]);

  const statusOf = (id) => tracker[id]?.status || null;
  const setStatus = (job, status) =>
    setTracker((prev) => {
      const next = { ...prev };
      if (status === 'none') delete next[job.id];
      else next[job.id] = { job, status, date: Date.now() };
      return next;
    });

  const hideJob = (job) => setHidden((prev) => (prev.includes(job.id) ? prev : [...prev, job.id]));
  const unhideAll = () => setHidden([]);

  const exportTracker = (format) => {
    const entries = Object.values(tracker);
    if (!entries.length) return;
    if (format === 'json') {
      downloadFile('jobhub-tracker.json', JSON.stringify(entries, null, 2), 'application/json');
      return;
    }
    const header = ['Title', 'Company', 'Location', 'Status', 'Date', 'Source', 'Salary', 'URL'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = entries.map((e) =>
      [
        e.job.title,
        e.job.company,
        e.job.location,
        STATUS_LABEL[e.status] || e.status,
        e.date ? new Date(e.date).toISOString().slice(0, 10) : '',
        e.job.source,
        e.job.salary,
        e.job.url,
      ]
        .map(esc)
        .join(',')
    );
    downloadFile('jobhub-tracker.csv', [header.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
  };

  const sources = meta?.sources || [];
  const baseList = tab === 'tracker' ? Object.values(tracker).map((e) => e.job) : jobs;

  const availableCategories = useMemo(() => {
    const present = new Set(baseList.map(categoryOf));
    return CATEGORY_NAMES.filter((c) => present.has(c));
  }, [baseList]);

  const list = useMemo(() => {
    let arr = baseList.filter((j) => {
      if (tab === 'all' && hiddenSet.has(j.id)) return false;
      if (filters.source !== 'All' && j.source !== filters.source) return false;
      if (filters.category !== 'All' && categoryOf(j) !== filters.category) return false;
      if (filters.workplace === 'remote' && !j.remote) return false;
      if (filters.workplace === 'onsite' && j.remote) return false;
      if (filters.jobType !== 'any' && empType(j) !== filters.jobType) return false;
      if (filters.freshness !== 'any' && !withinDays(j.postedAt, Number(filters.freshness))) return false;
      if (!expMatches(j, exp)) return false;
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
    arr = arr.map((j) => {
      const m = matchScore(j, skills);
      const isNew = prevVisit > 0 && j.postedAt && Date.parse(j.postedAt) > prevVisit;
      return { ...j, _score: m.score, _matched: m.matched, _missing: m.missing, _isNew: isNew };
    });
    if (sortMode === 'match') arr = [...arr].sort((a, b) => (b._score ?? -1) - (a._score ?? -1));
    return arr;
  }, [baseList, filters, skills, sortMode, prevVisit, exp, hiddenSet, tab]);

  const newCount = list.filter((j) => j._isNew).length;
  const hiddenInView = tab === 'all' ? jobs.filter((j) => hiddenSet.has(j.id)).length : 0;

  useEffect(() => {
    if (list.length === 0) setSelectedId(null);
    else if (!list.some((j) => j.id === selectedId)) setSelectedId(list[0].id);
  }, [list, selectedId]);

  const selected = list.find((j) => j.id === selectedId) || null;
  const trackerCount = Object.keys(tracker).length;

  const openUsage = async () => {
    setShowUsage((s) => !s);
    try {
      const r = await fetch('/api/usage');
      if (r.ok) setUsage(await r.json());
    } catch {
      /* ignore */
    }
  };

  const openSkills = () => {
    setSkillsDraft(skills.join(', '));
    setShowSkills(true);
  };
  const saveSkills = () => {
    const arr = skillsDraft.split(',').map((s) => s.trim()).filter(Boolean);
    setSkills(arr.length ? arr : DEFAULT_SKILLS);
    setShowSkills(false);
  };

  // Save résumé text and, if we detected a solid set of skills, use them for matching.
  const saveResume = (text, detected) => {
    setResumeText(text);
    if (detected && detected.length >= 3) setSkills(detected);
  };

  // Logged-out visitors (who haven't chosen "explore as guest") see the landing page.
  if (!user && !guest) {
    return (
      <>
        <Landing
          onGetStarted={() => setAuthMode('signup')}
          onLogin={() => setAuthMode('login')}
          onExplore={continueAsGuest}
        />
        {authMode && (
          <AuthModal initialMode={authMode} onClose={() => setAuthMode(null)} onAuthed={onAuthed} />
        )}
      </>
    );
  }

  return (
    <div className="app">
      {authMode && (
        <AuthModal initialMode={authMode} onClose={() => setAuthMode(null)} onAuthed={onAuthed} />
      )}
      <header className="topbar">
        <div className="brand">
          Job<span>Hub</span>
        </div>
        <SearchBar
          keywords={keywords}
          setKeywords={setKeywords}
          exp={exp}
          setExp={setExp}
          locations={locationsText}
          setLocations={setLocationsText}
          onSearch={onSearch}
        />
        <div className="account">
          {user ? (
            <>
              <span className={`sync-pill ${syncState}`} title="Your data is synced to your account">
                {syncState === 'saving' ? '☁ Saving…' : syncState === 'saved' ? '☁ Synced' : '☁ Synced'}
              </span>
              <div className="acct-chip" title={user.email}>
                <span className="acct-avatar">{(user.name || '?').trim().charAt(0).toUpperCase()}</span>
                <span className="acct-name">{user.name?.split(' ')[0]}</span>
              </div>
              <button className="skills-btn" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <button className="skills-btn" onClick={() => setAuthMode('login')}>Log in</button>
              <button className="acct-signup" onClick={() => setAuthMode('signup')}>Sign up to sync</button>
            </>
          )}
        </div>
      </header>

      <div className="tabs-row">
        <div className="tabs">
          <button className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>
            All jobs {meta ? `(${jobs.length})` : ''}
          </button>
          <button className={tab === 'tracker' ? 'active' : ''} onClick={() => setTab('tracker')}>
            Tracker ({trackerCount})
          </button>
        </div>
        <div className="tabs-right">
          {tab === 'tracker' && trackerCount > 0 && (
            <>
              <button className="skills-btn" onClick={() => exportTracker('csv')} title="Download tracker as CSV">
                ⬇ CSV
              </button>
              <button className="skills-btn" onClick={() => exportTracker('json')} title="Download tracker as JSON">
                ⬇ JSON
              </button>
            </>
          )}
          <button className="filters-toggle" onClick={() => setShowFilters((s) => !s)}>
            ☰ Filters
          </button>
          <button className="skills-btn" onClick={openUsage}>
            📊 Quota
          </button>
          <button className="skills-btn" onClick={() => setShowResume(true)}>
            📄 Résumé
          </button>
          <button className="skills-btn" onClick={openSkills}>
            ⚙ Skills ({skills.length})
          </button>
        </div>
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

      {showResume && (
        <ResumePanel
          initialText={resumeText}
          onSave={saveResume}
          onClose={() => setShowResume(false)}
        />
      )}

      {showUsage && (
        <div className="usage-panel">
          <div className="up-head">
            <strong>API usage today</strong>
            <button className="link" onClick={() => setShowUsage(false)}>
              Close
            </button>
          </div>
          {!usage && <p className="up-muted">Loading…</p>}
          {usage &&
            usage.sources.map((s) => {
              const enabled = meta?.keyStatus?.[s.source] ?? s.period === 'none';
              const pct = s.limit ? Math.min(100, Math.round((s.used / s.limit) * 100)) : 0;
              return (
                <div key={s.source} className="up-row">
                  <div className="up-top">
                    <span className="up-name">
                      <span className="src-tag" data-src={s.source}>
                        {s.source}
                      </span>
                      {!enabled && s.limit != null && <span className="up-off"> (not enabled)</span>}
                    </span>
                    <span className="up-count">
                      {s.limit == null ? (
                        <>no limit · {s.used} used</>
                      ) : (
                        <>
                          {s.used} / {s.limit} used · <b>{s.remaining} left</b>
                        </>
                      )}
                    </span>
                  </div>
                  {s.limit != null && (
                    <div className="up-bar">
                      <div
                        className={`up-fill ${pct >= 85 ? 'danger' : pct >= 60 ? 'warn' : ''}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                  <div className="up-sub">
                    {s.period === 'none'
                      ? s.note
                      : `resets ${resetsIn(s.resetsAt)} (${s.period === 'month' ? 'monthly' : 'daily, UTC'})`}
                  </div>
                </div>
              );
            })}
          <p className="up-muted">Counts are JobHub's own calls and reset on server redeploy. Caching avoids most calls.</p>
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

      <div className={`layout ${showFilters ? 'show-filters' : ''}`}>
        <FilterSidebar
          filters={filters}
          setFilters={setFilters}
          sources={sources}
          categories={availableCategories}
          onReset={() => setFilters(DEFAULT_FILTERS)}
        />

        <div className="list">
          <div className="list-head">
            <span>
              {list.length} result{list.length !== 1 ? 's' : ''}
              {newCount > 0 && <span className="new-count"> · {newCount} new</span>}
            </span>
            <span className="sort-toggle">
              {hiddenInView > 0 && (
                <button className="unhide-btn" onClick={unhideAll} title="Restore jobs you hid">
                  {hiddenInView} hidden · Show
                </button>
              )}
              <button className={sortMode === 'match' ? 'on' : ''} onClick={() => setSortMode('match')}>
                Best match
              </button>
              <button className={sortMode === 'latest' ? 'on' : ''} onClick={() => setSortMode('latest')}>
                Latest
              </button>
            </span>
          </div>

          {!loading && list.length === 0 && (
            <div className="state small">
              {tab === 'tracker' ? 'No tracked jobs yet.' : 'No jobs match these filters. Try a wider freshness or fewer filters.'}
            </div>
          )}

          {list.map((job) => (
            <JobListItem
              key={job.id}
              job={job}
              active={job.id === selectedId}
              status={statusOf(job.id)}
              trackedAt={tracker[job.id]?.date}
              onSelect={(j) => setSelectedId(j.id)}
              onQuickToggle={(j) => setStatus(j, statusOf(j.id) ? 'none' : 'interested')}
              onHide={tab === 'all' ? hideJob : null}
            />
          ))}

          {tab === 'all' && hasMore && list.length > 0 && (
            <div className="load-more">
              <button onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? 'Loading…' : 'Load more jobs'}
              </button>
            </div>
          )}
        </div>

        <div className="detail-col">
          <JobDetails
            job={selected}
            status={selected ? statusOf(selected.id) : null}
            trackedAt={selected ? tracker[selected.id]?.date : null}
            onSetStatus={setStatus}
            onPrep={() => selected && setPrepJob(selected)}
          />
        </div>
      </div>

      {prepJob && (
        <InterviewPrep job={prepJob} skills={skills} onClose={() => setPrepJob(null)} />
      )}

      <footer className="foot">Sources: {sources.join(' · ') || '—'}. Aggregated for personal job search.</footer>
    </div>
  );
}
