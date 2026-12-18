// Client-side auth + sync helpers. The JWT lives in localStorage; every
// authenticated request sends it as a Bearer token.
const TOKEN_KEY = 'jobhub.token.v1';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}
export function setToken(t) {
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
}

async function post(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function signup({ name, email, password }) {
  return post('/api/auth/signup', { name, email, password });
}
export function login({ email, password }) {
  return post('/api/auth/login', { email, password });
}

export async function fetchMe() {
  const res = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new Error('unauthorized');
  return (await res.json()).user;
}

export async function fetchData() {
  const res = await fetch('/api/data', { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new Error('failed to load data');
  return res.json();
}

export async function saveData(payload) {
  const res = await fetch('/api/data', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('failed to save');
  return res.json();
}
