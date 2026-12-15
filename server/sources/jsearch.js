// JSearch (via RapidAPI) — serves Google for Jobs results, which aggregate
// LinkedIn, Indeed, Glassdoor, ZipRecruiter, company sites and more.
// This is the legitimate, ToS-friendly way to get big-board volume.
// Free key: https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch
// Put RAPIDAPI_KEY in server/.env to enable.
export async function fetchJSearch({ q, location, page = 1 }) {
  const key = process.env.RAPIDAPI_KEY;
  if (!key) return [];

  const loc = location || 'India';
  const query = q ? `${q} in ${loc}` : `jobs in ${loc}`;
  const params = new URLSearchParams({
    query,
    page: String(page),
    num_pages: '1',
    country: 'in',
    date_posted: 'month',
  });

  const r = await fetch(`https://jsearch.p.rapidapi.com/search-v2?${params}`, {
    headers: {
      'X-RapidAPI-Key': key,
      'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
    },
  });
  if (!r.ok) throw new Error(`jsearch ${r.status}`);
  const data = await r.json();
  // search-v2 nests under data.jobs; older /search returned data as the array.
  const list = Array.isArray(data.data) ? data.data : data.data?.jobs || [];

  return list.map((j) => {
    const city = [j.job_city, j.job_state, j.job_country].filter(Boolean).join(', ');
    let salary = '';
    if (j.job_min_salary || j.job_max_salary) {
      const unit = j.job_salary_period ? `/${j.job_salary_period.toLowerCase()}` : '';
      const cur = j.job_salary_currency || '';
      const lo = j.job_min_salary ? Number(j.job_min_salary).toLocaleString('en-IN') : '';
      const hi = j.job_max_salary ? Number(j.job_max_salary).toLocaleString('en-IN') : '';
      salary = `${cur}${lo}${hi ? ` – ${cur}${hi}` : '+'}${unit}`;
    }
    return {
      id: `jsearch-${j.job_id}`,
      title: j.job_title,
      company: j.employer_name || 'Unknown',
      location: j.job_is_remote ? 'Remote' : city || 'India',
      remote: Boolean(j.job_is_remote),
      tags: [j.job_employment_type, j.job_publisher].filter(Boolean),
      salary,
      url: j.job_apply_link,
      source: 'Google Jobs',
      postedAt: j.job_posted_at_datetime_utc || null,
      employmentType: j.job_employment_type || '',
      description: (j.job_description || '').replace(/\s+/g, ' ').trim().slice(0, 2000),
    };
  });
}
