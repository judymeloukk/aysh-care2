# Marina: Real-time updates, background jobs and the pharmacy desk

Written by Marina in their own words before the web defense (14 December 2026).

## My part

_Write two or three sentences: what you are responsible for in Aysh Care._

## How it works

1. How an order change reaches the customer's screen without a refresh (`server/events.ts`, `server/realtime/socket.ts`, `src/lib/live.ts`).

   _Your explanation:_

2. The four background jobs and their schedule (`server/jobs/queue.ts`).

   _Your explanation:_

3. How the low-stock alert works (Observer, `server/services/stock-alert.service.ts`) and how the dashboard figures are calculated (`server/services/dashboard.service.ts`).

   _Your explanation:_

## What I checked on the live site

Tick each line you checked yourself (`- [x]`) and add a note if something looked wrong.

- [ ] With the customer and pharmacist windows side by side, a status change appears on the customer page by itself.
- [ ] `/api/health` shows `"jobs":"running"`.
- [ ] The staff dashboard shows three charts.
- [ ] On Inventory, low-stock products come first.

## A question I expect, and my answer

_Question:_

_Answer:_
