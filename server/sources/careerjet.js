import https from 'node:https';
import { stripHtml } from '../normalize.js';

// Careerjet Job Search API v4 — https://www.careerjet.com/partners/api/
// Needs a FREE publisher API KEY (not a login, not an "affid"). Get one at
// https://www.careerjet.com/partners/register/as-publisher/terms-and-conditions
// then put CAREERJET_API_KEY in server/.env.
//
// Auth: HTTP Basic, username = API key, password = empty  ->  base64("KEY:").
// Note: Careerjet requires a STATIC outbound IP; works from this machine but may
// be rejected on hosts with dynamic/serverless IPs (e.g. Render's free tier).
// Forced to IPv4 (family:4), same as Adzuna.
function getJSON(url, apiKey, referer) {
  const auth = Buffer.from(`${apiKey}:`).toString('base64');
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        family: 4,
        timeout: 15000,
        headers: {
          Authorization: `Basic ${auth}`,
          'User-Agent': 'jobhub/1.0 (personal job aggregator)',
          Accept: 'application/json',
          // Careerjet validates the Referer against your registered publisher site.
          Referer: referer,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          if (res.statusCode >= 400) return reject(new Error(`careerjet ${res.statusCode}`));
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error(`careerjet bad JSON: ${e.message}`));
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('careerjet timeout')));
    req.on('error', reject);
  });
}

function toISO(d) {
  if (!d) return null;
  const t = Date.parse(d);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

export async function fetchCareerjet({ q, location, page = 1 }) {
  const apiKey = process.env.CAREERJET_API_KEY;
  if (!apiKey) return []; // silently skipped until the API key is added
  // Must match the website registered in the Careerjet publisher account.
  const referer = process.env.CAREERJET_REFERER || 'https://jobhub-mq5r.onrender.com/';

  const loc = location && location.toLowerCase() !== 'india' ? location : 'India';
  const params = new URLSearchParams({
    locale_code: 'en_IN', // India
    keywords: q || '',
    location: loc,
    sort: 'date',
    page: String(Math.min(10, Math.max(1, page))), // v4 allows pages 1..10
    page_size: '50',
    // Required by the API; a server-side aggregator has no real end user, so a
    // stable placeholder IP/UA is sent.
    user_ip: '203.0.113.1',
    user_agent: 'jobhub/1.0',
  });

  const data = await getJSON(`https://search.api.careerjet.net/v4/query?${params}`, apiKey, referer);
  // The API returns type:'LOCATIONS' when the location is ambiguous — no jobs then.
  if (!data || data.type !== 'JOBS' || !Array.isArray(data.jobs)) return [];

  return data.jobs.map((j, i) => ({
    id: `careerjet-${page}-${i}-${(j.url || '').slice(-32)}`,
    title: j.title || '',
    company: j.company || '',
    location: j.locations || loc,
    remote: /\bremote\b|work from home|wfh/i.test(`${j.title || ''} ${j.locations || ''}`),
    tags: [],
    salary: j.salary || '',
    url: j.url,
    source: 'Careerjet',
    postedAt: toISO(j.date),
    employmentType: '',
    description: stripHtml(j.description || '').slice(0, 2000),
  }));
}
