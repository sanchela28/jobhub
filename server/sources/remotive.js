import { stripHtml, keywordTokens, matchesAnyKeyword } from '../normalize.js';

// Remotive — remote jobs, free, no key. We keep roles open to India / worldwide.
export async function fetchRemotive({ q }) {
  const params = new URLSearchParams({ limit: '100' });
  if (q) params.set('search', q);

  const r = await fetch(`https://remotive.com/api/remote-jobs?${params}`);
  if (!r.ok) throw new Error(`remotive ${r.status}`);
  const data = await r.json();
  const tokens = keywordTokens(q);

  return (data.jobs || [])
    .filter((j) => /india|worldwide|anywhere|asia/i.test(j.candidate_required_location || ''))
    .map((j) => ({
      id: `remotive-${j.id}`,
      title: j.title,
      company: j.company_name,
      location: j.candidate_required_location || 'Remote',
      remote: true,
      tags: j.tags || [],
      salary: j.salary || '',
      url: j.url,
      source: 'Remotive',
      postedAt: j.publication_date || null,
      employmentType: j.job_type || '',
      description: stripHtml(j.description).slice(0, 2000),
    }))
    .filter((j) => matchesAnyKeyword(j, tokens));
}
