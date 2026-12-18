import express from 'express';
import cors from 'cors';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

import { fetchAdzuna } from './sources/adzuna.js';
import { fetchJSearch } from './sources/jsearch.js';
import { fetchJooble } from './sources/jooble.js';
import { fetchRemotive } from './sources/remotive.js';
import { fetchRemoteOK } from './sources/remoteok.js';
import { dedupe, sortByDate, freshOnly } from './normalize.js';
import { record, snapshot } from './usage.js';
import { connectDB, dbReady } from './db.js';
import { signup, login, me, authMiddleware } from './auth.js';
import { getData, putData } from './data.js';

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
const SOURCES = [
  { name: 'Google Jobs', fn: fetchJSearch, paginated: true, locationSensitive: true, costly: true, maxPages: 1 },
  { name: 'Jooble', fn: fetchJooble, paginated: true, locationSensitive: true, maxPages: 3 },
  { name: 'Adzuna', fn: fetchAdzuna, paginated: true, locationSensitive: true, maxPages: 2 },
  { name: 'Remotive', fn: fetchRemotive, paginated: false, locationSensitive: false },
  { name: 'RemoteOK', fn: fetchRemoteOK, paginated: false, locationSensitive: false },
];
const MAX_CITIES = 5;
const MAX_AGE_DAYS = 30;

function keyStatus() {
  return {
    'Google Jobs': Boolean(process.env.RAPIDAPI_KEY),
    Jooble: Boolean(process.env.JOOBLE_API_KEY),
    Adzuna: Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),
  };
}

// --- tiny in-memory cache (30 min) so repeat searches are instant & kind to the APIs ---
const cache = new Map();
const TTL = 30 * 60 * 1000;

async function getJobs({ q, location, remote, page = 1 }) {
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
    sources: SOURCES.map((s) => s.name),
    errors,
    keyStatus: keyStatus(),
  };
  cache.set(key, { at: Date.now(), data });
  return data;
}

// ---------------- Express app ----------------
const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, db: dbReady() }));
app.get('/api/usage', (req, res) => res.json(snapshot()));

app.get('/api/jobs', async (req, res) => {
  try {
    const data = await getJobs({
      q: (req.query.q || '').toString().trim(),
      location: (req.query.location || 'India').toString().trim(),
      remote: req.query.remote === 'true',
      page: Math.max(1, parseInt(req.query.page, 10) || 1),
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) });
  }
});

// Auth + per-user sync
app.post('/api/auth/signup', signup);
app.post('/api/auth/login', login);
app.get('/api/auth/me', authMiddleware, me);
app.get('/api/data', authMiddleware, getData);
app.put('/api/data', authMiddleware, putData);

app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));

// Everything else: serve the built React app (production single-service deploy).
const DIST = resolve(__dirname, '..', 'client', 'dist');
app.use(express.static(DIST));
app.use((req, res) => {
  res.sendFile(join(DIST, 'index.html'), (err) => {
    if (err) res.status(404).json({ error: 'client not built — run: npm --prefix client run build' });
  });
});

connectDB().finally(() => {
  app.listen(PORT, () => {
    console.log(`jobhub server listening on http://localhost:${PORT}`);
    const ks = keyStatus();
    for (const [name, on] of Object.entries(ks)) {
      console.log(`  ${name}: ${on ? 'enabled' : 'add key in server/.env to enable'}`);
    }
  });
});
