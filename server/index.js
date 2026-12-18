import express from 'express';
import cors from 'cors';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

import { getJobs, keyStatus, sourceNames } from './jobs.js';
import { snapshot } from './usage.js';
import { connectDB, dbReady } from './db.js';
import { signup, login, me, authMiddleware } from './auth.js';
import { getData, putData } from './data.js';
import { interviewPrep } from './interview.js';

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

// Interview prep (stateless; AI if GEMINI_API_KEY is set, else template).
app.post('/api/interview/prep', interviewPrep);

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
    for (const [name, on] of Object.entries(keyStatus())) {
      console.log(`  ${name}: ${on ? 'enabled' : 'add key in server/.env to enable'}`);
    }
  });
});
