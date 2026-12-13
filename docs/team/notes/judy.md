# Judy Melouk: Team lead: architecture, frontend, deployment and CI/CD

Notes on Judy's part, prepared for the web defense (14 December 2026).

## My part

I lead the team and own the app's architecture: one Node.js process that runs the Express REST API, Socket.IO, the
pg-boss jobs and the Next.js pages on one HTTPS origin. I built the storefront, catalogue, skin-care, cart, checkout,
log-in and account pages and, with Marina, the pharmacist and admin pages, including the animations, the responsive
layout and accessibility. I also set up the deployment on Railway and the CI pipeline on GitHub Actions.

## How it works

1. How one request travels from a page to the database and back (`server/index.ts`, `server/app.ts`, `src/lib/api.ts`).

   _Your explanation:_ A page calls `api()` in `src/lib/api.ts`, which sends a `fetch` to `/api/v1/...` on the same
   origin. The session cookies go with it, so the page never handles a token. `server/index.ts` starts a single Node
   process. Express answers `/api/v1`, and every other path goes to the Next.js handler. In `server/app.ts` the request
   goes through the middleware chain (helmet, CORS, JSON body limit, cookies, rate limit, Origin check,
   authentication), then a router and controller, then a service, which uses Prisma to query PostgreSQL. The answer
   comes back as JSON. Every error passes through one `errorHandler` and has the same shape,
   `{ error: { code, message } }`, which `api()` turns into an `ApiError` the page can show. If the answer is 401,
   `api()` asks for a new access token once and retries the request.

2. How the frontend keeps server data fresh (TanStack Query, `src/lib/live.ts`) and how the route guards work (`src/proxy.ts`, `src/components/site/guard.tsx`).

   _Your explanation:_ TanStack Query keeps server data in a cache under a key, for example `["order", id]` on the
   order page. When something changes, we invalidate that key and the query fetches the data again. `useLive` in
   `src/lib/live.ts` opens one shared Socket.IO connection and listens for server events. The order tracker
   invalidates `["order", id]` when an `order:status` event arrives, so the page updates without a reload.

   There are two guards. `src/proxy.ts` runs before the protected pages (`/account`, `/orders`, `/checkout`,
   `/staff`, `/admin`) and only checks that a session cookie (`ac_at` or `ac_rt`) exists. Without one, it sends the
   visitor to `/login?next=...`. `RoleGate` in `guard.tsx` then reads the role from `/auth/session` and redirects
   anyone whose role does not fit the page. Neither guard is the real security: the API checks the role on every
   request. The page guards only decide what to show.

3. How a push to `main` reaches the live site (`.github/workflows/ci.yml`, `Dockerfile`, Railway, `/api/health`).

   _Your explanation:_ Every push to `main` starts the CI workflow on GitHub Actions, with a real PostgreSQL 16
   service. It runs `npm ci`, the type check, lint, the 49 Vitest tests and the build, then installs Chromium and runs
   the 41 Playwright end-to-end tests. Railway deploys only after CI passes. It builds the `Dockerfile` (Node 24),
   and when the container starts it runs `prisma migrate deploy`, the seed and `npm start`. `/api/health` reports the
   process, the database, the job queue and `version`, the first 7 characters of the deployed commit. That is how I
   check that the live site runs the latest commit.

## What I checked on the live site

Tick each line you checked yourself (`- [x]`) and add a note if something looked wrong.

- [ ] The site works at 375, 768 and 1440 px.
- [ ] Tab from the top of the home page: the first stop is "Skip to content".
- [ ] `/api/health` shows the same version as the latest commit on `main`.
- [ ] Railway Serverless is off before the defense.

## A question I expect, and my answer

_Question:_ Why do the Next.js pages and the Express API run in one process instead of two services?

_Answer:_ Everything is served from one origin. The httpOnly session cookies are first-party, so we need no
cross-site cookie settings. The WebSocket connection uses the same origin and the same cookie. There is also only
one thing to deploy and check. The code stays separated: the API lives in `server/`, the pages in `src/`, and the
pages talk to the API only over HTTP.
