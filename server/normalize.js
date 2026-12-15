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

// Newest first; jobs without a date sink to the bottom.
export function sortByDate(jobs) {
  return jobs.sort((a, b) => {
    const ta = a.postedAt ? Date.parse(a.postedAt) : 0;
    const tb = b.postedAt ? Date.parse(b.postedAt) : 0;
    return tb - ta;
  });
}
