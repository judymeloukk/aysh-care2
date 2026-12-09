# Aysh Care: online pharmacy

Aysh Care is an online pharmacy where customers order everyday medicines and prescription items. A pharmacist
checks every prescription before an order ships, and customers follow their order live from confirmed to delivered.

It is a university project that serves two courses from one system: the **web development capstone** (full-stack
TypeScript app, REST API, three roles, real-time features, cloud deployment) and **Software Engineering Phase 2**
(SRS, UML, MVC architecture, design patterns, tested modules). It is a Node.js/Next.js rewrite of the team's earlier
Flask version. The module names (MOD-01 to MOD-09), services, repositories and database tables stay the same, so
the existing diagrams still map onto the code.

> **Status (December 2026):** the backend and the home page are complete. The shop, product, cart, checkout, order
> tracking, account, staff and admin pages are in progress. Automated tests, CI/CD and the live deployment come next.

## Features

| Area | What it does |
|---|---|
| Accounts (MOD-01) | Registration with e-mail verification, log-in, password reset, profile and address book. Lockout after 5 failed log-ins; sessions end after 30 idle minutes |
| Catalogue (MOD-02) | Search, category and price filters, prescription-only filter, sorting, server-side pagination, live stock |
| Cart and bill (MOD-03) | Up to 10 units per product, 30 EGP delivery, free delivery from 500 EGP (configurable by the admin) |
| Orders (MOD-04) | Checkout with order numbers `OMS-YYYY-nnnnnn`, status flow Pending → Confirmed → Shipped → Delivered, cancellation before shipping |
| Payment (MOD-05) | Card (simulated gateway in test mode, refunds on cancellation) or cash on delivery |
| Prescriptions (MOD-06) | JPG/PNG/PDF upload (up to 5 MB), encrypted at rest with AES-256-GCM; the pharmacist approves or rejects with a reason |
| Inventory (MOD-07) | Product and category management, restocking, expiry dates, low-stock alerts (Observer pattern) |
| Notifications (MOD-08) | E-mails for verification, resets, order updates, low stock and a daily report, sent through a job queue |
| Audit and settings (MOD-09) | Audit log of staff actions; delivery fee, free-delivery threshold and limits editable by the admin |
| Real time | Socket.IO pushes order status to the customer and new orders and prescriptions to staff |

### Roles

| Role | Can do |
|---|---|
| Customer | Shop, check out, upload prescriptions, track and cancel own orders, manage account |
| Pharmacist | Review prescriptions, move orders through their statuses, manage stock, see the dashboard |
| Admin | Everything a pharmacist can, plus products and categories, users and staff accounts, settings and the audit log |

Roles are enforced on the server for every API route, not only hidden in the interface.

## Tech stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Bootstrap 5 (Sass, themed navy), GSAP + ScrollTrigger,
  Lenis smooth scrolling, TanStack Query
- **Backend:** Express 5 REST API under `/api/v1`, Prisma 7 ORM, PostgreSQL, Socket.IO, pg-boss job queue
- **Security:** bcrypt password hashing, JWT access cookie (15 min) with rotating refresh tokens and reuse
  detection, httpOnly cookies, helmet, CORS allowlist, Origin check against CSRF, rate limiting, input validation,
  parameterised queries
- **Planned hosting:** Render (web service), Neon (managed PostgreSQL), Cloudinary (files)

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>Next.js pages] -- "HTTPS /api/v1 (cookies)" --> C[Express controllers]
  B -- "Socket.IO" --> RT[Realtime rooms]
  N[Next.js server components] -- "loopback /api/v1" --> C
  C --> S[Services<br/>MOD-01 … MOD-09]
  S --> R[Repositories]
  R --> DB[(PostgreSQL)]
  S --> A[Adapters<br/>payment · e-mail · file storage]
  S --> Q[pg-boss jobs]
  Q --> DB
  S -. events .-> RT
```

One Node process serves the pages, the API and Socket.IO on a single origin (`server/index.ts`). The frontend only
talks to the REST API; it never reaches the database directly.

Design patterns kept from the SE design: **MVC/layered** (controllers → services → repositories), **Repository**,
**Adapter** (`IPaymentGateway`, `INotificationService`, `IFileStorage`), **Observer** (stock alerts), **Unit of Work**
(transactions with after-commit actions).

## Getting started

### Requirements

- Node.js 24 (see `.node-version`)
- npm 11
- No separate database install is needed: `npm run db:start` runs a local PostgreSQL through `embedded-postgres`.
  You can use your own PostgreSQL server instead by changing the URLs in `.env`.

### Setup

```bash
# 1. Install dependencies (also generates the Prisma client)
npm install

# 2. Create your local settings
cp .env.example .env
# then replace JWT_SECRET and FILE_ENCRYPTION_KEY with random values:
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"   # JWT_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"      # FILE_ENCRYPTION_KEY

# 3. Start the local database (keep this terminal open)
npm run db:start

# 4. In a second terminal: create the tables and load demo data
npm run db:migrate
npm run db:seed

# 5. Run the app
npm run dev
```

Open <http://localhost:3000>. The API health check is at <http://localhost:3000/api/health>.

### Demo accounts

Created by `npm run db:seed`. These are sample accounts for local testing and grading only.

| Role | E-mail | Password |
|---|---|---|
| Admin | `admin@ayshcare.test` | `AyshDemo2026` |
| Pharmacist | `pharmacist@ayshcare.test` | `AyshDemo2026` |
| Customer | `customer@ayshcare.test` | `AyshDemo2026` |

The password can be changed with `SEED_DEMO_PASSWORD` in `.env` before seeding. For the simulated card gateway, any
valid test card number works except `4000 0000 0000 0002`, which is always declined.

In development, e-mails are not sent: they are written as `.eml` files to `var/outbox/`.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | App + API + Socket.IO with reload on server changes |
| `npm run build` | Generate the Prisma client and build the Next.js app |
| `npm start` | Run the built app in production mode |
| `npm run db:start` | Local PostgreSQL on port 5433 (databases `aysh_dev` and `aysh_test`) |
| `npm run db:migrate` | Apply database migrations |
| `npm run db:seed` | Load demo data (only into an empty catalogue) |
| `npm run db:reset` | Drop and recreate the database (destroys local data) |
| `npm run typecheck` | TypeScript check |
| `npm test` | Automated tests (being added) |

### Environment variables

All variables are documented in [`.env.example`](.env.example). The real `.env` is never committed.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` / `DIRECT_URL` | PostgreSQL connection (pooled / direct for migrations and jobs) |
| `JWT_SECRET` | Signs access tokens |
| `FILE_ENCRYPTION_KEY` | AES-256 key for prescription files (losing it makes stored files unreadable) |
| `CORS_ORIGINS` | Allowed browser origins |
| `STORAGE_DRIVER`, `CLOUDINARY_URL` | `local` files or Cloudinary |
| `NOTIFIER`, `SMTP_*`, `MAIL_FROM` | `outbox` files or real SMTP e-mail |

## API overview

All endpoints are under `/api/v1` and return JSON. Errors share one shape:
`{ "error": { "code": "...", "message": "...", "details": { ... } } }`.

| Group | Examples |
|---|---|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me` |
| Catalogue | `GET /store`, `/categories`, `/products?q=&category=&inStock=&rx=&sort=&page=`, `/products/:id` |
| Customer | `GET/POST/PATCH/DELETE /cart…`, `POST /orders` (multipart, optional prescription), `GET /orders`, `POST /orders/:id/cancel`, `/account…` |
| Staff | `GET /staff/dashboard`, `/staff/orders`, `POST /staff/orders/:id/status`, `/staff/prescriptions`, `POST /staff/orders/:id/prescription/approve\|reject`, `/staff/inventory` |
| Admin | `/admin/products`, `/admin/categories`, `/admin/users`, `/admin/settings`, `/admin/audit` |

## Project structure

```
prisma/            schema, migrations (with CHECK constraints), seed
scripts/dev-db.ts  local embedded PostgreSQL
server/
  controllers/     Express routers per area (auth, catalog, customer, staff, admin)
  services/        business logic, one or more per module
  repositories/    database access (Prisma)
  adapters/        payment gateway, e-mail, file storage
  domain/          business rules and error types
  http/            middleware (auth, roles, rate limits) and error handling
  jobs/            pg-boss queues and scheduled jobs
  realtime/        Socket.IO
src/
  app/             Next.js pages and layouts
  components/      site, home and UI components
  lib/             API clients, session hooks, formatting
  styles/          design tokens, Bootstrap theme, components, motion
public/images/     photos (see CREDITS.md)
```

## Credits

- Photos: [Unsplash](https://unsplash.com) under the Unsplash License; every photographer is listed in
  [`public/images/CREDITS.md`](public/images/CREDITS.md).
- Fonts: Rethink Sans and Inter (SIL Open Font License), self-hosted through `next/font`.
- Medicine names in the demo catalogue belong to their manufacturers and are used only as realistic sample data.
  Prices and stock are demo values, and nothing on the site is medical advice.
