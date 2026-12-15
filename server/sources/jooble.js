import { stripHtml } from '../normalize.js';

// Jooble — one of the largest job aggregators, strong India coverage.
// Free key: https://jooble.org/api/about  (request a key, arrives by email)
// Put JOOBLE_API_KEY in server/.env to enable.
export async function fetchJooble({ q, location, page = 1 }) {
  const key = process.env.JOOBLE_API_KEY;
  if (!key) return [];

  const r = await fetch(`https://jooble.org/api/${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      keywords: q || 'developer',
      location: location || 'India',
      page: String(page),
    }),
  });
  if (!r.ok) throw new Error(`jooble ${r.status}`);
  const data = await r.json();

  return (data.jobs || []).map((j, i) => ({
    id: `jooble-${j.id || i}-${(j.link || '').slice(-12)}`,
    title: j.title,
    company: j.company || 'Unknown',
    location: j.location || 'India',
    remote: /\bremote\b|work from home|wfh/i.test(`${j.title} ${j.snippet || ''}`),
    tags: j.type ? [j.type] : [],
    salary: j.salary || '',
    url: j.link,
    source: 'Jooble',
    postedAt: j.updated || null,
    employmentType: j.type || '',
    description: stripHtml(j.snippet).slice(0, 2000),
  }));
}
