# Poster content (Software Engineering, bonus B5)

The finished poster is `AyshCare_Poster_60x100.pdf`: 60 × 100 cm, portrait, one page. Print it at 100 % (no "fit
to page"). It is made from `poster.html` with:

    node scripts/html-to-pdf.mjs docs/poster/poster.html docs/poster/AyshCare_Poster_60x100.pdf

This file lists every text block and image on the poster, in order, so the poster can also be laid out by hand
(Canva, PowerPoint or Illustrator). The six parts the rubric asks for are marked **(B5)**.

The rubric item: "Professional Project Poster Design (including Project Overview, Problem Statement, System
Architecture, Technology Stack, Key Features, and System Screenshots). Printed Poster Submission is Required."

## Layout used

| Area | Content | Height on the poster |
|---|---|---|
| Header (dark navy band) | Kicker, title, tagline, QR code, team, supervisors | about 190 mm |
| Row 1, three columns | 1 Project Overview, 2 Problem Statement, 3 Technology Stack | about 140 mm |
| Row 2, two columns | 4 System Architecture, 5 Use Case Model | about 220 mm |
| Row 3 | 6 Key Features (six cards, 3 × 2) | about 105 mm |
| Row 4, two columns | 7 Design patterns and the order state machine | about 125 mm |
| Row 5 | 8 System Screenshots (four desktop, one phone) | about 95 mm |
| Bottom band (dark navy) | Four key figures | about 50 mm |
| Footer | Repository link and date of the figures | about 20 mm |

Colours: navy `#0b1b33`, blue `#3d6bc4`, light blue `#7ca4ec`, pale blue background `#f3f7ff`. Font: Arial.
Sizes: title 150 pt, section headings 38 pt, body 22.5 pt, captions 16.5 pt, key figures 56 pt.

## Header

- Kicker: SOFTWARE ENGINEERING · GROUP PROJECT PHASE II · GROUP F1
- Title: **Aysh Care** ("Care" in light blue)
- Tagline: An online pharmacy that sells prescription medicines only after a pharmacist approves the prescription.
  Modelled in UML, built as a full-stack web application, live on the internet.
- QR code: `qr-live-url.svg` (opens the live site), with "Try it live" and aysh-care2-production.up.railway.app
- Team: Thomas Fekry Fayez · Susanah El Kess Dawoud · Judy Melouk
- Supervisors: Dr. Heba Hamdy, Eng. Nada Mohsen. Egyptian Chinese University · 2026/2027

## 1 Project Overview (B5)

Aysh Care lets customers browse medicines, see live stock, order and pay online, and track every order as it moves.
Pharmacists verify prescriptions and process orders; an admin manages products, users and settings.

The project followed the full software engineering life cycle: requirements (SRS v2.2), UML models, design,
implementation, and testing against 62 written test cases.

## 2 Problem Statement (B5)

- Customers cannot see whether a medicine is in stock before travelling to the pharmacy.
- Prescription-only medicines must never be sold without a valid prescription.
- Pharmacists need one place to review prescriptions, process orders and keep stock above the reorder level.

## 3 Technology Stack (B5)

| Layer | Technology |
|---|---|
| Front end | Next.js 16, React 19, TypeScript, Bootstrap 5.3 |
| Back end | Express 5 REST API, Socket.IO, pg-boss job queue |
| Database | PostgreSQL with Prisma 7, 17 tables |
| Security | bcrypt, JWT with rotating refresh tokens, AES-256-GCM for prescription files |
| Testing | Vitest, Supertest, Playwright, axe accessibility scan |
| Delivery | GitHub Actions CI, Docker, Railway, Neon, Cloudinary |

## 4 System Architecture (B5)

- Image: `docs/diagrams/ARCH-01-SystemArchitecture.svg`
- Caption: Layered MVC: pages call the REST API; routers call services, which use repositories in one transaction.

## 5 Use Case Model

- Image: `docs/se/diagrams/UCD-02-Use-Case-Diagram-v2.2.svg`. The poster leaves out the diagram's own title lines.
- Caption: UCD-02: 4 actors, 20 use cases, 2 external systems (SRS v2.2).

## 6 Key Features (B5)

| Feature | Text |
|---|---|
| Browse and search | Categories, search with suggestions, filters and live stock on every medicine |
| Cart and checkout | Automatic bill with delivery fee; card (simulated gateway) or cash on delivery |
| Prescription check | Encrypted upload; the order waits until a pharmacist approves or rejects it |
| Live order tracking | Status changes appear at once; cancel with refund until the order ships |
| Pharmacy desk | Orders, prescriptions, inventory with low-stock alerts, and a dashboard |
| Roles and audit | Customer, pharmacist and admin roles; every stock and product change is logged |

## 7 Design Patterns and the Key Business Rule

| Pattern | Text |
|---|---|
| Observer | A stock change notifies the low-stock alert, e-mail and live staff message |
| Adapter | Payment, e-mail and file storage can be swapped without touching the services |
| Repository | Data access is kept apart from the business rules |

- Picture: the order state machine. It is drawn in `poster.html`; copy it from the HTML file or redraw it.
  - States: Pending, Waiting for prescription, Confirmed, Shipped, Delivered and Cancelled.
  - "pharmacist approves" leads from Waiting for prescription to Confirmed.
  - The red dashed lines are labelled "reject or cancel" and lead to Cancelled.
- Caption: Business rule BR-1: an order with a prescription medicine is confirmed only when a pharmacist approves it;
  a rejection cancels the order and refunds the card.

## 8 System Screenshots (B5)

The images are in `docs/report/img/`. They are screenshots of the live site with sample data.

| File | Caption |
|---|---|
| `home.jpg` | Home page |
| `product.jpg` | Medicine details with live stock |
| `staff-dashboard.jpg` | Pharmacy dashboard |
| `order-tracking.jpg` | Live order tracking |
| `m-home.jpg` (phone, 750 × 1624) | On a phone |

More screenshots in the same folder, if you want to swap any of these:

- `medicine.jpg`, `skin-care.jpg`, `orders.jpg`, `m-medicine.jpg`
- `staff-orders.jpg`, `staff-inventory.jpg`, `staff-prescriptions.jpg`
- `admin-products.jpg`, `admin-settings.jpg`

## Key figures (bottom band)

| Figure | Text | Source |
|---|---|---|
| 20 / 20 | use cases with an activity diagram and a sequence diagram | `docs/se/diagrams/COVERAGE.md`, SRS v2.2 Table 11.1 |
| 91 + 35 | functional and non-functional requirements traced to design, code and tests | SRS v2.2 §4, §5 and §13 |
| 59 / 62 | manual test cases passed; 0 failed, 2 partly passed, 1 still to run | `docs/testing/AyshCare_Manual_Test_Report.pdf` |
| 90 | automated tests run by CI on every change (49 unit and API, 41 browser) | `npm test`, `npx playwright test --list` |

Update "59 / 62" after the lab:

- **60 / 62** if TC-58 (three first-time users) passes.
- **61 / 62** if Safari is also checked (TC-57).

## Footer

github.com/judymeloukk/aysh-care2 · Test figures from the runs of 11–13 December 2026
