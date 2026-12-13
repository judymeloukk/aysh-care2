# Thomas Fikry: Backend API and security

Written by Thomas in their own words before the web defense (14 December 2026).

## My part

_Write two or three sentences: what you are responsible for in Aysh Care._

## How it works

1. The middleware order in `server/app.ts` and why rate limiting comes before authentication.

   _Your explanation:_

2. Log-in, the 15-minute access token and refresh-token rotation with reuse detection (`server/services/session.service.ts`).

   _Your explanation:_

3. How roles are enforced on the server (`requireRole` in `server/http/middleware.ts`) and how CORS, the Origin check and rate limits protect the API.

   _Your explanation:_

## What I checked on the live site

Tick each line you checked yourself (`- [x]`) and add a note if something looked wrong.

- [ ] As a guest, `/admin` sends me to the log-in page.
- [ ] Logged in as the customer, `/api/v1/admin/users` answers 403.
- [ ] In DevTools, the cookies `ac_at` and `ac_rt` are HttpOnly.
- [ ] The response headers of `/api/v1/products` include `ratelimit-policy`.

## A question I expect, and my answer

_Question:_

_Answer:_
