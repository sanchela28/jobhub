// Shared helpers to turn each source's shape into one common Job object.

// Turn source HTML/snippets into safe plain text for the details pane.
export function stripHtml(s = '') {
  return String(s)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&apos;/g, '’')
    .replace(/\s+/g, ' ')
    .trim();
}

export function salaryText(min, max, cur = '') {
  const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('en-IN') : null);
  const lo = fmt(min);
  const hi = fmt(max);
  if (lo && hi) return `${cur}${lo} – ${cur}${hi}`;
  if (lo) return `${cur}${lo}+`;
  if (hi) return `up to ${cur}${hi}`;
  return '';
}

// Break a search query into meaningful keyword tokens (drops generic connectors).
export function keywordTokens(q = '') {
  const STOP = new Set(['and', 'or', 'the', 'with', 'for', 'in', 'of', 'a', 'an', 'to', 'at', 'on', 'remote', 'jobs', 'job']);
  return [
    ...new Set(
      String(q)
        .toLowerCase()
        .split(/[^a-z0-9+#]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2 && !STOP.has(t))
    ),
  ];
}

// True if the job matches at least one keyword token. Matches the TITLE (and
// company) only — not the aggregators' category tags, which are noisy (e.g. a
// "full time" tag would spuriously match the token "full"). No tokens → keep all.
export function matchesAnyKeyword(job, tokens) {
  if (!tokens || !tokens.length) return true;
  const hay = `${job.title || ''} ${job.company || ''}`.toLowerCase();
  return tokens.some((t) => hay.includes(t));
}

// Dedupe by title+company (case/space-insensitive). Keeps the first seen.
export function dedupe(jobs) {
  const seen = new Set();
  const out = [];
  for (const j of jobs) {
    const key = `${(j.title || '').toLowerCase().replace(/\s+/g, ' ').trim()}@@${(j.company || '')
      .toLowerCase()
      .trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(j);
  }
  return out;
}

// Drop jobs with a known date older than `days`. Jobs with no/invalid date are
// kept (we can't tell their age, so we don't throw away listings) and sink to the
// bottom via sortByDate.
export function freshOnly(jobs, days = 30) {
  const cutoff = Date.now() - days * 86400000;
  return jobs.filter((j) => {
    if (!j.postedAt) return true;
    const t = Date.parse(j.postedAt);
    if (Number.isNaN(t)) return true;
    return t >= cutoff;
  });
}

// Newest first; jobs without a date sink to the bottom.
export function sortByDate(jobs) {
  return jobs.sort((a, b) => {
    const ta = a.postedAt ? Date.parse(a.postedAt) : 0;
    const tb = b.postedAt ? Date.parse(b.postedAt) : 0;
    return tb - ta;
  });
}
