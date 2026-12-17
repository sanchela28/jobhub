import https from 'node:https';
import { stripHtml } from '../normalize.js';

// Careerjet public search API. Needs a free AFFILIATE ID (not a login), from a
// Careerjet partner account: https://www.careerjet.com/partners
// Put CAREERJET_AFFID in server/.env to enable this source.
// Forced to IPv4 (family:4) for the same reason as Adzuna.
function getJSON(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { family: 4, timeout: 15000, headers: { 'User-Agent': 'jobhub/1.0 (personal job aggregator)' } },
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
  const affid = process.env.CAREERJET_AFFID;
  if (!affid) return []; // silently skipped until the affiliate ID is added

  const loc = location && location.toLowerCase() !== 'india' ? location : 'India';
  const params = new URLSearchParams({
    affid,
    user_ip: '203.0.113.1', // server-side call; a stable placeholder IP
    user_agent: 'jobhub/1.0',
    url: 'https://jobhub.app',
    keywords: q || '',
    location: loc,
    locale_code: 'en_IN',
    pagesize: '50',
    page: String(page),
    sort: 'date',
  });

  const data = await getJSON(`https://public.api.careerjet.net/search?${params}`);
  if (!data || !Array.isArray(data.jobs)) return [];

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
