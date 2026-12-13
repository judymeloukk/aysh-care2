# Marina: Real-time updates, background jobs and the pharmacy desk

Notes on Marina's part, prepared for the web defense (14 December 2026).

## My part

I own what happens live and in the background: the Socket.IO updates, the pg-boss jobs and e-mails, the inventory
with its low-stock alerts, and the dashboard figures. With Judy, I also built the pharmacist and admin pages for
products, categories and the audit log.

## How it works

1. How an order change reaches the customer's screen without a refresh (`server/events.ts`, `server/realtime/socket.ts`, `src/lib/live.ts`).

   _Your explanation:_ When a pharmacist changes an order, the service saves the change. After the transaction
   commits, it publishes an `order.status` event on the in-process event bus in `server/events.ts`, so the services
   contain no WebSocket code. `server/realtime/socket.ts` listens to that bus.
   - When a socket connects, the server checks the same httpOnly `ac_at` cookie as the REST API.
   - Each user joins the room `user:<id>`. Pharmacists and admins also join the room `staff`.
   - On `order.status`, the server sends `order:status` to the room of that order's customer and `order:updated` to
     `staff`.

   In the browser, `useLive` in `src/lib/live.ts` keeps one shared connection. The order tracker receives
   `order:status` and invalidates its TanStack Query key `["order", id]`, so it fetches the order again and the new
   status appears. If the 15-minute token has expired, the client renews it once and reconnects.

2. The four background jobs and their schedule (`server/jobs/queue.ts`).

   _Your explanation:_ pg-boss keeps its queue in PostgreSQL itself (schema `pgboss`), so we need no extra server.
   The times are Cairo time (`Africa/Cairo`).
   - `send-email`: sent whenever there is an e-mail to deliver. It retries 3 times, starting 30 seconds apart with a
     growing delay.
   - `expiry-sweep`: every night at 02:00 it hides products whose stock has expired.
   - `low-stock-sweep`: every night at 02:10 it checks every product against its reorder level.
   - `daily-report`: every morning at 07:00 it e-mails the admin yesterday's figures.

   The expiry sweep also runs once when the server starts, because free hosting can sleep through the scheduled
   time. If the queue cannot start, e-mails are sent directly, so nothing is lost.

3. How the low-stock alert works (Observer, `server/services/stock-alert.service.ts`) and how the dashboard figures are calculated (`server/services/dashboard.service.ts`).

   _Your explanation:_ This is the Observer pattern. `InventoryService` is the subject: after every stock change it
   notifies each registered `IStockObserver`. `StockAlertService` is the observer.
   - When the quantity falls to the reorder level or below and there is no open alert, it opens one. There is at most
     one open alert per product. After the commit, it e-mails the admin and sends `stock:low` to the `staff` room, so
     the desk sees it live.
   - When the stock rises above the reorder level again, it resolves the alert.

   The dashboard figures for the last 30 days come from the database:
   - orders by status, with a Prisma `groupBy`;
   - orders and revenue per day, with SQL `date_trunc('day', ...)` in Cairo time;
   - the top products by units sold.

   Revenue and top products leave out cancelled orders.

## What I checked on the live site

Tick each line you checked yourself (`- [x]`) and add a note if something looked wrong.

- [ ] With the customer and pharmacist windows side by side, a status change appears on the customer page by itself.
- [ ] `/api/health` shows `"jobs":"running"`.
- [ ] The staff dashboard shows three charts.
- [ ] On Inventory, low-stock products come first.

## A question I expect, and my answer

_Question:_ Why are the events sent only after the transaction commits?

_Answer:_ If we sent them inside the transaction and it then rolled back, the customer would see a status that was
never saved. With `afterCommit`, an event or e-mail goes out only for a change that is really in the database.
