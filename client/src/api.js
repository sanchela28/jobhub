export async function fetchJobs({ q, location, remote, page = 1 }) {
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
  return res.json();
}
