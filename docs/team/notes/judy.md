# Judy Melouk: Team lead: architecture, frontend, deployment and CI/CD

Written by Judy in their own words before the web defense (14 December 2026).

## My part

_Write two or three sentences: what you are responsible for in Aysh Care._

## How it works

1. How one request travels from a page to the database and back (`server/index.ts`, `server/app.ts`, `src/lib/api.ts`).

   _Your explanation:_

2. How the frontend keeps server data fresh (TanStack Query, `src/lib/live.ts`) and how the route guards work (`src/proxy.ts`, `src/components/site/guard.tsx`).

   _Your explanation:_

3. How a push to `main` reaches the live site (`.github/workflows/ci.yml`, `Dockerfile`, Railway, `/api/health`).

   _Your explanation:_

## What I checked on the live site

Tick each line you checked yourself (`- [x]`) and add a note if something looked wrong.

- [ ] The site works at 375, 768 and 1440 px.
- [ ] Tab from the top of the home page: the first stop is "Skip to content".
- [ ] `/api/health` shows the same version as the latest commit on `main`.
- [ ] Railway Serverless is off before the defense.

## A question I expect, and my answer

_Question:_

_Answer:_
