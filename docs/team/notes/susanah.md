# Susanah: Database and automated tests

Notes on Susanah's part, prepared for the web defense (14 December 2026).

## My part

I own the database: the Prisma schema, the migration with its constraints and indexes, and the seed data. I also
own the automated tests and how CI runs them, the manual testing, and the test report. With Judy, I wrote the
requirements and the poster.

## How it works

1. The main tables and relations in `prisma/schema.prisma`, including the many-to-many through `order_items`.

   _Your explanation:_ The schema has 17 tables, named in snake_case to match our ERD:
   - `users`, with `addresses`, `auth_tokens` and `refresh_tokens`;
   - `categories` and `products`, with one `inventory` row per product and its `stock_alerts`;
   - `carts` and `cart_items`;
   - `orders`, with `order_items`, `order_status_history`, one `payments` row and one `prescriptions` row;
   - `audit_logs` and `settings`.

   An order has many products and a product appears in many orders, so this many-to-many goes through `order_items`.
   Each row holds the order, the product, the quantity and `unit_price`. The price is copied at checkout, so a later
   price change does not alter old orders. The cart works the same way through `cart_items`, with a unique
   `(cart_id, product_id)` so a product appears only once in a cart.

2. Two CHECK constraints in the migration and two indexes, and why each one is there.

   _Your explanation:_ Prisma cannot declare CHECK constraints, so we wrote eight of them by hand in the migration.
   Two of them:
   - `orders_total_matches`: `total_amount = subtotal + delivery_fee`. The database refuses an order whose total is
     wrong, even if the code had a bug.
   - `inventory_qty_non_negative`: `quantity_in_stock >= 0`. Stock can never go below zero, which is the last guard
     that stops two customers from both buying the last unit.

   Two indexes:
   - `orders(status, order_date)`: the pharmacist's queues list orders of one status sorted by date, and this index
     answers that without scanning every order.
   - `refresh_tokens(family_id)`: on log-out, or when a reused token is detected, we revoke every token of one family,
     and this index finds them at once.

3. What the API integration tests and the Playwright tests check, and how CI runs them.

   _Your explanation:_ Vitest runs 49 tests in 6 files:
   - The API tests (`tests/api/auth.test.ts`, `tests/api/shop.test.ts`) call the real Express app with supertest
     against a real PostgreSQL. They cover registration, log-in and roles (TC-07, TC-09), the lockout after 5
     failures (TC-10), refresh rotation and reuse (TC-12), the cart limits, a declined card that creates no order
     (TC-33), the prescription flow and its rejection with refund (TC-39), the step-by-step order states (TC-42), and
     two customers buying the last unit at the same moment (TC-60).
   - The unit tests check the pure business rules and the idle timeout.
   - The UI tests check components and live form validation.

   Playwright runs 41 end-to-end tests in a real browser: registration, the full order flow, the roles, keyboard-only
   use, and an accessibility check with axe (WCAG AA) on every page.

   In CI (`.github/workflows/ci.yml`), every push to `main` starts a PostgreSQL 16 service. Then CI runs the type
   check, lint, the Vitest tests, the build, and the Playwright tests. If any step fails, Railway does not deploy.

## What I checked on the live site

Tick each line you checked yourself (`- [x]`) and add a note if something looked wrong.

- [ ] The latest run on GitHub → Actions is green.
- [ ] `/api/v1/products?page=2&pageSize=5` returns page 2.
- [ ] The ERD in `docs/diagrams/` matches the tables in the schema.
- [ ] I can find a refresh-token test in `tests/api/auth.test.ts`.

## A question I expect, and my answer

_Question:_ The code already validates the data. Why add CHECK constraints in the database too?

_Answer:_ The code can have a bug, and data can be written by a script or by hand. The constraints are the last line
of defence: whatever writes to the database, an order with a wrong total, negative stock or a rejected prescription
with no reason is refused.
