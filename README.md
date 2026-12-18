# Aysh Care: online pharmacy

Aysh Care is an online pharmacy where customers order everyday medicines and prescription items. A pharmacist
checks every prescription before an order ships, and customers follow their order live from confirmed to delivered.

It is a university project that serves two courses from one system: the **web development capstone** (full-stack
TypeScript app, REST API, three roles, real-time features, cloud deployment) and **Software Engineering Phase 2**
(SRS, UML, MVC architecture, design patterns, tested modules). It is a Node.js/Next.js rewrite of the team's earlier
Flask version. The module names (MOD-01 to MOD-09), services, repositories and database tables stay the same, so
the existing diagrams still map onto the code.

> **Status (December 2026):** feature-complete. Storefront, customer account, live order tracking, the pharmacist
> desk and the admin area all run on the REST API; 90 automated tests (49 Vitest, 41 Playwright end-to-end) pass and CI runs them on every push. The live
> deployment runs on Railway with Neon and Cloudinary (see [Deployment](#deployment)).
>
> **Live site:** <https://aysh-care2-production.up.railway.app> (health check: <https://aysh-care2-production.up.railway.app/api/health>). The server stays awake for the defense and
> the exam (Railway Serverless is off; see [Deployment](#deployment)).
>
> Store contact details on the site (phone, WhatsApp, e-mail, delivery hours and areas, licence number) are
> **sample values** in [`src/lib/store-facts.ts`](src/lib/store-facts.ts). Replace them before launch.

## Features

| Area | What it does |
|---|---|
| Accounts (MOD-01) | Registration with e-mail verification, log-in, password reset, profile and address book. Lockout after 5 failed log-ins; sessions end after 30 idle minutes |
| Catalogue (MOD-02) | Search, category and price filters, prescription-only filter, sorting, server-side pagination, live stock |
| Cart and bill (MOD-03) | Up to 10 units per product, 30 EGP delivery, free delivery from 500 EGP (configurable by the admin) |
| Orders (MOD-04) | Checkout with order numbers `OMS-YYYY-nnnnnn`, status flow Pending → Confirmed → Shipped → Delivered, cancellation before shipping |
| Payment (MOD-05) | Card (simulated gateway in test mode, refunds on cancellation) or cash on delivery |
| Prescriptions (MOD-06) | JPG/PNG/PDF upload (up to 5 MB), encrypted at rest with AES-256-GCM. An AI prescription check (Claude) approves or rejects it on its own when it is sure; otherwise the pharmacist approves or rejects with a reason |
| Pharmacist co-pilot | On every order the pharmacist sees drug interactions, the same active ingredient twice, matches with the customer's declared allergies and long-term conditions and with what they bought in the last 30 days; out-of-stock or low medicines show the same medicine (ingredients and strength) in stock, in the order report too. Rules over drug data, no AI model |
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
- **Charts:** Recharts on the staff dashboard (each chart also has a table view)
- **Testing:** Vitest, Supertest, Testing Library, Playwright with axe-core; GitHub Actions CI
- **Hosting:** Railway (Docker container), Neon (managed PostgreSQL), Cloudinary (files)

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
| `npm test` | All automated tests (unit, API against `aysh_test`, UI) |
| `npm run test:e2e` | Playwright end-to-end and accessibility tests against the running local app |
| `npm run lint` | ESLint |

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
| `AUTO_VERIFY_EMAIL` | `on`: new customer accounts are active at once, with no verification e-mail; `off`: they wait for the link. Not set: on only in production with `NOTIFIER=outbox` |
| `IDLE_SLEEP_MINUTES` | Minutes without visitors before the app goes quiet so the host can sleep it (empty = always on) |
| `ANTHROPIC_API_KEY`, `AI_RX_REVIEW`, `AI_RX_MODEL`, `AI_RX_MIN_CONFIDENCE` | AI prescription check: on when the key is set (`AI_RX_REVIEW=off` turns it off); model (default `claude-opus-5-5`); the confidence it needs to decide alone (default 0.85) |

## AI prescription check

When an order with prescription medicines is placed, a background job (`review-prescription` in pg-boss) sends the
decrypted prescription and the order's medicines to the Claude API (`server/adapters/prescription-reviewer.ts`). The
model returns a structured verdict: APPROVE, REJECT or UNSURE, how sure it is, and a reason for the customer.

- **Approve or reject on its own** when it is at least `AI_RX_MIN_CONFIDENCE` sure (default 85%) and its own checks
  agree: an approval needs a readable prescription that covers every prescription item. It goes through the same
  steps as a pharmacist (`OrderLifecycle`): status history ("approved by the AI check"), stock restored and card
  refunded on rejection, the customer e-mail and the live update.
- **Leave it to the pharmacist** when it is unsure, below the threshold, or the API fails. The pharmacist sees the
  AI's note on the prescription queue and the order page.
- **Off** without `ANTHROPIC_API_KEY`: every prescription waits for a pharmacist, as before.
- Text written on the uploaded file is treated as data, never as instructions to the model.
- Code: `server/services/prescription-ai.service.ts` (decision rule `decide`), tests in `tests/unit/ai-decide.test.ts`
  and `tests/api/ai-prescription.test.ts` (with a fake reviewer, so tests never call the API).

## Pharmacist co-pilot

A second pair of eyes for the pharmacist, shown at the top of each order in the pharmacist desk. The pharmacist still
approves or rejects; the co-pilot only warns. It works offline and gives the same answer every time, because it runs
rules over drug data rather than a model:

- **Interactions** between the medicines in the order and with the customer's orders from the last 30 days (for
  example two NSAIDs together, or an NSAID with bisoprolol). Each rule names its source (NHS medicine pages).
- **Same active ingredient twice** (Panadol and Panadol Extra both contain paracetamol). Lower severity when one of
  them is a gel, cream or nasal spray.
- **Allergies** the customer ticked in their account (penicillin, NSAIDs, quinolones, metronidazole, paracetamol).
  Only staff see them; removing the account clears them.
- **Long-term conditions** the customer ticked in their account (high blood pressure, heart disease, diabetes, asthma,
  stomach ulcer, kidney or liver disease, pregnancy). A medicine is flagged only for the conditions its NHS "who can and
  cannot take" section names (ibuprofen, diclofenac, pseudoephedrine, paracetamol); gels and creams are not flagged.
- **Same medicine in stock**: an out-of-stock product shows products with the same ingredients and strength, on the
  product page and in the inventory list. In the order report, a medicine that is now out of stock or below its reorder
  level lists them as smart alternatives the pharmacist can offer.

Each product has `active_ingredients` (generic names) and `strength`, editable in the admin product form. The data
and rules are in `server/domain/drug-knowledge.ts`; the checks are in `server/services/copilot.service.ts`, tested in
`tests/api/copilot.test.ts`. The list is short and made for this catalogue: a pharmacist should review it, and "no
warning" never means "safe".

## Testing

```bash
npm run db:start   # the tests use the aysh_test database from TEST_DATABASE_URL
npm test
```

The test run applies the migrations to `aysh_test`, loads the demo seed if the catalogue is empty, and then runs
49 Vitest tests named after the SE Phase-2 test cases (TC-01 … TC-62):

| File | Tests | Covers |
|---|---|---|
| `tests/unit/rules.test.ts` | 12 | Bill and free delivery, order state machine (SM-01), password policy, card checks |
| `tests/unit/idle.test.ts` | 2 | Pausing the job queue and database pool when the site is idle |
| `tests/api/auth.test.ts` | 10 | Registration, verification, roles on every route, lockout, log-out, user deactivation, profile, addresses, data removal |
| `tests/api/shop.test.ts` | 13 | Search and filters, hidden products, injection, cart limits, COD and card checkout, declined card, prescription upload / approve / reject with refund, privacy between customers, status workflow, cancellation, two buyers for the last unit, restock, audit, settings |
| `tests/ui/components.test.tsx` | 6 | Bill display, accessible form errors, status labels, pagination |
| `tests/ui/live-validation.test.tsx` | 6 | Live form validation: messages on blur and while typing, nothing sent while a field is wrong |

**End-to-end tests (Playwright).** With the database and the app running (`npm run db:start`, `npm run dev`):

```bash
npm run test:e2e   # uses the installed Google Chrome locally; CI uses Playwright's Chromium
```

41 tests in `tests/e2e` (after logging in once per role): a customer checks out and sees the pharmacist's
confirmation arrive live, a new customer registers with live validation and verifies the e-mail from the outbox,
guests, customers and pharmacists are kept out of pages that are not theirs, an admin adds and deletes a category,
hiding a product and deactivating an account ask for confirmation first, and the key pages of every role fit a
375 px screen, log no console errors, pass an axe-core WCAG 2.1 AA scan and can be used with the keyboard alone
(skip link, a visible focus outline on every Tab stop, no keyboard trap, every control reachable).
The configuration refuses any address or database that is not local, so the tests never touch the live site.

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs type check, lint, the Vitest tests, a
production build and then the Playwright tests against that build, on every push and pull request, with a PostgreSQL
service container.

## Deployment

The app runs as one Docker container ([`Dockerfile`](Dockerfile)) on **Railway** (no credit card needed for the
trial and the Free plan): one Node process serves the pages, the API, Socket.IO and the jobs. The database is
**Neon** (managed PostgreSQL) and uploaded files go to **Cloudinary**.

| Piece | Where |
|---|---|
| Container build | `Dockerfile`: `npm ci`, `npm run build`; at start `prisma migrate deploy`, the seed (fills an empty catalogue only), `npm start` on Railway's `PORT` |
| Service settings | Set in the Railway dashboard (Railway no longer reads a config file for new services): branch `main`, builder **Dockerfile**, health check `/api/health`, **Serverless** on, region US East, port 8080 |
| CI/CD | Railway deploys every push to the connected branch, with **Wait for CI** on: the GitHub Actions checks ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) must pass first |
| Public URL | <https://aysh-care2-production.up.railway.app> (the app reads it from Railway's `RAILWAY_PUBLIC_DOMAIN`) |

Service variables (never committed): `DATABASE_URL` (Neon pooled), `DIRECT_URL` (Neon direct, for migrations and the
job queue), `CLOUDINARY_URL`, `JWT_SECRET`, `FILE_ENCRYPTION_KEY` (production-only values, different from local
ones), `STORAGE_DRIVER=cloudinary`, `NOTIFIER=outbox`, `IDLE_SLEEP_MINUTES=5`. Optional: `ANTHROPIC_API_KEY` turns on the AI
prescription check (without it, pharmacists review every prescription).

To set it up again:

1. Put `NEON_DATABASE_URL`, `NEON_DIRECT_URL` and `CLOUDINARY_URL` in `.env`.
2. Run `node scripts/railway-env.mjs`. It creates the production secrets once (kept in `.env`) and writes
   `.env.railway`, which is git-ignored.
3. In Railway: **New Project → Deploy from GitHub repo** and pick this repository.
4. In the service **Settings**: set the branch, choose the **Dockerfile** builder, set the health check path to
   `/api/health`, turn on **Wait for CI** and **Serverless**, and under **Networking** generate a domain on port 8080.
5. In **Variables → New Variable**, paste the whole of `.env.railway` (Railway splits it into the 8 variables). Do not
   add Railway's "Suggested Variables": they are the local values from `.env.example` (localhost, `development`).
6. Click **Deploy**.

**Sleeping when idle.** With `IDLE_SLEEP_MINUTES=5` the app stops its job queue and closes its database connections
after 5 minutes without visitors ([`server/idle.ts`](server/idle.ts)), so Railway's **App Sleeping** (service
**Settings → Serverless**) can stop it and the Neon database can suspend too. The next visit wakes it in about
10–30 seconds. Scheduled jobs (expiry sweep, low-stock sweep, daily report) run only while the site is awake; the
expiry sweep also runs at every start.

**Before the defense and the exam: keep the site awake.** A sleeping service can answer the first visit with Railway's "Application
failed to respond" (502) while it wakes. So that this never happens during the defense:

1. Before the web defense (14 December) and the day before the SE exam (22 December), open Railway → the service → **Settings → Deploy → Serverless**, switch
   it **off**, then click **Redeploy** (the setting takes effect with the next deployment).
2. Open the live URL and `/api/health` once. The site now stays up. Leave `IDLE_SLEEP_MINUTES` as it is: after 5 quiet
   minutes the app still closes its database connections, so Neon can suspend; the next page then waits only for the
   database to resume, not 10–30 seconds for the container.
3. Afterwards, switch **Serverless** back **on** and click **Redeploy**.

Cost of two days awake: Railway bills $10 per GB of RAM and $20 per vCPU per month, by the minute. The production
build measured on a laptop used about 130 MB at rest (816 MB at the peak of the 200-user load test), so two days at
0.2–0.3 GB and 0.02–0.1 vCPU come to roughly $0.15–0.35 of credit. Even at the trial's ceiling (1 GB and 2 vCPU
busy the whole time) it would be about $3.30. Check **Usage** in the Railway workspace first: the trial is $5 once,
for 30 days.

**After the Railway trial ends** (30 days or $5 of usage, whichever comes first) the service stops. To bring it back
on the Free plan ($5 of usage credit a month, no card):

1. In Railway open **Workspace → Plans** and click **Downgrade to Free**.
2. Open the service, check that **Settings → Serverless (App Sleeping)** is on, and click **Redeploy**.
3. Open the live URL once and check `/api/health`. The data lives in Neon, so nothing is lost.

If the monthly credit is not enough to keep the site up while it is being graded, move it to another host (for
example Azure for Students) with the same `Dockerfile` and variables.

E-mails are written to the server's outbox until real e-mail is set up, so the live site does not send them. A new
customer who registers there can therefore log in at once, without a verification link (`AUTO_VERIFY_EMAIL`, on by
default in production with the outbox). Staff accounts are still created by the admin, and a forgotten password cannot
be reset on the live site until e-mail is set up. Railway blocks SMTP ports below its Pro plan, so real e-mail there
needs the Pro plan or an e-mail service that works over HTTPS. The health check is `/api/health`.

## Documentation

- [`docs/report/AyshCare_Technical_Report_v2.pdf`](docs/report/AyshCare_Technical_Report_v2.pdf): final technical report, revised 13 Dec 2026 (editable Word copy: [`AyshCare_Technical_Report_v2.docx`](docs/report/AyshCare_Technical_Report_v2.docx)); the earlier version is [`AyshCare_Technical_Report.pdf`](docs/report/AyshCare_Technical_Report.pdf)
- [`docs/wireframes/AyshCare_Wireframes.pdf`](docs/wireframes/AyshCare_Wireframes.pdf): low-fidelity wireframes of the
  main screens for all three roles
- [`docs/diagrams/`](docs/diagrams/): architecture (ARCH-01) and database (ERD-01) diagrams as draw.io files and SVGs,
  generated from one description by `python docs/diagrams/build.py`
- [`docs/openapi.yaml`](docs/openapi.yaml): OpenAPI 3.1 description of all API routes
- [`docs/TRACEABILITY.md`](docs/TRACEABILITY.md): where each SE Phase-2 diagram (IMPL-01, class diagrams V1–V3,
  ERD-01, SD-01 … SD-12, SM-01, patterns) and test case lives in this code

## API overview

All endpoints are under `/api/v1` and return JSON. Errors share one shape:
`{ "error": { "code": "...", "message": "...", "details": { ... } } }`.

| Group | Examples |
|---|---|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me`, `GET /auth/session` |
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
  components/      site, home, shop, desk (staff/admin) and UI components
  lib/             API clients, session hooks, formatting
  styles/          design tokens, Bootstrap theme, components, motion
public/images/     photos (see CREDITS.md)
tests/             unit, API, UI (Vitest) and end-to-end (Playwright) tests
docs/              report, wireframes, diagrams, OpenAPI and traceability
```

## Team & Contributions

| Member | Student ID | GitHub |
|---|---|---|
| Judy Melouk | 692400103 | [@judymeloukk](https://github.com/judymeloukk) |
| Susanah Elkess Dawoud | 692400590 | [@susanahelkessdawoud-oss](https://github.com/susanahelkessdawoud-oss) |
| Thomas Fikry | 692400168 | [@thomasfikry1-beep](https://github.com/thomasfikry1-beep) |
| Jumana Hany | 692400429 | [@jomanahany](https://github.com/jomanahany) |
| Marina Mourad | 692400431 | [@marinamourad108](https://github.com/marinamourad108) |

### Who did what

| Area | Task | Team member(s) |
|---|---|---|
| Planning & documents | Requirements / SRS | Susanah, Judy |
| | Jira planning (issues, sprints) | Thomas |
| | ERD & class diagram | Thomas, Susanah |
| | Architecture & implementation diagrams (ARCH-01, IMPL-01) | Thomas, Judy |
| | Traceability matrix | Susanah, Judy |
| Design | UI/UX design & Figma | Judy |
| | Wireframes | Judy, Susanah |
| | Aysh Care logo & brand | Judy |
| | Product photos & content (medicine + skin care) | Susanah, Judy |
| Frontend | Architecture of the app (one process: Next.js, Express, Socket.IO, jobs) | Judy |
| | Home, Shop (catalogue, search, filters), Skin Care (3D wheel), product pages | Judy |
| | Cart, checkout, card payment form, log-in and register (live validation) | Judy |
| | Order tracking, account, prescriptions and delivery pages | Judy |
| | Pharmacist and admin pages (orders, prescriptions, inventory, dashboard charts) | Judy, Marina |
| | Animations (logo intro, loading screens, snow), responsive and accessible layout | Judy |
| Backend | Express REST API (`/api/v1`), central error handling, OpenAPI | Thomas |
| | Authentication (bcrypt, JWT with refresh rotation, lock-out) and user roles (RBAC) | Thomas |
| | Security (CORS, Origin check, rate limiting, headers, validation), user administration | Thomas |
| | Database (PostgreSQL, Prisma schema, migration, constraints, indexes, seed) | Susanah |
| | Orders: checkout transaction, order states, cancellation and refunds | Jumana |
| | Prescriptions (upload checks, AES-256-GCM encryption, review) and the payment gateway | Jumana |
| | Real-time updates (Socket.IO) | Marina |
| | Background jobs (pg-boss) and e-mails | Marina |
| | Inventory, low-stock alerts, dashboard figures, products, categories and audit log | Marina |
| | Image uploads (Cloudinary) | Marina, Jumana |
| Testing & delivery | Automated tests (49 Vitest + 41 Playwright) and the CI pipeline | Susanah |
| | Manual testing & test report | Susanah |
| | Deployment (Railway, Neon, Cloudinary) and CI/CD | Judy |
| | Poster | Judy, Susanah |
| | Demo and final report | All members (Judy leads) |

> **Note on the commit history:** some team members had laptop problems during the project, so most commits were pushed from one machine (Judy's). The table above shows each member's actual contribution, and each member explains their own part in [`docs/team/notes/`](docs/team/notes/).

## Credits

- Photos: [Unsplash](https://unsplash.com) under the Unsplash License; every photographer is listed in
  [`public/images/CREDITS.md`](public/images/CREDITS.md).
- Fonts: Rethink Sans and Inter (SIL Open Font License), self-hosted through `next/font`.
- Medicine names in the demo catalogue belong to their manufacturers and are used only as realistic sample data.
  Prices and stock are demo values, and nothing on the site is medical advice.
