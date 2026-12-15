import { salaryText, stripHtml } from '../normalize.js';

// RemoteOK — remote jobs, free, no key. First array item is a legal notice (skipped).
export async function fetchRemoteOK({ q }) {
  const r = await fetch('https://remoteok.com/api', {
    headers: { 'User-Agent': 'jobhub/1.0 (personal job aggregator)' },
  });
  if (!r.ok) throw new Error(`remoteok ${r.status}`);
  const data = await r.json();
  const jobs = Array.isArray(data) ? data.filter((x) => x && x.id && x.position) : [];
  const query = (q || '').toLowerCase();

  return jobs
    .filter((j) => {
      const loc = (j.location || '').toLowerCase();
      const locOk = loc === '' || /india|worldwide|anywhere|remote|asia/.test(loc);
      if (!locOk) return false;
      if (!query) return true;
      const hay = `${j.position} ${(j.tags || []).join(' ')} ${j.company}`.toLowerCase();
      return hay.includes(query);
    })
    .map((j) => ({
      id: `remoteok-${j.id}`,
      title: j.position,
      company: j.company,
      location: j.location || 'Remote',
      remote: true,
      tags: j.tags || [],
      salary: salaryText(j.salary_min, j.salary_max, '$'),
      url: j.url || `https://remoteok.com/l/${j.id}`,
      source: 'RemoteOK',
      postedAt: j.date || null,
      employmentType: '',
      description: stripHtml(j.description).slice(0, 2000),
    }));
}
