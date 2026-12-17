import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, extname } from 'node:path';

import { fetchAdzuna } from './sources/adzuna.js';
import { fetchJSearch } from './sources/jsearch.js';
import { fetchJooble } from './sources/jooble.js';
import { fetchCareerjet } from './sources/careerjet.js';
import { fetchRemotive } from './sources/remotive.js';
import { fetchRemoteOK } from './sources/remoteok.js';
import { dedupe, sortByDate, freshOnly } from './normalize.js';
import { record, snapshot } from './usage.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// --- minimal .env loader (no dependency) ---
const envPath = join(__dirname, '.env');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
    if (m && !m[1].startsWith('#')) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

const PORT = process.env.PORT || 5080;

// Each source is isolated: one failing never sinks the whole response.
// maxPages: how many provider pages to pull per client request (deeper = more
// jobs, more quota). costly sources stay at 1 page to conserve scarce quota.
const SOURCES = [
  // locationSensitive: queried per selected city. costly: scarce quota (JSearch ~200/mo),
  // so only ever query the FIRST city to conserve calls.
  { name: 'Google Jobs', fn: fetchJSearch, paginated: true, locationSensitive: true, costly: true, maxPages: 1 },
  { name: 'Jooble', fn: fetchJooble, paginated: true, locationSensitive: true, maxPages: 3 },
  { name: 'Adzuna', fn: fetchAdzuna, paginated: true, locationSensitive: true, maxPages: 2 },
  { name: 'Careerjet', fn: fetchCareerjet, paginated: true, locationSensitive: true, maxPages: 2 },
  { name: 'Remotive', fn: fetchRemotive, paginated: false, locationSensitive: false },
  { name: 'RemoteOK', fn: fetchRemoteOK, paginated: false, locationSensitive: false },
];
const MAX_CITIES = 5;
const MAX_AGE_DAYS = 30; // hide postings older than this, regardless of UI filter

// Which key-gated sources are switched on (drives the UI banner).
function keyStatus() {
  return {
    'Google Jobs': Boolean(process.env.RAPIDAPI_KEY),
    Jooble: Boolean(process.env.JOOBLE_API_KEY),
    Adzuna: Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),
    Careerjet: Boolean(process.env.CAREERJET_API_KEY),
  };
}

// --- tiny in-memory cache (10 min) so repeat searches are instant & kind to the APIs ---
const cache = new Map();
const TTL = 30 * 60 * 1000;

async function getJobs({ q, location, remote, page = 1 }) {
  const key = JSON.stringify({ q, location, remote, page });
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;

  // location can be a comma-separated list of cities.
  const cities = String(location || 'India')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, MAX_CITIES);
  const locs = cities.length ? cities : ['India'];

  // Beyond page 1, only the paginated sources have more to give.
  const active = page > 1 ? SOURCES.filter((s) => s.paginated) : SOURCES;

  const errors = [];
  const ks = keyStatus();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // One task per (source, city). Each task fetches its pages SEQUENTIALLY with a
  // small gap, so a single source never fires a burst that trips its rate limit
  // (e.g. Adzuna 429). Different sources/cities still run in parallel.
  const tasks = [];
  for (const s of active) {
    if (ks[s.name] === false) continue; // key-gated source without its key: skip (don't count)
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
              if (!batch.length) break; // no more results; stop paging this source
            } catch (e) {
              errors.push({ source: s.name, error: String(e?.message || e) });
              break; // stop paging this source/city on error
            }
            if (k < pages - 1) await sleep(400); // gentle gap between same-source pages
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
    // More pages likely exist only if a paginated source returned a full-ish batch.
    hasMore: jobs.length > 0 && SOURCES.some((s) => s.paginated && keyStatus()[s.name]),
    sources: SOURCES.map((s) => s.name),
    errors,
    keyStatus: keyStatus(),
  };
  cache.set(key, { at: Date.now(), data });
  return data;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === '/api/health') {
    return send(res, 200, { ok: true });
  }

  if (url.pathname === '/api/usage') {
    return send(res, 200, snapshot());
  }

  if (url.pathname === '/api/jobs') {
    try {
      const data = await getJobs({
        q: url.searchParams.get('q')?.trim() || '',
        location: url.searchParams.get('location')?.trim() || 'India',
        remote: url.searchParams.get('remote') === 'true',
        page: Math.max(1, parseInt(url.searchParams.get('page'), 10) || 1),
      });
      return send(res, 200, data);
    } catch (err) {
      return send(res, 500, { error: String(err?.message || err) });
    }
  }

  if (url.pathname.startsWith('/api/')) {
    return send(res, 404, { error: 'not found' });
  }

  // Everything else: serve the built React app (production single-service deploy).
  return serveStatic(res, url.pathname);
});

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const DIST = resolve(__dirname, '..', 'client', 'dist');
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

async function serveStatic(res, pathname) {
  const rel = pathname === '/' ? '/index.html' : pathname;
  const file = resolve(DIST, `.${rel}`);
  if (!file.startsWith(DIST)) return send(res, 403, { error: 'forbidden' }); // no path traversal
  try {
    const buf = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
    return res.end(buf);
  } catch {
    // SPA fallback
    try {
      const buf = await readFile(join(DIST, 'index.html'));
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end(buf);
    } catch {
      return send(res, 404, { error: 'client not built — run: npm --prefix client run build' });
    }
  }
}

server.listen(PORT, () => {
  console.log(`jobhub proxy listening on http://localhost:${PORT}`);
  const ks = keyStatus();
  for (const [name, on] of Object.entries(ks)) {
    console.log(`  ${name}: ${on ? 'enabled' : 'add key in server/.env to enable'}`);
  }
});
