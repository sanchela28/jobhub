const FRESHNESS = [
  ['any', 'All'],
  ['1', 'Last 1 day'],
  ['2', 'Last 2 days'],
  ['3', 'Last 3 days'],
  ['7', 'Last 7 days'],
];
const WORKPLACE = [
  ['any', 'Any'],
  ['remote', 'Remote'],
  ['onsite', 'On-site'],
];
const TYPE = [
  ['any', 'Any'],
  ['full-time', 'Full-time'],
  ['contract', 'Contract'],
  ['part-time', 'Part-time'],
  ['internship', 'Internship'],
];
const SALARY = [
  ['any', 'Any'],
  ['disclosed', 'Disclosed only'],
  ['500000', '₹5L+'],
  ['1000000', '₹10L+'],
  ['2000000', '₹20L+'],
];

export default function FilterSidebar({ filters, setFilters, sources, categories, onReset }) {
  const set = (key) => (val) => setFilters((f) => ({ ...f, [key]: val }));
  const anyActive = Object.entries(filters).some(([k, v]) =>
    k === 'category' || k === 'source' ? v !== 'All' : v !== 'any'
  );

  return (
    <aside className="sidebar">
      <div className="sb-top">
        <span>Filters</span>
        {anyActive && (
          <button className="link-btn" onClick={onReset}>
            Clear
          </button>
        )}
      </div>

      <div className="sb-group">
        <h4>Freshness</h4>
        {FRESHNESS.map(([v, label]) => (
          <label key={v} className="sb-radio">
            <input type="radio" name="freshness" checked={filters.freshness === v} onChange={() => set('freshness')(v)} />
            {label}
          </label>
        ))}
      </div>

      <div className="sb-group">
        <h4>Work mode</h4>
        {WORKPLACE.map(([v, label]) => (
          <label key={v} className="sb-radio">
            <input type="radio" name="workplace" checked={filters.workplace === v} onChange={() => set('workplace')(v)} />
            {label}
          </label>
        ))}
      </div>

      <div className="sb-group">
        <h4>Category</h4>
        <select value={filters.category} onChange={(e) => set('category')(e.target.value)}>
          <option value="All">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="sb-group">
        <h4>Job type</h4>
        <select value={filters.jobType} onChange={(e) => set('jobType')(e.target.value)}>
          {TYPE.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="sb-group">
        <h4>Salary (per year)</h4>
        <select value={filters.salary} onChange={(e) => set('salary')(e.target.value)}>
          {SALARY.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="sb-group">
        <h4>Source</h4>
        <select value={filters.source} onChange={(e) => set('source')(e.target.value)}>
          <option value="All">All sources</option>
          {sources.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
    </aside>
  );
}
