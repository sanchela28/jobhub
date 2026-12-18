import { fetchAdzuna } from './sources/adzuna.js';
import { fetchJSearch } from './sources/jsearch.js';
import { fetchJooble } from './sources/jooble.js';
import { fetchRemotive } from './sources/remotive.js';
import { fetchRemoteOK } from './sources/remoteok.js';
import { dedupe, sortByDate, freshOnly } from './normalize.js';
import { record } from './usage.js';

// Each source is isolated: one failing never sinks the whole response.
const SOURCES = [
  { name: 'Google Jobs', fn: fetchJSearch, paginated: true, locationSensitive: true, costly: true, maxPages: 1 },
  { name: 'Jooble', fn: fetchJooble, paginated: true, locationSensitive: true, maxPages: 3 },
  { name: 'Adzuna', fn: fetchAdzuna, paginated: true, locationSensitive: true, maxPages: 2 },
  { name: 'Remotive', fn: fetchRemotive, paginated: false, locationSensitive: false },
  { name: 'RemoteOK', fn: fetchRemoteOK, paginated: false, locationSensitive: false },
];
const MAX_CITIES = 5;
const MAX_AGE_DAYS = 30;

export function keyStatus() {
  return {
    'Google Jobs': Boolean(process.env.RAPIDAPI_KEY),
    Jooble: Boolean(process.env.JOOBLE_API_KEY),
    Adzuna: Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),
  };
}

export function sourceNames() {
  return SOURCES.map((s) => s.name);
}

const cache = new Map();
const TTL = 30 * 60 * 1000;

export async function getJobs({ q, location, remote, page = 1 }) {
  const key = JSON.stringify({ q, location, remote, page });
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;

  const cities = String(location || 'India')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, MAX_CITIES);
  const locs = cities.length ? cities : ['India'];

  const active = page > 1 ? SOURCES.filter((s) => s.paginated) : SOURCES;

  const errors = [];
  const ks = keyStatus();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const tasks = [];
  for (const s of active) {
    if (ks[s.name] === false) continue;
    const pages = s.paginated ? s.maxPages || 1 : 1;
    const srcLocs = s.locationSensitive ? (s.costly ? [locs[0]] : locs) : [locs[0]];
    for (const loc of srcLocs) {
      tasks.push(
        (async () => {
          let out = [];
          for (let k = 0; k < pages; k++) {
            const pg = (page - 1) * pages + 1 + k;
            record(s.name);
            try {
              const batch = await s.fn({ q, location: loc, page: pg });
              out = out.concat(batch);
              if (!batch.length) break;
            } catch (e) {
              errors.push({ source: s.name, error: String(e?.message || e) });
              break;
            }
            if (k < pages - 1) await sleep(400);
          }
          return out;
        })()
      );
    }
  }

  const settled = await Promise.allSettled(tasks);
  let jobs = [];
  for (const res of settled) if (res.status === 'fulfilled') jobs = jobs.concat(res.value);

  if (remote) jobs = jobs.filter((j) => j.remote);
  jobs = sortByDate(dedupe(freshOnly(jobs, MAX_AGE_DAYS)));

  const data = {
    count: jobs.length,
    jobs,
    page,
    hasMore: jobs.length > 0 && SOURCES.some((s) => s.paginated && keyStatus()[s.name]),
    sources: sourceNames(),
    errors,
    keyStatus: keyStatus(),
  };
  cache.set(key, { at: Date.now(), data });
  return data;
}
