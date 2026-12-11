# Requirements audit: Aysh Care against both course rubrics

Audited on 11 December 2026, on branch `feature/storefront` at commit `44f233d` (PR #2). This is an audit only:
no code was changed for it.

> **Update (11 Dec 2026, deployment):** the app is live at <https://aysh-care2-production.up.railway.app> (Railway, Neon, Cloudinary). The deployment rows
> below (1.1, 1.3, 2.2d, 2.5a–e, M2–M4, 5.3) are updated with what was tested on the live site. The grade
> estimate is updated at the end of the remaining work.
> Sleep mode was also checked live: after 5 minutes without visitors the log shows "idle: no visitors for 5 min,
> job queue stopped and database pool closed"; the next request answered in 3.5 s and `/api/health` reported
> `"jobs":"running"` again.

Sources:

- **Web**: *Full-Stack Web Programming Capstone Project: Technical Specification, Six-Month Milestone Schedule, and
  Assessment Rubric* (100 marks)
- **SE**: *Software Engineering CSC3201, Evaluation Sheet Phase 2* (20 marks, project exam on 23/12/2026)

How each item was checked:

- **Code**: files were read in this repository. A status rests on the code only when it says so.
- **Live**: tested against the running app (`npm run dev`, embedded PostgreSQL) with `curl` or the browser.
- **Tests**: `npm run typecheck` passes; `npm run lint` gives 0 errors and 6 warnings; `npm test` gives **41 passed
  in 4 files**. All three were run on 11 Dec 2026.
- **SE documents**: the Phase-2 documents are not in this repository. They are in the team's earlier Flask
  repository (`AyshCare-OMSW-Phase2/Phase-2/`, a local copy). They were opened and searched for the technology they
  describe.
- **Jira**: project `OMSW`, queried live on 11 Dec 2026.
- Claims in the Flask repository's `RUBRIC_COMPLETION.md` (204 tests, 93 % coverage, screenshots) describe the old
  Flask build. They are **not** used as evidence for this build.

Status key: ✅ Done · ⚠️ Partly done · ❌ Missing · ❓ Unclear or cannot be checked from the repo.
Effort: **S** = hours, **M** = about a day, **L** = several days.

---

## 1. Web Programming Capstone: checklist

### §1 Project Overview & Scope

| # | Requirement (original wording) | Status | Evidence | Missing / effort |
|---|---|---|---|---|
| 1.1 | "solve a realistic, multi-user domain problem featuring complex relational or document data modeling, role-based access control, asynchronous processing, automated testing, and live cloud hosting" | ✅ | Online pharmacy: 3 roles, prescription review, live order tracking, job queue, 41 tests (README §Features). | Live cloud hosting ✅ since 11 Dec 2026: <https://aysh-care2-production.up.railway.app>. |
| 1.2 | "Toy applications (e.g., basic to-do lists, static blogs, or simple CRUD catalogs) will not be approved." | ✅ | Workflows go beyond CRUD: prescription approve/reject with refund, order state machine (`server/domain/rules.ts`), stock observer, scheduled jobs. | Own proposal: the instructor's approval is a team matter (❓). |
| 1.3 | "Mandatory Online Deployment Rule: Any project that runs solely on localhost at the final defense will receive an automatic zero for the Deployment & DevOps criterion and a 25% penalty on functional testing marks." | ✅ | Live at <https://aysh-care2-production.up.railway.app>: Docker container on Railway, Neon PostgreSQL, Cloudinary files (README §Deployment). | — |

### §2.1 Frontend Engineering & User Experience

| # | Requirement (original wording) | Status | Evidence | Missing / effort |
|---|---|---|---|---|
| 2.1a | "Component-Based Architecture: Built with a modern framework (e.g., React, Angular, Vue, Svelte, or Next.js) utilizing reusable UI components, modular state management, and client-side routing with protected route guards." | ✅ | Next.js 16 + React 19. Reusable components in `src/components/ui/kit.tsx`. TanStack Query for server state. Route guards in `src/proxy.ts` (matcher on `/account`, `/orders`, `/checkout`, `/staff`, `/admin`) and `src/components/site/guard.tsx`. | Page guards checked from the code; the API side was tested live (2.2b). |
| 2.1b | "Responsive & Accessible Design: Full layout adaptability across desktop (1440px), tablet (768px), and mobile (375px) viewports" | ⚠️ | **Live:** 24 page loads at 1440/768/375 (`/`, `/medicine`, `/product/1`, `/cart`, `/login`, `/staff`, `/staff/orders`, `/staff/inventory`). 23 have no sideways overflow. Not measured: admin pages, checkout, account and order pages. | **`/staff/inventory` at 375 px is 163 px wider than the screen.** The table already has a scroll wrapper, so the cause is elsewhere (likely the toolbar form). **S**. |
| 2.1c | "adhering to WCAG 2.1 Level AA contrast and keyboard navigation standards" | ⚠️ | Skip link (`src/app/layout.tsx:36`), `:focus-visible` styles (`src/styles/_base.scss:19`), `aria-invalid` and accessible errors (`kit.tsx:64`, tested in `tests/ui/components.test.tsx`), a table view for each chart. | No contrast or keyboard audit has been run (axe or Lighthouse). **S** to run, **S–M** to fix what it finds. |
| 2.1d | "At least one interactive administrative or analytical dashboard displaying aggregated metrics (charts/graphs)" | ✅ | **Live:** `/staff` as the pharmacist shows 3 Recharts charts (orders per day, by status, revenue per day), a top-products list and 2 tables (`src/components/desk/dashboard.tsx`). | — |
| 2.1e | "server-side pagination" | ✅ | **Live:** `GET /api/v1/products?page=2&…` returns `{items, page, pageSize, total, totalPages}`. Helpers `paging()` and `pageResult()` in `server/http/middleware.ts:72-78`; `Pager` component in the UI. | — |
| 2.1f | "multi-criteria filtering" | ✅ | Products: `q`, `category`, `inStock`, `rx`, `sort`, price. Staff orders: status, date range, customer, payment (`src/components/desk/orders.tsx:2`). Inventory: name and low stock. | — |
| 2.1g | "realtime form validation" | ⚠️ | Only the card form checks each field as you leave it (`src/components/shop/card-payment.tsx:222-267`). Register, log-in, address, checkout and the admin forms show server errors only after submit (e.g. `register-form.tsx`). | Check fields as the user types or leaves them, on register, log-in, password reset, address and checkout. **M**. |

### §2.2 Backend Architecture & API Design

| # | Requirement (original wording) | Status | Evidence | Missing / effort |
|---|---|---|---|---|
| 2.2a | "RESTful or GraphQL API … enforcing proper HTTP status codes, versioning ( /api/v1/... ), and centralized error handling." | ✅ | Express 5 under `/api/v1` (`server/app.ts:76`), one `errorHandler` (`server/app.ts:77`, `server/http/errors.ts`). **Live:** unknown route → `404 {"error":{"code":"NOT_FOUND",…}}`; anonymous → 401; wrong role → 403; log-in → 200. | — |
| 2.2b | "Secure user registration and login using salted password hashing (bcrypt/Argon2) and stateless JWT (with refresh token rotation) or secure HTTP-only session cookies." | ✅ | bcrypt with cost 12 (`server/lib/security.ts:10-13`). 15-minute JWT access cookie plus refresh tokens that rotate, are stored as SHA-256 hashes, and revoke the whole family on reuse (`server/services/session.service.ts:2-4, 39-79`). httpOnly cookies. | — |
| 2.2c | "Must support at least three distinct user roles … with strictly enforced backend middleware permissions." | ✅ | `enum Role { CUSTOMER PHARMACIST ADMIN }` (`prisma/schema.prisma:14`). `requireRole`, `requireStaff`, `requireAdmin` (`server/http/middleware.ts:36-47`). **Live:** the customer gets 403 on `/admin/users` and `/staff/orders`. Covered by `tests/api/auth.test.ts`. | — |
| 2.2d | "Must implement at least three non-trivial workflows beyond basic CRUD, such as real-time notifications/chat via WebSockets, background job queues …, cloud file uploads (AWS S3, Cloudinary, or Firebase Storage), or third-party API/payment gateway integration." | ⚠️ | **WebSockets ✅ live:** Socket.IO handshake accepted with the session cookie (`server/realtime/socket.ts`, `src/lib/live.ts`). **Job queue ✅ live:** `/api/health` reports `"jobs":"running"`; pg-boss runs 4 queues: e-mail, expiry sweep, low-stock sweep, daily report (`server/jobs/queue.ts`). **Cloud uploads ✅ live:** on 11 Dec 2026 a product picture was uploaded through the live admin API (`PUT /api/v1/admin/products/10`); it was stored at `res.cloudinary.com/…/aysh-care/products/…webp`, loads with 200 and is shown on the live product page (`server/adapters/file-storage.ts:12-61`). **Payment ⚠️:** a simulated gateway (`server/adapters/payment-gateway.ts`), not a third-party service. | Three verified (WebSockets, job queue, Cloudinary). Payment stays simulated. |

### §2.3 Database Design & Persistence

| # | Requirement (original wording) | Status | Evidence | Missing / effort |
|---|---|---|---|---|
| 2.3a | "Normalized relational database (PostgreSQL, MySQL) … comprising a minimum of 6–8 interrelated entities/collections with one-to-many and many-to-many relationships." | ✅ | PostgreSQL with **17 models** (`prisma/schema.prisma`). 1:N: User→Orders, Addresses, … M:N: Order↔Product through `order_items`, Cart↔Product through `cart_items` (`@@unique([cartId, productId])`). | — |
| 2.3b | "Enforced foreign key constraints, schema validation, database migrations, seed scripts for realistic demo data, and strategic indexing on frequently queried columns." | ✅ | FKs from the Prisma relations in `prisma/migrations/20261209124717_init/migration.sql`. 9 CHECK constraints in the same file. Validation in `server/lib/validation.ts`. Seed in `prisma/seed.ts`. 15 `@@index` plus unique indexes (e.g. `Product @@index([categoryId, isActive])`, `Order @@index([status, orderDate])`). | Only one migration, `init`. Accepted as meeting the wording. |

### §2.4 Security, Testing & Code Quality

| # | Requirement (original wording) | Status | Evidence | Missing / effort |
|---|---|---|---|---|
| 2.4a | "SQL/NoSQL injection prevention via parameterized queries/ORMs" | ✅ | Prisma ORM everywhere. The only raw SQL is the tagged template `` $queryRaw`SELECT 1` `` (`server/app.ts:62`), which takes parameters safely. Injection test in `tests/api/shop.test.ts`. | — |
| 2.4b | "Cross-Site Scripting (XSS) sanitization" | ✅ | React escapes all output. The one `dangerouslySetInnerHTML` is a fixed script (`src/app/layout.tsx:31`). E-mails are plain text only (`server/adapters/notifier.ts:46`), so user input never lands in HTML. helmet headers on the API. | No sanitizing library, because no user HTML is ever shown. A strict grader may ask about it. |
| 2.4c | "strict CORS configuration" | ✅ | `cors({ origin: config.corsOrigins, credentials: true })` (`server/app.ts:39`) and an Origin check against CSRF (`middleware.ts:56`). **Live:** `Origin: https://evil.example` gets no `Access-Control-Allow-Origin`. | — |
| 2.4d | "environment variable management (no hardcoded secrets in Git)" | ✅ | `.env` is not tracked and never was (`git log --all -- .env` is empty). `.env.example` is documented. `render.yaml` uses `sync: false` and `generateValue`. | Two values a strict grader might question: the demo password fallback in `prisma/seed.ts` (it has to be public, because the README lists demo logins) and the throwaway database password in `.github/workflows/ci.yml`. |
| 2.4e | "API rate limiting" | ✅ | `apiLimiter` 300/min, `authLimiter` 20 per 15 min (`middleware.ts:67-69`). **Live:** `RateLimit: "300-in-1min"` header. Lockout after 5 failed log-ins (tested). | — |
| 2.4f | "Minimum of 15 automated tests covering backend API integration endpoints and critical frontend components/flows (using Jest, Pytest, JUnit, Cypress, or Playwright)." | ⚠️ | **41 passing:** `tests/api/auth.test.ts` 10, `tests/api/shop.test.ts` 13, `tests/unit/rules.test.ts` 12, `tests/ui/components.test.tsx` 6. | (1) The tests use **Vitest**, which is not in the named list. (2) Frontend tests cover **components only, no flows**. (3) `npm run test:e2e` runs Playwright, but there is **no config and no e2e test**, so it fails if a grader runs it. A few Playwright flow tests (log-in → cart → checkout, pharmacist approves) would fix all three. **M**. |
| 2.4g | "Hosted on GitHub or GitLab with meaningful commit history, feature branches, and pull requests demonstrating balanced contributions across all team members." | ⚠️ | GitHub repo with branches `feature/backend-and-home` and `feature/storefront`, PR #1 merged (`7dbca71`), PR #2 open, descriptive commit messages. | **Balanced contributions ❌:** all 34 commits come from one account. Only the team can fix this, through real work by each member. |

### §2.5 Online Cloud Deployment & DevOps

| # | Requirement (original wording) | Status | Evidence | Missing / effort |
|---|---|---|---|---|
| 2.5a | "Live Production Hosting: Deployed on cloud infrastructure … with a managed cloud database (e.g., Neon, Supabase, MongoDB Atlas, AWS RDS)." | ✅ | Railway (Docker container, US East) with Neon (managed PostgreSQL, us-east-2) and Cloudinary: <https://aysh-care2-production.up.railway.app>. Migrations and seed run at start. | Railway trial until about 10 Jan 2027, then the Free plan (README §After the Railway trial ends). |
| 2.5b | "Valid SSL/TLS certificate (HTTPS)" | ✅ | Railway serves the `*.up.railway.app` domain over HTTPS with a valid certificate; the app redirects http→https behind the proxy (`server/app.ts:31`). | — |
| 2.5c | "automated CI/CD deployment pipeline triggered on push to the main branch" | ⚠️ | CI ✅: `.github/workflows/ci.yml` runs typecheck, lint, tests with a PostgreSQL service, and a build, on push to `main` and on PRs. | CI runs green on GitHub: the last 5 runs on `feature/storefront` (including `44f233d` and `2300d5d`) all ended `success` (GitHub Actions API, 11 Dec 2026). CD ✅: Railway deploys every push to `feature/storefront` with **Wait for CI** on, so a commit deploys only after the GitHub Actions checks pass (first deploy `d3f6504`, 11 Dec 2026). The rubric says "push to the main branch": after PR #2 is merged, switch the Railway branch to `main`. |
| 2.5d | "health-check endpoint ( /api/health )" | ✅ | **Live:** <https://aysh-care2-production.up.railway.app/api/health> returns `{"status":"ok","database":"ok","jobs":"running",…,"version":"d3f6504"}` (`server/app.ts:59`); Railway uses it as the deploy health check. | — |
| 2.5e | "a comprehensive README.md containing live URLs, architecture diagrams, and test credentials for all three user roles." | ⚠️ | `README.md`: Mermaid architecture diagram, demo logins for Admin, Pharmacist and Customer, setup, scripts, API overview. | Live URL ✅ added (README status box and §Deployment). |

### §3 Six-Month Milestones

| # | Requirement (original wording) | Status | Evidence | Missing / effort |
|---|---|---|---|---|
| M1 | "Software Requirements Specification (SRS), Entity-Relationship Diagram (ERD), REST/GraphQL API specification (OpenAPI/Swagger), and low-fidelity UI wireframes." | ⚠️ | OpenAPI ✅ `docs/openapi.yaml` (OpenAPI 3.1, 55 paths for the 66 route handlers). SRS ⚠️ and ERD ⚠️ exist but describe the Flask/SQLite build (see SE 1, 1e). | **Wireframes ❌**: none found anywhere. **S–M**. |
| M2 | "Working Git repository, database migrations & seeders, RBAC authentication endpoints, core API routes, and initial staging deployment of the backend API." | ⚠️ | Repo, migrations, seed, RBAC and API all ✅. Deployment ✅ (11 Dec 2026). | — |
| M3 | "Complete frontend UI integrated with live APIs, implementation of advanced workflows (WebSockets, file storage, dashboards), and preliminary live deployment." | ⚠️ | UI on the REST API ✅, WebSockets ✅ (live, over WebSocket), file storage ✅ (Cloudinary live), dashboard ✅. | — |
| M4 | "Hardened HTTPS live deployment, automated test suite, final technical report, and a 20-minute live demonstration + individual code defense." | ⚠️ | Test suite ✅ (43). | HTTPS deployment ✅. **Final technical report ❌** (none for this build). Demo and defense are team items (❓). |
| M-pen | "Missing a checkpoint deadline incurs a 10% deduction from that milestone's allocated marks." | ❓ | Deadlines are not in the repo. | Team to confirm. |

### §5 Academic Integrity & Submission Checklist

| # | Requirement (original wording) | Status | Evidence | Missing / effort |
|---|---|---|---|---|
| 5.1 | "provided every team member can explain and modify any line of code during the live defense. Submitting cloned repositories or pre-built templates as original work constitutes academic misconduct" | ❓ | See "Possible conflicts" below. | Team judgement. |
| 5.2 | "(1) the public/private Git repository link (with instructor added as collaborator)" | ❓ | Repo exists. Whether the instructor is a collaborator cannot be checked here. | Team. |
| 5.3 | "(2) the live production HTTPS URL" | ✅ | <https://aysh-care2-production.up.railway.app> | — |
| 5.4 | "(3) demo credentials for Admin, Staff, and User accounts" | ✅ | README §Demo accounts (Pharmacist = Staff, Customer = User). | — |
| 5.5 | "(4) the final PDF architectural report" | ❌ | None for this build. | **M–L**; can be drafted from README, TRACEABILITY and diagrams. |

### Web grade estimate (strict)

| Criterion | Max | Likely now | Reason |
|---|---|---|---|
| 1. System Design & Documentation (M1) | 10 | **5** | OpenAPI and README are strong, but there are no wireframes and no final report, and the ERD and SRS describe the Flask build. |
| 2. Frontend Engineering & UI/UX | 15 | **11** | Polished and componentized with a rich dashboard, but one 375 px overflow, realtime validation only on the card form, no accessibility audit, and "zero console errors" unverified in production. |
| 3. Backend API & Database Depth | 20 | **18** | Clean versioned REST, 17 models, filtering and pagination, validation, CHECKs, indexes, seed. Little to criticise. |
| 4. Advanced Features & Complexity | 15 | **10** | 2 verified (WebSockets, job queue). Cloudinary never run and payment simulated, which puts it in the "1–2 features" band. |
| 5. Security & Role-Based Auth | 10 | **9** | RBAC, refresh rotation, CORS and rate limits verified live. Minor questions: demo password fallback, no sanitizer. |
| 6. Online Deployment & DevOps | 15 | **0** | Localhost only: automatic zero under §1. |
| 7. Testing, Git & Oral Defense | 15 | **7** | 41 tests, but Vitest is not named, there are no flow tests and `test:e2e` is broken; Git is one author. That gives about 9, minus the 25 % localhost penalty (assumed to apply here). The defense cannot be judged from the repo; a weak defense lowers this further. |
| **Total** | **100** | **≈ 60** | Before milestone late penalties and the individual ±20 % adjustment. |

With deployment (Render, Neon, Cloudinary verified) and the small fixes below, a realistic estimate is **≈ 80–85**.
The rest depends on Git balance, the report and the defense.

---

## 2. Software Engineering Phase 2: checklist

The SE sheet grades documents that must **match the end system**. They exist in the Flask repository
(`AyshCare-OMSW-Phase2/Phase-2/`), but most of them still describe the **Flask + SQLite + Jinja** build, not this
Next.js + Express + PostgreSQL build.

| # | Item (original wording) | Marks | Status | Evidence | Missing / effort |
|---|---|---|---|---|---|
| H | "Project Title", "Group #", "Student Name / Student ID" | — | ❓ | Filled in by hand on the sheet. | Team. |
| 1 | "SRS document ( IEEE TEMPLATE ) fully written that matches end system includes : >Jira Required <" | (block "-") | ⚠️ | `stage1-srs/AyshCare_SRS_v2.1_Phase2.docx` follows the IEEE 830 headings (1 Introduction … 8 Use Case Model, checked from its heading list). It **does not match this build**: it names "Python 3.12+ / Flask 3.1", "Jinja2 templates", "SQLite 3 … 16 tables", and has 0 mentions of PostgreSQL, Prisma, Next.js or Socket.IO. **Jira:** project `OMSW` has 111 issues (epics, 18 stories, TC-01…TC-62, 4 sprints), but **all 111 are still "To Do"** (live JQL, 11 Dec 2026), with no sprint started. | Update the SRS technology, interface and database sections to this build. **M**. Jira statuses: a team choice. |
| 1a | "Functional Requirements" | - | ⚠️ | FR-001 … FR-082 in the SRS; IDs appear in code comments and tests. | New features (refresh-token sessions, live tracking, job queue, cloud files) are not in the FR list. **S–M**. |
| 1b | "Non-Functional Requirements" | - | ⚠️ | NFR-001 … NFR-033. | Platform NFRs name SQLite/Flask. **S**. |
| 1c | "Use-Case Diagram(s) including general use-cases for the system, and the detailed use-cases description" | - | ✅ | `UCD-01-UseCaseDiagram.drawio` (no technology names, includes Pharmacist) + UC-01…UC-20 descriptions in SRS §8. | — |
| 1d | "Activity Diagram(s)" | - | ✅ | AD-01, AD-02, AD-03, SM-01; logic matches `OrderLifecycle` and `rules.ts` (docs/TRACEABILITY.md). | — |
| 1e | "Database Specification (updated ERD, Tables)" | - | ⚠️ | `ERD-01` has the 13 core tables plus auth_tokens, audit_logs and settings. | **Not updated:** no `refresh_tokens`, no `PHARMACIST` role, and the SRS §12 says "SQLite 3 … 16 tables" (this build: PostgreSQL, 17 models). **S–M**. |
| 1f | "Class Diagram (Updated Version)" | - | ⚠️ | V1, V2, V3 exist. | V3 names `Sqlite…Repository` 18 times. **M**. |
| 2 | "Sequence Diagram(s) (updated including System Sequence Diagrams (SSDs))" | 1 | ⚠️ | SD-01…SD-12 + SSD-01…SSD-12 (24 files, no technology names). | SD-02 lacks refresh rotation; SD-11 and SD-12 do not show Socket.IO or the job queue. **S–M**. |
| 3 | "System Architecture – including applied Architectural Pattern(s)" | 1 | ⚠️ | `ARCH-01` exists, but names Flask 8 times, SQLite 5 times and `.py` files 14 times. The README has a correct Mermaid diagram of this build. | Redraw ARCH-01 (and PKG-01, which lists `.py` files) for this build. **M**. |
| 4 | "Implementation Class diagram with MVC pattern" | 2 | ⚠️ | `IMPL-01` exists (3 pages) but lists 13 `.py` files. `docs/TRACEABILITY.md` maps every IMPL-01 class to a TypeScript file. | Redraw IMPL-01 from the TypeScript code. **M**. |
| 5 | "Front End Design for all Functions (HTML, Bootstrap)" | 0 (−1 if not submitted) | ✅ | Bootstrap 5.3.9 (Sass) on every page; pages for all functions: shop, cart, checkout, orders, account, pharmacist desk, admin. | Pages are React/JSX, not hand-written HTML; see "unclear items". |
| 6 | "Implementation based on the submitted Requirements & Design. Write Down the modules name. At least 5 modules ( Worked & tested )" | 3 | ✅ | MOD-01 … MOD-09 named in the README §Features and in the code. **41 tests pass** across accounts, catalogue, cart, orders, payment, prescriptions, inventory, audit and settings. | Holds only if the submitted design (items 3, 4) is updated; today "based on the submitted design" is weak, because the design shows Flask. |
| 7 | "Test cases table with template. Executing the test cases manually + Video recorded" | 2 | ⚠️ | Template + TC-01…TC-62 in `AyshCare_Phase2_Architecture_Implementation_Testing.docx`, but its results come from the **Flask** test run. | **Manual run ❌ and video ❌** (the team's own note says the Manual result, Tester, Date and Video columns are empty). Re-run on this build. **M**, team. |
| 8 | "Discussion" | 3 | ❓ | Oral, per student. | Team. |
| B1 | "Apply 2 or more design patterns ( to be discussed )" | +2 | ✅ | Observer (`server/services/stock-alert.service.ts`, `server/events.ts`), Adapter (`server/adapters/*`: payment, notifier, file storage), Repository (`server/repositories/*`), Unit of Work (`server/db.ts`). | PAT-01…PAT-03 diagrams reference `.py` files and SQLite; update them. **S**. |
| B2 | "Well-Written Documentation & Additional UML Diagrams (Object Diagram and Communication Diagram)" | +1 | ⚠️ | COM-01…COM-05 have no technology names. Stage documents exist. README and TRACEABILITY are well written. | `OBJ-01` is a snapshot from a Flask run. **S**. |
| B3 | "GitHub Usage" | +1 | ✅ | This repo: 2 feature branches, PR #1 merged, PR #2 open, CI workflow. | — |
| B4 | "Responsive Design (Mobile & Desktop Compatibility)" | +1 | ⚠️ | 23 of 24 live width checks pass (admin, checkout, account and order pages not measured). | Fix `/staff/inventory` at 375 px (2.1b). **S**. |
| B5 | "Professional Project Poster Design (including Project Overview, Problem Statement, System Architecture, Technology Stack, Key Features, and System Screenshots). Printed Poster Submission is Required." | +1 | ⚠️ | `poster/AyshCare_Poster_A2.pdf` exists, but shows the **Flask build**: "Python 3.12+, Flask 3.1, Jinja2", "SQLite 3", the old purple UI, "204 automated tests", and the old repo link. | Update for this build, then print. **M** + printing. |

### SE grade estimate (strict)

The SRS sub-rows show "-" instead of marks. The rows that have marks add up to 12, so the SRS block is assumed to
be worth **8** (20 − 12). That is an inference; see the unclear items.

| Item | Max | Likely now | Reason |
|---|---|---|---|
| 1. SRS (IEEE) + Jira, incl. FR, NFR, UCD, AD, DB spec, class diagram | 8 (inferred) | **5** | Complete and IEEE-structured with Jira, but it does not match the end system (stack, ERD, class diagram V3), and Jira shows no progress. |
| 2. Sequence diagrams incl. SSDs | 1 | **0.75** | All 24 exist; refresh tokens and live updates are not shown. |
| 3. System architecture with patterns | 1 | **0.5** | ARCH-01 shows the Flask/SQLite architecture. |
| 4. Implementation class diagram (MVC) | 2 | **1** | IMPL-01 lists Python files, not this code. |
| 5. Front end (HTML, Bootstrap) | 0 / −1 | **0** | Submitted, so no deduction. |
| 6. Implementation, ≥ 5 modules worked and tested | 3 | **2.5** | 9 modules, 41 tests; weakened because the "submitted design" is the Flask one. |
| 7. Test-case table + manual run + video | 2 | **0.5** | Template only; results from Flask; no manual run, no video. |
| 8. Discussion | 3 | **0–3** (2 used below) | Cannot be judged from the repo; the totals assume 2. |
| **Base total** | **20** | **≈ 12.25** (10.25 + discussion) | Range 10.25–13.25 depending on the discussion. |
| Bonus (patterns 2, docs+UML 0.5, GitHub 1, responsive 1, poster 0) | +6 | **+4.5** | The poster counts 0 until it is updated and printed. |
| **With bonus** | | **≈ 16.75 (capped at 20)** | If bonus marks are added on top of the base; range 14.75–17.75. |

Updating the SRS, ERD, class diagram V3, ARCH-01 and IMPL-01 to this build, and doing the manual run with video,
would bring the base to about **17–18 / 20**.

---

## 3. Highest gain for the lowest effort

| Rank | Change | Gain | Effort | Who |
|---|---|---|---|---|
| 1 | ✅ **Done 11 Dec 2026** (Railway instead of Render, which asked for a card): deployed with Neon and Cloudinary, live URL in the README, one Cloudinary upload tested | Web +12 to 15 (criterion 6), +2 (removes the 25 % penalty), +3 (criterion 4: third verified feature), plus M2, M3, M4 and 5.3 | M | Needs the team's accounts. All three have free plans. Render's free plan sleeps after idle time, so the first request is slow; for the defense, wake it first or use a paid instance. |
| 2 | Redraw ARCH-01, PKG-01 and IMPL-01 from this code | SE about +1.5 | M | Can be generated from the code |
| 3 | Update SRS tech/DB sections, ERD-01 (refresh_tokens, PHARMACIST) and class diagram V3 | SE about +2 to 3; Web criterion 1 +1 | M | Code-side facts can be prepared; the team edits the .docx |
| 4 | Manual test run of TC-01…TC-62 on this build + video | SE about +1.5 | M | Team records; the table can be prepared |
| 5 | Fix `/staff/inventory` at 375 px | Web criterion 2, SE bonus B4 | S | Code |
| 6 | Realtime validation on register, log-in, reset, address and checkout | Web criterion 2 about +1 | M | Code |
| 7 | Playwright config + 3–4 e2e flow tests (fixes `test:e2e`, adds flow tests, uses a named framework) | Web criterion 7 about +1 to 2 | M | Code |
| 8 | Low-fidelity wireframes | Web criterion 1 about +1 | S–M | Can be drawn from the existing pages |
| 9 | axe/Lighthouse accessibility pass and fixes | Web criterion 2 about +1 | S–M | Code |
| 10 | Final technical report (PDF) | Web criterion 1 and M4 | M–L | Draft from README and TRACEABILITY; the team finalises |
| 11 | Update and print the poster | SE bonus +1 | M | Team prints |

---

## 4. Items that need the team, not code

- **SE exam date is 23 December 2026, 12 days from this audit.** Most SE gaps are diagram and document work.
- Project title, group number, student names and IDs on the SE sheet.
- Accounts for Render, Neon and Cloudinary (and SMTP for real e-mails), entered in the Render dashboard. Secrets
  are never committed.
- Adding the instructor as a GitHub collaborator.
- Running the manual test cases and recording the video (SE item 7).
- Printing the poster (SE bonus).
- Editing the SRS and Phase-2 report .docx files, and the final Web technical report PDF.
- Screenshots of the running system for the report and the poster.
- Jira: the 111 issues are all "To Do" and no sprint has started. Moving them and setting sprint dates is a
  change in Jira that the team should decide on.
- Git contribution balance: every member should commit their own real work under their own account.
- The oral discussion and defense, the 20-minute demo, and the checkpoint deadlines.

---

## 5. Unclear items and conflicts between the two documents

1. **Which code does the SE course grade?** The SE documents, poster and the 204-test figure describe the Flask
   build in the earlier repo. If SE grades *that* system, its documents already match it. If SE grades *this*
   build, they must be updated (items 1, 1e, 1f, 3, 4, 7, B5). This is the biggest open question.
2. **"25% penalty on functional testing marks"** (Web §1) names no criterion. This audit applies it to
   criterion 7.
3. **Test frameworks:** Web names "Jest, Pytest, JUnit, Cypress, or Playwright". This build uses Vitest, which has
   a Jest-compatible API. Ask the instructor, or add Playwright tests (rank 7).
4. **SE SRS block value:** the sub-rows show "-". The 8 marks are inferred from 20 − 12. It is also unclear
   whether the bonus marks count within the 20 or on top.
5. **SE "Front End Design … (HTML, Bootstrap)" vs Web "modern framework":** this build uses Next.js with
   Bootstrap. It meets the Web wording, and the Bootstrap part of the SE wording; the SE grader may expect plain
   HTML templates.
6. **Role names:** Web says "Admin, Staff, and User"; this build uses Admin, Pharmacist and Customer. The mapping
   is natural but should be stated in the report.
7. **One SRS for both courses:** Web M1 and SE item 1 both ask for an SRS. One updated document can serve both.
8. **Milestone dates** for the Web checkpoints are not in either file or the repo.

---

## 6. Things built that might break a requirement

1. **"Pre-built templates" (Web §5).** The storefront's look restyles a third-party reference design. The code is
   written for this project, not copied from a template. The team should decide how to present this, and say it
   openly in the report.
2. **AI usage (Web §5).** A large share of the code was written with an AI assistant. The policy allows this only
   if "every team member can explain and modify any line of code during the live defense". That is a real defense
   risk with a code base of this size.
3. **Extra libraries and assets.** three.js, GSAP, Lenis, Socket.IO, Recharts, pg-boss, 3D `.glb` models, videos
   and the seasonal snow effect. Neither document forbids any of them. They add page weight, and a grader may ask
   why they are needed. Motion respects `prefers-reduced-motion`.
4. **"No hardcoded secrets in Git".** The demo password fallback in `prisma/seed.ts` and the CI database password
   in `ci.yml` are throwaway values meant to be public, but a strict grader could flag them. Requiring the seed
   password from the environment would remove the question.
5. **`npm run test:e2e`** exists but has no Playwright config or tests, so it fails if run.
6. **Single-author Git history.** It risks the "balanced contributions" requirement and the individual ±20 %
   adjustment.
7. **Sample store contact details** in `src/lib/store-facts.ts` are placeholders (stated in the README). They are
   fine for a demo, but should not be presented as a real pharmacy.
