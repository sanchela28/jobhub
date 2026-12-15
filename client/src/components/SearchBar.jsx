const EXP_OPTIONS = [
  ['any', 'Any experience'],
  ['0', 'Fresher'],
  ...Array.from({ length: 15 }, (_, i) => [String(i + 1), `${i + 1} year${i === 0 ? '' : 's'}`]),
];

export default function SearchBar({ keywords, setKeywords, exp, setExp, locations, setLocations, onSearch }) {
  return (
    <form
      className="naukri-search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch();
      }}
    >
      <input
        className="ns-kw"
        placeholder="Enter skills / designations (comma separated)"
        value={keywords}
        onChange={(e) => setKeywords(e.target.value)}
      />
      <span className="ns-div" />
      <select className="ns-exp" value={exp} onChange={(e) => setExp(e.target.value)}>
        {EXP_OPTIONS.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
      <span className="ns-div" />
      <input
        className="ns-loc"
        placeholder="Enter location(s), comma separated"
        value={locations}
        onChange={(e) => setLocations(e.target.value)}
      />
      <button className="ns-btn" type="submit">
        Search
      </button>
    </form>
  );
}
