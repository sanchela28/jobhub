# JobHub

A small personal site that pulls job listings from several free job APIs and shows
them in one searchable, filterable list. India-focused.

- **client/** — React + Vite UI (search, filter, save jobs to localStorage)
- **server/** — zero-dependency Node proxy that fetches each source, normalizes to a
  common shape, dedupes, caches 10 min, and serves `/api/jobs`

## Sources

| Source       | Key needed | Coverage |
|--------------|-----------|----------|
| Remotive     | no  | Remote roles open to India / worldwide |
| RemoteOK     | no  | Remote roles open to India / worldwide |
| Google Jobs (JSearch) | yes (free) | **Google for Jobs — aggregates LinkedIn, Indeed, Glassdoor, ZipRecruiter, company sites** |
| Jooble       | yes (free) | **Large aggregator, strong India coverage** |
| Adzuna       | yes (free) | **India on-site jobs, all industries** |

> Out of the box you get free remote jobs. For LinkedIn / Indeed / Naukri-scale
> volume, add the free keys below — **JSearch** is the big one, since it serves
> Google for Jobs (which already indexes LinkedIn, Indeed and the rest).
>
> LinkedIn, Indeed and Naukri are **not scraped directly**: it violates their terms,
> they actively block bots, and it breaks on every site change. These aggregator APIs
> are the legitimate way to surface the same postings.

## Run

Requires Node 18+ (tested on Node 22).

```bash
cd jobhub
npm install            # installs concurrently (root only)
npm run install:all    # installs the React client deps
npm run dev            # starts proxy (:5080) + UI (:5173)
```

Open http://localhost:5173

Run the two sides separately if you prefer: `npm run server` and `npm run client`.

## Unlock big-board volume (add free keys)

1. `cp server/.env.example server/.env`
2. Get any or all of these free keys and paste them into `server/.env`:
   - **JSearch / Google Jobs** (best coverage): https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch → `RAPIDAPI_KEY`
   - **Jooble**: https://jooble.org/api/about → `JOOBLE_API_KEY`
   - **Adzuna**: https://developer.adzuna.com/ → `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`
3. Restart the server. The UI banner disappears as sources switch on.

Free tiers are limited (e.g. JSearch ~200 requests/month), which is plenty for
personal searching thanks to the server's 10-minute cache.

## Ideas for later

- More sources (Jooble, Findwork, HN "Who is hiring" via Algolia)
- Pagination / infinite scroll
- "New since last visit" badge
- Deploy: client to Vercel/Netlify, proxy as a serverless function
# jobhub
# jobhub
