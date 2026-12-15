// Client-side persistent cache: identical searches are served from the phone,
// making ZERO API calls. Survives app restarts (localStorage).
const CACHE_KEY = 'jobhub.cache.v1';
const TTL = 8 * 60 * 60 * 1000; // 8 hours
const MAX_ENTRIES = 12;

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY)) || {};
  } catch {
    return {};
  }
}

function writeCache(cache) {
  // Keep only the newest MAX_ENTRIES to stay well under the localStorage limit.
  let entries = Object.entries(cache).sort((a, b) => b[1].at - a[1].at);
  while (entries.length) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries.slice(0, MAX_ENTRIES))));
      return;
    } catch {
      // Over quota — drop the oldest and retry.
      entries = entries.slice(0, Math.max(1, Math.floor(entries.length / 2)));
    }
  }
}

export async function fetchJobs({ q, location, remote, page = 1, force = false }) {
  const key = JSON.stringify({ q, location, page });
  const cache = readCache();
  const hit = cache[key];

  if (!force && hit && Date.now() - hit.at < TTL) {
    return { ...hit.data, _cached: true, _cachedAt: hit.at };
  }

  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (location) params.set('location', location);
  if (remote) params.set('remote', 'true');
  if (page > 1) params.set('page', String(page));

  const res = await fetch(`/api/jobs?${params}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  const data = await res.json();

  cache[key] = { at: Date.now(), data };
  writeCache(cache);
  return { ...data, _cached: false, _cachedAt: Date.now() };
}

export function clearCache() {
  localStorage.removeItem(CACHE_KEY);
}
