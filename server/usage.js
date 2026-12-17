// Best-effort API quota tracker: counts how many calls JobHub makes to each
// source, so the UI can show "used / remaining" and when the quota resets.
// Counts are persisted to usage.json; on an ephemeral host (e.g. Render free)
// the file resets on redeploy, so treat totals as a running estimate.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FILE = join(__dirname, 'usage.json');

// Known free-tier limits per source. period: 'day' | 'month' | 'none'.
export const LIMITS = {
  'Google Jobs': { limit: 200, period: 'month', note: 'JSearch free (RapidAPI)' },
  Jooble: { limit: 500, period: 'day', note: 'Jooble free' },
  Adzuna: { limit: 250, period: 'day', note: 'Adzuna free' },
  Careerjet: { limit: 1000, period: 'day', note: 'Careerjet partner API (generous)' },
  Remotive: { limit: null, period: 'none', note: 'free, no hard limit' },
  RemoteOK: { limit: null, period: 'none', note: 'free, no hard limit' },
};

const dayKey = (d = new Date()) => d.toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
const monthKey = (d = new Date()) => d.toISOString().slice(0, 7); // YYYY-MM (UTC)

let store = load();
function load() {
  try {
    if (existsSync(FILE)) return JSON.parse(readFileSync(FILE, 'utf8'));
  } catch {
    /* ignore */
  }
  return {};
}
function save() {
  try {
    writeFileSync(FILE, JSON.stringify(store));
  } catch {
    /* non-fatal */
  }
}

// Record one API call made to `source`.
export function record(source, n = 1) {
  const cfg = LIMITS[source];
  if (!cfg || cfg.period === 'none') return;
  const key = cfg.period === 'month' ? monthKey() : dayKey();
  const cur = store[source];
  if (!cur || cur.key !== key) store[source] = { key, count: 0 };
  store[source].count += n;
  save();
}

// Current usage for every source, plus when each quota next resets.
export function snapshot() {
  const now = new Date();
  const sources = Object.entries(LIMITS).map(([source, cfg]) => {
    let used = 0;
    let resetsAt = null;
    if (cfg.period === 'day') {
      used = store[source]?.key === dayKey(now) ? store[source].count : 0;
      const t = new Date(now);
      t.setUTCHours(24, 0, 0, 0); // next UTC midnight
      resetsAt = t.toISOString();
    } else if (cfg.period === 'month') {
      used = store[source]?.key === monthKey(now) ? store[source].count : 0;
      resetsAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
    }
    return {
      source,
      used,
      limit: cfg.limit,
      remaining: cfg.limit != null ? Math.max(0, cfg.limit - used) : null,
      period: cfg.period,
      resetsAt,
      note: cfg.note,
    };
  });
  return { asOf: now.toISOString(), sources };
}
