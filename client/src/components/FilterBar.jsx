const DATE_OPTS = [
  ['any', 'Any time'],
  ['1', 'Past 24 hours'],
  ['7', 'Past week'],
  ['30', 'Past month'],
];
const WORKPLACE_OPTS = [
  ['any', 'Workplace: Any'],
  ['remote', 'Remote'],
  ['onsite', 'On-site'],
];
const EXP_OPTS = [
  ['any', 'Experience: Any'],
  ['entry', 'Entry / Intern'],
  ['mid', 'Mid level'],
  ['senior', 'Senior / Lead'],
];
const TYPE_OPTS = [
  ['any', 'Type: Any'],
  ['full-time', 'Full-time'],
  ['contract', 'Contract'],
  ['part-time', 'Part-time'],
  ['internship', 'Internship'],
];
const SALARY_OPTS = [
  ['any', 'Salary: Any'],
  ['disclosed', 'Salary disclosed'],
  ['500000', '₹5L+'],
  ['1000000', '₹10L+'],
  ['2000000', '₹20L+'],
];

function Chip({ value, onChange, options, active }) {
  return (
    <select className={`chip ${active ? 'chip-active' : ''}`} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
    </select>
  );
}

export default function FilterBar({ filters, setFilters, sources, categories, onReset }) {
  const set = (key) => (val) => setFilters((f) => ({ ...f, [key]: val }));
  const anyActive =
    filters.date !== 'any' ||
    filters.workplace !== 'any' ||
    filters.experience !== 'any' ||
    filters.jobType !== 'any' ||
    filters.category !== 'All' ||
    filters.salary !== 'any' ||
    filters.source !== 'All';

  return (
    <div className="filterbar">
      <Chip
        value={filters.category}
        onChange={set('category')}
        options={[['All', 'Category: All'], ...categories.map((c) => [c, c])]}
        active={filters.category !== 'All'}
      />
      <Chip value={filters.date} onChange={set('date')} options={DATE_OPTS} active={filters.date !== 'any'} />
      <Chip value={filters.workplace} onChange={set('workplace')} options={WORKPLACE_OPTS} active={filters.workplace !== 'any'} />
      <Chip value={filters.experience} onChange={set('experience')} options={EXP_OPTS} active={filters.experience !== 'any'} />
      <Chip value={filters.jobType} onChange={set('jobType')} options={TYPE_OPTS} active={filters.jobType !== 'any'} />
      <Chip value={filters.salary} onChange={set('salary')} options={SALARY_OPTS} active={filters.salary !== 'any'} />
      <Chip
        value={filters.source}
        onChange={set('source')}
        options={[['All', 'Source: All'], ...sources.map((s) => [s, s])]}
        active={filters.source !== 'All'}
      />
      {anyActive && (
        <button className="reset" onClick={onReset}>
          Reset
        </button>
      )}
    </div>
  );
}
