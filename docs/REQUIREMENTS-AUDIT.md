# Requirements audit: Aysh Care against both course rubrics

**The first section ("Final check, 12 December 2026") is the current status.** Every section after it is history:
the audit of 11 December 2026 morning (commit `44f233d`) and its evening update (`47e9c4b`), kept so the changes
can be followed. Where they disagree with the final check (for example "localhost only → 0", "wireframes ❌",
"41 tests"), the final check is right.

## Final check, 12 December 2026 (commit `0c6c8a2`, PR #2)

Status key: ✅ Done · ⚠️ Partly · ❌ Missing · ❓ Cannot be checked from here (team, instructor or oral).

**Update after the fixes (12 December 2026, commits `28d6285` … this file).** At the team's request, after the check:
product **Hide** and user **Deactivate** now ask for confirmation (`28d6285`, end-to-end test `2f0aa21`), so TC-47
passes and NFR-022 is met; TC-59 was run in the Neon console (Partial, see below); the test report, poster,
`docs/TRACEABILITY.md` and README now show the real figures (`cc916c0`, `878966c`, `7bd7f24`, `7f1da7a`); the README
explains how to keep the live site awake for the exam. Drafts of SD-02, SD-11, SD-12, PKG-01, PAT-01…03 and OBJ-01
for this build are in `docs/diagrams/` (generator `build_drafts.py`) but are **not committed**: Thomas reviews and
commits them from his own account. The rows below are updated where these changes alter them.

**Update, 12 December 2026 (after PR #2 was merged).** PR #2 was merged into `main` (merge commit `232a7e6`, CI
success). Railway now deploys **`main`** (Wait for CI on); the live `/api/health` reported `232a7e6` and then
`78a5945`. The Skin Care loading screen plays the girl's 3D animation instead of the old video clip (`a74427f`; model
1,014,660 → 774,240 bytes, Draco; no shadow pass and plain transparency for the clear parts so it shares the GPU with
the product wheel; the still image stays for reduced motion and when WebGL is missing). Since 13 Dec it plays a 221 KB
animated WebP rendered from that model instead (`34dbb74`): live, she only started to move as the screen left, about 4 s
in; the clip moves from about 0.9 s on desktop and the wheel is ready about a second sooner. A keyboard-only Playwright walk
(`tests/e2e/keyboard.spec.ts`, `5ef24bd`, one test per page since the next commit) now covers the 24 key pages of all roles and the skin care product view; it
found the shop search field without a focus ring, fixed in `4c20b3b`. Automated tests: **90** (49 Vitest + 41
Playwright tests, plus 3 log-in setup steps; the keyboard walk is one test per page). The team's remaining items are in one ordered list for the lab,
`docs/team/LAB-CHECKLIST.md`, with the tester sheet, the TC-58 script and form, the test-run video script and the
narration plan; `scripts/manual-test-prep.ts` sets up the cases that need a database change (local only).

**How this check was done.** Git, CI and the live site were checked on 12 Dec 2026. The live site was only
read as a guest (GET requests, no log-in, no data written). Every test that writes data ran on a local copy
(embedded PostgreSQL, `npm run dev` on port 3000, a production build on port 3001). Nothing in the app was changed
during this check; the only repository change is this file.

### State of the repository and the live site

| Check | Result |
|---|---|
| Uncommitted or unpushed changes | None: `git status` clean, local `feature/storefront` = GitHub `feature/storefront` = `0c6c8a2` |
| CI on `0c6c8a2` | GitHub Actions `check`: **success** (typecheck, lint, 49 Vitest tests, build, 15 Playwright flows; 16 after `2f0aa21`) |
| Live version | <https://aysh-care2-production.up.railway.app/api/health> → `{"status":"ok","database":"ok","jobs":"running","version":"0c6c8a2"}` |
| PR #2 | Open, `mergeable: true`, `mergeable_state: clean`, 62 commits, base `main` |
| Railway App Sleeping | On. After the site had been idle, the first request on 11 Dec 2026 returned **HTTP 502 "Application failed to respond"** and the next one timed out after 30 s; a minute later it answered normally (`uptimeSeconds` 14, so the container had been restarted). Later cold starts answered without an error. See criterion 6. |

### Tests run in this check

| Case | Result | Where and how | Evidence |
|---|---|---|---|
| **TC-53** load, 200 customers + 10 admins | ✅ **Pass** | Local production build (port 3001), 4 minutes, browsing pace (5–15 s between pages), 10 staff all logged in as **admin** as the case says. **3,365 page loads, 0 errors, 98.75 % within 3 s** (target 95 %); all 5,890 requests 0 errors. p95: medicine list 243 ms, product page 192 ms, search API 39 ms, staff order page 54 ms; the **home page p95 is 3.2 s** (just over 3 s). Not tested on Railway (the live site is kept read-only, and a load test would use up the trial credit). One earlier run in this check is invalid because the laptop went to sleep during it (requests waited about 62 minutes). | `var/manual-run/final-12dec/load53-browse.json` (local, not committed) |
| **TC-47** edit and soft-delete product | ✅ **Pass** (after the fix) | First run: Hide hid the product on the first click, with no confirmation (fail on NFR-022). Fixed in `28d6285`. Re-run through the admin screens in Chrome, locally: price edit saved; **Hide → Cancel** left the product in the shop; **Hide → OK** hid it (guest 404, not in search); past order OMS-2026-000001 still shows it. Product restored afterwards. | `var/manual-run/final-12dec/ui-47-48.json` (before), `ui-47-48-after-fix.json` and `TC-47-after-fix.png` (after); `tests/e2e/roles.spec.ts` "confirms before hiding a product or deactivating an account" |
| **TC-48** manage categories | ✅ **Pass** | On the Categories screen: add, rename, duplicate refused ("A category named … already exists."), non-empty delete refused after the confirmation ("contains products (7)"), empty category deleted after the confirmation. | same file |
| **TC-57** browsers and 360 px | ⚠️ **Partial** | Now also checked in **Mozilla Firefox 162** (installed copy): 7 of 7 key pages are exactly 360 px wide, no sideways scrolling. Chrome and Edge passed on 11 Dec. **Safari not tested** (needs a Mac or iPhone), and NFR-032 asks for the latest two versions of each browser; one version of each was tested. | `var/manual-run/final-12dec/tc57-firefox.json` and screenshots |
| **TC-58** first-time users | ❌ Not run | Needs three people who have never used the site, timed by a team member; a script cannot stand in for them. | — |
| **TC-59** backup and restore | ⚠️ **Partial** | Neon console (owner signed in, built-in browser; no connection string shown). History retention **6 hours** (Free plan). Branch `tc59-restore-check` created from production as at 11 Dec 23:00 Cairo time, ready in 0.32 s; the same read-only query on the branch and on production gave identical figures (users 5, orders 74, order items 148, products 33, payments 57, audit entries 44, latest order OMS-2026-000074). Branch deleted. Partial because the case assumes a **daily** backup and Neon keeps only 6 hours here, and nothing changed in the window, so no rollback of a change was shown. | `var/manual-run/final-12dec/tc59-neon.json` and two screenshots |

Other destructive actions checked in the code for NFR-022: customer order cancel (two-step box), prescription
reject (two-step), staff cancel (needs a reason), category delete (`window.confirm`), account removal (password)
all confirm first. Product Hide and user Deactivate did not; since `28d6285` they ask too (restoring and
activating do not need to).

Manual test totals after the fixes (62 cases): **59 pass, 2 partial (TC-57 Safari, TC-59 6-hour history), 0 fail,
1 not run (TC-58)**, so 61 of 62 run. All runs were done by script (Claude), not by a team member's hand; the
Tester column is left for Susanah to sign. The test report `docs/testing/AyshCare_Manual_Test_Report.pdf` (`cc916c0`)
now shows these figures, and its wrong note that Hide asked for confirmation is gone.

### Web Programming capstone, item by item

| # | Requirement | Status | Evidence |
|---|---|---|---|
| §1 | Realistic multi-user domain (data model, RBAC, async, tests, cloud) | ✅ | Online pharmacy, 3 roles, prescription review, live tracking, job queue, 90 automated tests, live on Railway |
| §1 | Not a toy app | ✅ (approval ❓) | Order state machine `server/domain/rules.ts`, prescription approve/reject with refund, stock observer, scheduled jobs |
| §1 | Live deployment, not localhost | ✅ | Live URL above, HTTPS |
| 2.1 | Component-based framework, state, routing, route guards | ✅ | Next.js 16 + React 19, `src/components/ui/kit.tsx`, TanStack Query, guards in `src/proxy.ts` and `src/components/site/guard.tsx` |
| 2.1 | Responsive 1440 / 768 / 375 px | ✅ | `tests/e2e/layout-a11y.spec.ts` checks 24 pages at 375 px in CI; TC-57 at 360 px in Chrome, Edge, Firefox; Safari on an iPhone checked by Judy on 13 Dec (all pages open and work) |
| 2.1 | WCAG 2.1 AA contrast | ✅ | axe scan (A + AA rules) of the same 24 pages in CI, 0 serious/critical |
| 2.1 | Keyboard navigation | ✅ | `tests/e2e/keyboard.spec.ts` (CI): on 24 pages of all roles, Tab alone reaches every visible control, each stop shows a focus outline, no keyboard trap, the skip link leads into the main content; the product view closes with Escape. Fix it found: `4c20b3b` |
| 2.1 | Dashboard with charts | ✅ | `/staff`: 3 Recharts charts + tables (`src/components/desk/dashboard.tsx`) |
| 2.1 | Server-side pagination | ✅ | Live: `GET /api/v1/products?page=2&pageSize=5` returns page 2 |
| 2.1 | Multi-criteria filtering | ✅ | Products (text, category, stock, Rx, price, sort), staff orders (status, dates, customer, payment) |
| 2.1 | Realtime form validation | ✅ | `src/lib/field-rules.ts`, `Field` in `kit.tsx`, `tests/ui/live-validation.test.tsx` |
| 2.2 | REST, status codes, `/api/v1`, central error handling | ✅ | Live: unknown route → 404 JSON error, anonymous `/api/v1/orders` → 401; `server/http/errors.ts` |
| 2.2 | bcrypt + JWT with refresh rotation, httpOnly cookies | ✅ | `server/lib/security.ts`, `server/services/session.service.ts` (rotation, reuse revokes the family) |
| 2.2 | 3 roles enforced in backend middleware | ✅ | `requireRole/requireStaff/requireAdmin` (`server/http/middleware.ts:36-47`); live anonymous `/api/v1/admin/users` → 401; 403 for the wrong role tested in `tests/api/auth.test.ts` and `tests/e2e/roles.spec.ts` |
| 2.2 | ≥ 3 advanced workflows | ✅ | WebSockets (Socket.IO), job queue (pg-boss, `"jobs":"running"` live), Cloudinary uploads (verified live 11 Dec). Payment is a simulated gateway |
| 2.3 | 6–8+ entities, 1:N and M:N | ✅ | 17 Prisma models; M:N through `order_items` and `cart_items` |
| 2.3 | FKs, validation, migrations, seed, indexes | ✅ | `prisma/migrations/…_init`, 8 CHECKs, `prisma/seed.ts`, 15 `@@index` (only one migration) |
| 2.4 | Injection prevention (ORM) | ✅ | Prisma only; injection test in `tests/api/shop.test.ts` |
| 2.4 | XSS | ✅ | React escaping, plain-text e-mails; live `Content-Security-Policy` header |
| 2.4 | Strict CORS | ✅ | Live: `Origin: https://evil.example` gets no `Access-Control-Allow-Origin`; CSRF Origin check |
| 2.4 | No secrets in Git | ✅ | `.env` never tracked; demo password fallback in `prisma/seed.ts` is public by design (README lists demo logins) |
| 2.4 | Rate limiting | ✅ | Live header `ratelimit-policy: "300-in-1min"`; log-in limiter 20 / 15 min |
| 2.4 | ≥ 15 automated tests (API + frontend flows) | ✅ | 49 Vitest + 41 Playwright, all passing locally and in CI |
| 2.4 | GitHub, commit history, feature branches, PRs | ✅ | 3 branches, PR #1 and PR #2 merged (`232a7e6`), CI on every PR |
| 2.4 | **Balanced contributions across all members** | ❌ | All 88 commits on `main` come from one account (`judymeloukk`). The README note explains it, but the rubric and the individual ±20 % use commit analytics. Steps to fix it with each member's real work: `docs/team/LAB-CHECKLIST.md` step 7 |
| 2.5 | Cloud hosting + managed DB | ✅ | Railway + Neon + Cloudinary |
| 2.5 | HTTPS | ✅ | Live: http → 301 to https; `strict-transport-security` header |
| 2.5 | CI/CD on push to **main** | ✅ | Railway deploys `main` after the GitHub Actions checks pass (switched 12 Dec 2026); `/api/health` showed the pushed commits `232a7e6` and `78a5945` |
| 2.5 | `/api/health` | ✅ | Live, reports database, job queue and version |
| 2.5 | README: live URL, architecture diagram, test logins for 3 roles | ✅ | `README.md`; all five members with student ID and GitHub account |
| M1 | SRS, ERD, OpenAPI, wireframes | ✅ | `docs/se/AyshCare_SRS_v2.2_Phase2.pdf`, `docs/diagrams/ERD-01-*`, `docs/openapi.yaml`, `docs/wireframes/AyshCare_Wireframes.pdf` |
| M2 | Repo, migrations, seed, RBAC, API, staging deploy | ✅ | As above |
| M3 | Full UI on live APIs, WebSockets, file storage, dashboard, live deploy | ✅ | As above |
| M4 | Hardened HTTPS deploy, test suite, final report, 20-min demo + defense | ⚠️ | Deploy, tests and `docs/report/AyshCare_Technical_Report.pdf` ✅; demo and defense ❓ (team) |
| M | 10 % late penalty per missed checkpoint | ❓ | Dates are not in the repo |
| §5 | Every member can explain any line | ❓ | Defense risk: large code base, much of it written with an AI assistant |
| §5 | Repo link, instructor added as collaborator | ⚠️ | Repo ✅; the four team members were invited on 13 Dec; the instructor is not a collaborator yet (needs their GitHub username or e-mail) |
| §5 | Live HTTPS URL | ✅ | Above |
| §5 | Demo credentials for Admin, Staff, User | ✅ | README §Demo accounts (Pharmacist = Staff, Customer = User) |
| §5 | Final PDF architectural report | ✅ | `docs/report/AyshCare_Technical_Report.pdf` |

**Web grade estimate (strict, out of 100):**

| Criterion | Max | Estimate | Why not full marks |
|---|---|---|---|
| 1. System Design & Documentation | 10 | **10** | Complete; README lists all five members with IDs and GitHub accounts |
| 2. Frontend Engineering & UI/UX | 15 | **14.5–15** | Keyboard walk tested in CI; Safari on iPhone checked by hand (13 Dec) |
| 3. Backend API & Database Depth | 20 | **19** | One migration only; little else to criticise |
| 4. Advanced Features & Complexity | 15 | **13** | 3 features verified live; payment is simulated |
| 5. Security & Role-Based Auth | 10 | **9** | Demo password fallback may be questioned |
| 6. Online Deployment & DevOps | 15 | **13.5** | Deploys from `main` after CI ✅; one cold-start 502 was seen after App Sleeping ("zero cold-start crashes"), so Serverless was switched off on 13 Dec and the service redeployed; it stays awake for the defense |
| 7. Testing, Git & Oral Defense | 15 | **10** | 90 tests ✅, but one Git author ("uneven contributions" band); defense not judged here. The web team has five members (Judy, Susanah, Thomas, Jumana, Marina; five approved by the instructor). README and report list all five with a five-way split; each member commits notes on their part through their own pull request before the defense (`docs/team/notes/`) |
| **Total** | **100** | **≈ 88** | Range about 83–92, before checkpoint penalties and the individual ±20 %. With step 7 of the lab checklist done (each member's own commits), criterion 7 rises to about 12–13: **≈ 90–91** |

### Software Engineering Phase 2, item by item

The SE sheet grades documents that must match the end system. The files that match this build are in this
repository under `docs/`. **The Phase-2 folder (`AyshCare-OMSW-Phase2/Phase-2/`) still holds the old Flask
versions** of the SRS (v2.1), ERD, class diagram V3, ARCH-01, IMPL-01, PKG-01, PAT-01…03, OBJ-01, the Phase-2
report `.docx` and the poster. Submit the `docs/` versions, or copy them over first.

| # | Item | Marks | Status | Evidence |
|---|---|---|---|---|
| H | Project title, group, names, IDs | — | ❓ | Filled in by hand |
| 1 | SRS (IEEE), matches end system, **Jira** | block | ⚠️ | `docs/se/AyshCare_SRS_v2.2_Phase2.docx/.pdf` matches this build. Jira OMSW: 95 Done, 9 In Progress, 7 To Do (live, 12 Dec 2026, after OMSW-32, OMSW-101 and OMSW-106 moved to Done). After the fixes: OMSW-100 (TC-47) → Done, OMSW-112 (TC-59) → In Progress, so **96 Done, 9 In Progress, 6 To Do**; OMSW-31 and OMSW-36 stay In Progress because TC-58, TC-57 Safari and TC-59 are not fully done. NFR-022 is now met |
| 1a | Functional requirements | – | ✅ | FR-001 … FR-091, traced in `docs/TRACEABILITY.md` |
| 1b | Non-functional requirements | – | ⚠️ | NFR-001 … NFR-035; NFR-021 not tested (TC-58), NFR-025 partly (TC-59: 6-hour history, not daily), NFR-032 Safari untested |
| 1c | Use-case diagram + descriptions | – | ✅ | UCD-02 (`docs/se/diagrams/`, Pharmacist and Admin as separate actors, SRS Figure 2a) + UCD-01 + UC-01…UC-20 in the SRS; §8.1–8.4 name the Pharmacist (13 Dec) |
| 1d | Activity diagrams | – | ✅ | AD-01…AD-11 and SM-01: every use case has an activity diagram (`docs/se/diagrams/COVERAGE.md`, SRS §9.4–9.11, 13 Dec) |
| 1e | Database spec (ERD, tables) | – | ✅ | `docs/diagrams/ERD-01-EntityRelationshipDiagram` (17 tables) + SRS v2.2 data section |
| 1f | Class diagram (updated) | – | ✅ | `docs/diagrams/ClassDiagram-V4` |
| 2 | Sequence diagrams incl. SSDs | 1 | ⚠️ | SD/SSD-01…12 in `Phase-2/stage2-sequence` plus SD/SSD-13…16 in `docs/se/diagrams/` (13 Dec): every use case has an SD and an SSD (SRS Table 11.1). Still open: SD-02 lacks refresh rotation, SD-11/12 lack Socket.IO and the job queue; drafts in `docs/diagrams/` (uncommitted, for Thomas) |
| 3 | System architecture with patterns | 1 | ✅ | `docs/diagrams/ARCH-01-SystemArchitecture` (layered MVC, adapters, jobs, deployment) |
| 4 | Implementation class diagram (MVC) | 2 | ✅ | `docs/diagrams/IMPL-01-ImplementationClassDiagram-MVC` |
| 5 | Front end for all functions (HTML, Bootstrap) | 0 / −1 | ✅ | Bootstrap 5.3 on every page (React/JSX, not plain HTML) |
| 6 | Implementation, ≥ 5 named modules, worked and tested | 3 | ✅ | MOD-01 … MOD-09 (README §Features), 90 automated tests |
| 7 | Test-case table + **manual** run + **video** | 2 | ⚠️ | `docs/testing/AyshCare_Manual_Test_Report.pdf`: all 62 cases with the template, 61 run (59 pass, 2 partial). But the runs were scripted, not done by hand; the Tester column is empty; the video `docs/video/AyshCare_Demo.mp4` is a system demo, not a recording of the test execution. Ready for the team: tester sheet, results file and test-run video script (`docs/team/`, lab checklist steps 2–3) |
| 8 | Discussion | 3 | ❓ | Oral |
| B1 | ≥ 2 design patterns | +2 | ✅ | Observer, Adapter, Repository, Unit of Work in code. PAT-01…03 still name `.py` files and SQLite; drafts for this build in `docs/diagrams/` (uncommitted) |
| B2 | Documentation + Object and Communication diagrams | +1 | ⚠️ | COM-01…05 ✅; OBJ-01 is still a Flask snapshot (`.py`); a draft from this build's database is in `docs/diagrams/` (uncommitted) |
| B3 | GitHub usage | +1 | ✅ | Branches, PRs, CI |
| B4 | Responsive design | +1 | ✅ | TC-57 in 3 browsers + CI layout test |
| B5 | Poster, printed | +1 | ⚠️ | `docs/poster/AyshCare_Poster_60x100.pdf` (60 × 100 cm) ready; counts once printed |

**SE grade estimate (strict, out of 20; the SRS block value of 8 is inferred as 20 − 12):**

| Item | Max | Estimate | Why |
|---|---|---|---|
| 1. SRS + Jira (FR, NFR, UCD, AD, DB, class) | 8 | **7.75** | Matches the build; every use case has an activity diagram (13 Dec); Jira shows real progress; NFR-022 now met; NFR-021/025/032 not fully tested. The SRS figures 2–8 for the Phase-2 diagrams are still "[ Insert figure ]" boxes |
| 2. Sequence diagrams incl. SSDs | 1 | **0.75** | Every use case now has an SD and an SSD; SD-02, SD-11, SD-12 updates drafted but not yet committed |
| 3. Architecture with patterns | 1 | **1** | ARCH-01 redrawn |
| 4. Implementation class diagram (MVC) | 2 | **2** | IMPL-01 redrawn |
| 5. Front end | 0 / −1 | **0** | Submitted |
| 6. Implementation, ≥ 5 modules | 3 | **3** | 9 modules, tested |
| 7. Test cases + manual run + video | 2 | **1.25** | Template and run ✅ (no fail left); not run by hand, no test-run video |
| 8. Discussion | 3 | **2 (assumed)** | Oral |
| **Base** | **20** | **≈ 17.75** | Range 15.75–18.75 depending on the discussion. After the lab checklist (hand run, test-run video, TC-58, diagrams committed): item 7 → 2, item 2 → 1, item 1 → about 8 (if TC-58 passes), so **≈ 19** |
| Bonus | +6 | **+4.5** | Patterns 2, docs/UML 0.5, GitHub 1, responsive 1; poster +1 once printed. After the lab: OBJ-01 committed (+0.5) and the poster printed (+1): **+6** |

### What can still change these numbers

All team steps, in order, with exact instructions: `docs/team/LAB-CHECKLIST.md`.

| Action | Who | Gain |
|---|---|---|
| Each member commits their own real work under their own GitHub account | Susanah, Thomas | Web 7 (+1–2) and protects the individual ±20 % |
| ~~Merge PR #2, switch Railway to `main`~~ done 12 Dec; open the site a few minutes before the defense | Judy | Web 6 (+1) |
| Repeat the manual cases by hand, sign the Tester column, record a test-run video | Susanah, Thomas | SE 7 (+1) |
| TC-58 with three first-time users | Susanah | SE 1b, Jira OMSW-36 |
| ~~Switch Railway Serverless off before the web defense~~ done 13 Dec; check it is still off before the SE exam (22 Dec) (README §Deployment) | Judy | Web 6 |
| Review and commit the drafts of SD-02, SD-11/12, PAT-01…03, OBJ-01, PKG-01 (`docs/diagrams/`) and copy them into the Phase-2 folder | Thomas | SE 2 (+0.25), B2 (+0.5) |
| Print the poster (`docs/poster/AyshCare_Poster_60x100.pdf`, 60 × 100 cm) | Judy, Susanah | SE bonus +1 |
| Export UCD-01, AD-01…03, the class diagram V1, SD-06 and SSD-06 from diagrams.net as PNG and insert them in the SRS boxes "[ Insert figure ]" (Figures 2–8), then export the PDF again | Thomas, Susanah | SE 1 (a grader reading the PDF sees empty boxes now) |

---

# History (11 December 2026)

> **Update (11 Dec 2026, deployment):** the app is live at <https://aysh-care2-production.up.railway.app> (Railway, Neon, Cloudinary). The deployment rows
> below (1.1, 1.3, 2.2d, 2.5a–e, M2–M4, 5.3) are updated with what was tested on the live site. The grade
> estimate is updated at the end of the remaining work.
> Sleep mode was also checked live: after 5 minutes without visitors the log shows "idle: no visitors for 5 min,
> job queue stopped and database pool closed"; the next request answered in 3.5 s and `/api/health` reported
> `"jobs":"running"` again.

## Status at the end of the remaining work (11 Dec 2026, evening, commit `47e9c4b`)

Everything below this section is the original audit from the morning of 11 Dec 2026, kept as it was so the
changes can be followed. Where the two disagree, **this section is current**.

Checks run on `47e9c4b` (11 Dec 2026): `npm run typecheck` passes; `npm run lint` gives 0 errors and the same
6 warnings; `npm test` gives **49 passed in 6 files**; `npm run build` passes; `npm run test:e2e` gives
**18 passed** (15 browser tests + 3 log-in setups) against a local copy. CI on GitHub runs all of these, Playwright
included.

### Web items that changed

| # | Was | Now | Evidence |
|---|---|---|---|
| 2.1b Responsive | ⚠️ | ✅ | `/staff/inventory` no longer widens the page at 375 px (`cf0be17`). Manual TC-57: 7 of 7 key pages fit at 360 px in Chrome and Edge. Firefox and Safari not checked (not installed). |
| 2.1c Accessibility | ⚠️ | ✅ (keyboard ⚠️) | axe scan (contrast, labels, ARIA) in the Playwright suite (`tests/e2e/layout-a11y.spec.ts`); the problems it found are fixed (`698f3ed`), and a duplicate field id on `/account` found by the manual run (`7627aa4`). The same sweep fails on any browser console error (`ce582ac`). axe does not test keyboard use; there is a skip link and visible focus styles, but no full keyboard walk-through has been done (**S**, team or code). |
| 2.1g Realtime validation | ⚠️ | ✅ | Fields are checked as the user types or leaves them (`6554bad`, `89dbfb7`; `Field` / `useSubmit` in `kit.tsx`, rules in `src/lib/field-rules.ts`, tested in `tests/ui/live-validation.test.tsx`). |
| 2.4f Automated tests | ⚠️ | ✅ | 49 Vitest tests + 15 Playwright flows (register, order with prescription and pharmacist approval, roles, layout and accessibility), Playwright config present, both run in CI (`0780f96`). |
| 2.4g Balanced Git history | ⚠️ | ⚠️ | Unchanged: all 66 commits come from one account. Only the team can fix this. |
| 2.5c CI/CD on push to main | ⚠️ | ⚠️ | Unchanged: Railway deploys `feature/storefront` after CI passes. After PR #2 is merged, set the Railway branch to `main`. |
| 2.5e README | ⚠️ | ✅ | Live URL, architecture diagram and demo logins for all three roles (`98e793a`). |
| M1 Wireframes | ❌ | ✅ | `docs/wireframes/AyshCare_Wireframes.pdf`, main screens for all three roles (`033e0d4`). SRS v2.2 and ERD-01 now describe this build (below). |
| M4 / 5.5 Final technical report | ❌ | ✅ | `docs/report/AyshCare_Technical_Report.pdf` (`79ef6a5`). |
| §6.5 `test:e2e` broken | — | Fixed | The suite exists and passes. |

New defect found and fixed: the load test for TC-53 showed that page renders shared one rate-limit bucket (the
server's own address), so under load pages answered HTTP 500. Each page render now counts against the visitor's
address (`bc9f37c`).

### SE items that changed

| # | Was | Now | Evidence |
|---|---|---|---|
| 1 SRS (IEEE) | ⚠️ | ✅ (Jira ⚠️) | `docs/se/AyshCare_SRS_v2.2_Phase2.docx` / `.pdf` (`41006f0`): this build's stack, interfaces and database, new FR-083 … FR-091 and NFR-034/035, traced in `docs/TRACEABILITY.md`. Jira: still all "To Do"; a status plan is waiting for the team's approval. |
| 1a / 1b FR, NFR | ⚠️ | ✅ | As above. |
| 1e ERD and tables | ⚠️ | ✅ | `docs/diagrams/ERD-01-EntityRelationshipDiagram` (17 tables, generated from `prisma/schema.prisma`). |
| 1f Class diagram | ⚠️ | ✅ | `docs/diagrams/ClassDiagram-V4` from the TypeScript code (`2e020d1`). |
| 2 Sequence diagrams | ⚠️ | ⚠️ | Unchanged: SD-02 (refresh rotation) and SD-11/12 (Socket.IO, job queue) still to be updated in the Phase-2 folder. |
| 3 Architecture | ⚠️ | ✅ | `docs/diagrams/ARCH-01-SystemArchitecture` redrawn for this build (layered MVC, adapters, jobs, deployment). PKG-01 in the Phase-2 folder still lists `.py` files. |
| 4 Implementation class diagram (MVC) | ⚠️ | ✅ | `docs/diagrams/IMPL-01-ImplementationClassDiagram-MVC` from the TypeScript files. |
| 7 Test cases, manual run, video | ⚠️ | ⚠️ (much better) | `docs/testing/AyshCare_Manual_Test_Report.pdf`: all 62 cases run on a local copy by scripted Chrome and marked as such: **56 pass, 4 partial (TC-47, 48, 53, 57), 0 fail, 2 not run (TC-58 needs real first-time users, TC-59 needs the Neon owner)**. The Tester column is blank for Susanah to repeat and sign. Video: `docs/video/AyshCare_Demo.mp4` (2:51, captions, narration script) is a demo of the system, not a recording of the test run. |
| B1 Design patterns | ✅ | ✅ | Unchanged; PAT-01 … PAT-03 in the Phase-2 folder still name `.py` files and SQLite. |
| B2 Docs + extra UML | ⚠️ | ⚠️ | Unchanged: OBJ-01 is still a Flask snapshot. |
| B4 Responsive | ⚠️ | ✅ | See 2.1b. |
| B5 Poster | ⚠️ | ⚠️ (ready to print) | `docs/poster/AyshCare_Poster_60x100.pdf` for this build (60 × 100 cm portrait, all six B5 parts, UCD-02, live-site QR code, test figures). Counts once printed. |

The updated SE files are in this repository under `docs/` (`docs/se`, `docs/diagrams`, `docs/testing`,
`docs/video`, `docs/poster`). They can be copied into the Phase-2 folder.

### Grade estimates now (strict)

**Web (100):**

| Criterion | Max | Morning | Now | Reason |
|---|---|---|---|---|
| 1. System Design & Documentation | 10 | 5 | **9** | SRS v2.2, ERD, OpenAPI, wireframes, technical report, README. |
| 2. Frontend Engineering & UI/UX | 15 | 11 | **14** | Overflow fixed, live validation, axe pass, console-error check. |
| 3. Backend API & Database Depth | 20 | 18 | **19** | As before, plus the rate-limit defect fixed. |
| 4. Advanced Features & Complexity | 15 | 10 | **13** | WebSockets, job queue and Cloudinary verified live; payment still simulated. |
| 5. Security & Role-Based Auth | 10 | 9 | **9** | Unchanged; demo password fallback still a possible question. |
| 6. Online Deployment & DevOps | 15 | 0 | **13** | Live HTTPS, managed DB, CI-gated deploys, health check; deploys from a feature branch until PR #2 is merged. |
| 7. Testing, Git & Oral Defense | 15 | 7 | **10** | 64 automated tests incl. Playwright in CI; Git is one author; the defense is not judged here. |
| **Total** | **100** | **≈ 60** | **≈ 87** | Range about 82–91 depending on Git balance and the defense, before late penalties and the individual ±20 %. |

**SE (20):**

| Item | Max | Morning | Now | Reason |
|---|---|---|---|---|
| 1. SRS + Jira, FR, NFR, UCD, AD, DB spec, class diagram | 8 (inferred) | 5 | **7** | Matches the build now; Jira shows no progress (7.5 if the Jira plan is applied). |
| 2. Sequence diagrams incl. SSDs | 1 | 0.75 | **0.75** | Unchanged. |
| 3. System architecture with patterns | 1 | 0.5 | **1** | ARCH-01 redrawn. |
| 4. Implementation class diagram (MVC) | 2 | 1 | **2** | IMPL-01 redrawn. |
| 5. Front end (HTML, Bootstrap) | 0 / −1 | 0 | **0** | Submitted. |
| 6. Implementation, ≥ 5 modules | 3 | 2.5 | **3** | 9 modules, tested, and the submitted design now matches. |
| 7. Test-case table + manual run + video | 2 | 0.5 | **1.5** | Full run documented honestly; needs Susanah's hand run/signature and a recording of the test execution for full marks. |
| 8. Discussion | 3 | 2 (assumed) | **2 (assumed)** | Oral. |
| **Base total** | **20** | **≈ 12.25** | **≈ 17.25** | Range 15.25–18.25 depending on the discussion. |
| Bonus (patterns 2, docs+UML 0.5, GitHub 1, responsive 1, poster 0 until printed) | +6 | +4.5 | **+4.5** | +1 more once the poster is printed. |

### What is left for the team

1. **Susanah:** repeat the manual cases by hand (live site or locally) and fill the Tester column; run TC-58 with
   three first-time users.
2. **Neon owner:** TC-59 backup and restore (branch from a past time in the Neon console).
3. **Thomas (OMSW-28):** a screen recording of test execution if the grader wants the test run itself on video;
   the demo video can be used for the system demo. A voice-over can be recorded from `docs/video/narration-script.md`.
4. **Judy (OMSW-29/30):** check Firefox and Safari (TC-57); print the 60 × 100 cm poster.
5. **Jira:** approve (or change) the status plan, then it can be applied.
6. Phase-2 folder: copy in the new files from `docs/`; update SD-02, SD-11/12, PKG-01, PAT-01…03 and OBJ-01.
7. **Git balance:** each member commits their own real work under their own account.
8. Add the instructor as a GitHub collaborator; merge PR #2 and switch Railway to `main`.
9. Prepare the defense: every member must be able to explain any part of the code.

---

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
