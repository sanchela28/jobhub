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

// Fuzzy-normalize a title: drop bracketed bits (e.g. "(Remote)", "(Pune)"),
// punctuation and extra spaces, so near-identical titles collapse.
function normTitle(t) {
  return String(t || '')
    .toLowerCase()
    .replace(/[([{][^)\]}]*[)\]}]/g, ' ') // remove (...) [...] {...}
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Fuzzy-normalize a company: strip common legal suffixes and punctuation so
// "Acme Pvt Ltd" and "Acme" match. Descriptive words are kept.
function normCompany(c) {
  return String(c || '')
    .toLowerCase()
    .replace(/\b(pvt|private|ltd|limited|llp|inc|incorporated|llc|corp|corporation|co)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// How "complete" a listing is — used to keep the richer of two duplicates.
function richness(j) {
  return (j.salary ? 2 : 0) + (j.description ? Math.min(3, Math.floor(j.description.length / 500)) : 0) + (j.postedAt ? 1 : 0);
}

// Collapse duplicates that appear across sources with slightly different
// titles/company spellings. Keeps the most complete record for each.
export function dedupe(jobs) {
  const seen = new Map(); // key -> job
  for (const j of jobs) {
    const nt = normTitle(j.title);
    const key = nt ? `${nt}@@${normCompany(j.company)}` : `id:${j.id}`;
    const existing = seen.get(key);
    if (!existing || richness(j) > richness(existing)) seen.set(key, j);
  }
  return [...seen.values()];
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
