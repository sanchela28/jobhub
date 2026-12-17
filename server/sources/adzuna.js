import https from 'node:https';
import { salaryText, stripHtml } from '../normalize.js';

// Adzuna's host advertises an unroutable IPv6 address, which makes Node's global
// fetch() hang (ETIMEDOUT). The node:https module with family:4 forces IPv4 and
// connects fine. Scoped to this source only.
function getOnce(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { family: 4, timeout: 15000 }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        if (res.statusCode >= 400) {
          const err = new Error(`adzuna ${res.statusCode}`);
          err.status = res.statusCode;
          return reject(err);
        }
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`adzuna bad JSON: ${e.message}`));
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error('adzuna timeout')));
    req.on('error', reject);
  });
}

// Adzuna's backend returns intermittent 503s, and 429s when called too fast;
// retry both with growing backoff before giving up.
async function getJSONv4(url, tries = 5) {
  for (let i = 1; i <= tries; i++) {
    try {
      return await getOnce(url);
    } catch (e) {
      const retryable = e.status === 503 || e.status === 429 || /timeout/.test(e.message);
      if (!retryable || i === tries) throw e;
      await new Promise((r) => setTimeout(r, (e.status === 429 ? 1200 : 600) * i));
    }
  }
}

// Adzuna — real India-located jobs across all industries.
// Needs a free key: https://developer.adzuna.com/  (250 calls/day on the free tier)
// Put ADZUNA_APP_ID and ADZUNA_APP_KEY in server/.env to enable this source.
export async function fetchAdzuna({ q, location, page = 1 }) {
  const id = process.env.ADZUNA_APP_ID;
  const key = process.env.ADZUNA_APP_KEY;
  if (!id || !key) return []; // silently skipped until keys are added

  const params = new URLSearchParams({
    app_id: id,
    app_key: key,
    results_per_page: '50',
    'content-type': 'application/json',
    sort_by: 'date', // newest first
    max_days_old: '40',
  });
  if (q) params.set('what', q);
  if (location && location.toLowerCase() !== 'india') params.set('where', location);

  const url = `https://api.adzuna.com/v1/api/jobs/in/search/${page}?${params}`;
  const data = await getJSONv4(url);

  return (data.results || []).map((j) => ({
    id: `adzuna-${j.id}`,
    title: j.title,
    company: j.company?.display_name || 'Unknown',
    location: j.location?.display_name || 'India',
    remote: /\bremote\b|work from home|wfh/i.test(`${j.title} ${j.description || ''}`),
    tags: j.category?.label ? [j.category.label] : [],
    salary: salaryText(j.salary_min, j.salary_max, '₹'),
    url: j.redirect_url,
    source: 'Adzuna',
    postedAt: j.created || null,
    employmentType: j.contract_time || j.contract_type || '',
    description: stripHtml(j.description).slice(0, 2000),
  }));
}
