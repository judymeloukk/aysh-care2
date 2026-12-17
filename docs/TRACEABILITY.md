# Traceability: SE Phase 2 diagrams → code

This build is the Node.js/Next.js version of the Phase-2 design. The diagrams are the ones in the Phase-2 folder of
the Flask repository (`Phase-2/DIAGRAM_INVENTORY.md`), plus the diagrams redrawn for this build in `docs/diagrams/`
(ARCH-01, ERD-01, class diagram V4, IMPL-01; regenerate with `python docs/diagrams/build.py`). The requirements are
SRS v2.2 (`docs/se/AyshCare_SRS_v2.2_Phase2.pdf`). This file shows where each element lives in this code base.
Module numbers (MOD-01 … MOD-09), use cases (UC-xx), requirements (FR-/NFR-/BR-) and test cases (TC-xx) keep their
Phase-2 IDs and appear in code comments and test names, so `grep -r "SD-08"` (or any other ID) finds the code.

**What changed in the Node build, and why the diagrams still hold:**
- The **View** layer is now Next.js pages (React) instead of Jinja templates; they call the REST API only.
- The **Controller** layer is Express routers under `/api/v1` instead of Flask views; one router per area.
- The **Model** layer (services, repositories, domain rules) keeps the same class and method names in camelCase.
- `Sqlite*Repository` classes become Prisma on PostgreSQL. `ProductRepository`, `UserRepository` and
  `SettingsRepository` are explicit classes; the other aggregates (cart, order, prescription, inventory, audit) are
  queried with Prisma inside their service's Unit of Work (`server/db.ts`).
- New runtime pieces with no Flask equivalent: rotating refresh tokens (`refresh_tokens`), Socket.IO live updates and
  the pg-boss job queue. They extend SD-02, SD-11 and SD-12 without changing their message order.

## Documents for this build

| Document | File | What it covers |
|---|---|---|
| SRS v2.2 | `docs/se/AyshCare_SRS_v2.2_Phase2.docx` / `.pdf` | FR-001 … FR-091, NFR-001 … NFR-035; new §4.9 (FR-083 … FR-091), REFRESH_TOKENS, change log CHG-40 … CHG-48 |
| ARCH-01 System architecture | `docs/diagrams/ARCH-01-SystemArchitecture.drawio` / `.svg` | One Node process: Next.js pages + Express API + Socket.IO + pg-boss; Neon, Cloudinary, delivery pipeline |
| ERD-01 | `docs/diagrams/ERD-01-EntityRelationshipDiagram.drawio` / `.svg` | The 17 tables of `prisma/schema.prisma` (also embedded in SRS v2.2 §12) |
| Class diagram V4 | `docs/diagrams/ClassDiagram-V4.drawio` / `.svg` | Entity classes with attributes, service operations, roles, enumerations |
| IMPL-01 (redrawn) | `docs/diagrams/IMPL-01-ImplementationClassDiagram-MVC.drawio` / `.svg` | Routers (with routes and guards), 15 services, repositories, adapters and their interfaces |
| Manual test report | `docs/testing/AyshCare_Manual_Test_Report.pdf` | TC-01 … TC-62 run on this build, with screenshots |
| Technical report | `docs/report/AyshCare_Technical_Report.pdf` | Web capstone final report |
| Wireframes | `docs/wireframes/` | Customer, pharmacist and admin screens |
| Poster | `docs/poster/AyshCare_Poster_60x100.pdf` | SE poster, 60 × 100 cm, with the live URL; text and images listed in `docs/poster/POSTER-CONTENT.md` |

## Requirements added in SRS v2.2

| Requirement | Code | Tests |
|---|---|---|
| FR-083 Pharmacist role | `requireStaff` / `requireAdmin` in `server/http/middleware.ts`; `Role` enum in `prisma/schema.prisma` | `tests/api/auth.test.ts`, `tests/e2e/roles.spec.ts`; manual TC-09 |
| FR-084 Rotating refresh tokens | `server/services/session.service.ts` (rotation, reuse → family revoked), `refresh_tokens` table | `tests/api/auth.test.ts` (log-out); manual TC-12. Reuse detection has no automated test yet |
| FR-085 Live order status for customers | `server/realtime/socket.ts`, `server/events.ts`, `src/app/(site)/orders/[id]/order-tracker.tsx` | `tests/e2e/order-flow.spec.ts` |
| FR-086 Live staff notifications | `server/realtime/socket.ts` (`order:created`, `prescription:pending`, `stock:low`) | manual (shown in the demo video) |
| FR-087 Job queue and scheduled jobs | `server/jobs/queue.ts` (send-email with 3 retries, expiry sweep, low-stock sweep, daily report) | `tests/e2e/register.spec.ts`; manual TC-52 (failed send retried and delivered), TC-50 |
| FR-088 Cloud file storage | `server/adapters/file-storage.ts` (`IFileStorage`: local folder or Cloudinary), `server/services/prescription.service.ts` | `tests/api/shop.test.ts` (TC-30); manual TC-36, TC-37 |
| FR-089 Audit-log viewer | `/admin/audit`, `GET /admin/audit` | `tests/api/shop.test.ts` (TC-51); manual TC-51 |
| FR-090 Settings screen | `/admin/settings`, `GET/PUT /admin/settings`, `server/repositories/settings.repository.ts` | `tests/api/shop.test.ts` (TC-25); manual TC-25 |
| Pharmacist co-pilot: interactions, repeated ingredients, allergies, long-term conditions, same-medicine alternatives (added after Phase 2) | `server/domain/drug-knowledge.ts`, `server/services/copilot.service.ts`, `GET /api/v1/staff/orders/:id/copilot`, `PUT /api/v1/account/conditions`, `CopilotPanel` in `src/components/desk/order-detail.tsx` | `tests/api/copilot.test.ts` |
| AI prescription check (added after Phase 2) | `server/adapters/prescription-reviewer.ts` (`IPrescriptionReviewer`, `ClaudeReviewer`), `server/services/prescription-ai.service.ts`, `review-prescription` job in `server/jobs/queue.ts` | `tests/unit/ai-decide.test.ts`, `tests/api/ai-prescription.test.ts` |
| FR-091 Staff dashboard | `/staff`, `GET /staff/dashboard`, `server/services/dashboard.service.ts` | manual (shown in the demo video) |
| NFR-034 Live form validation | `Field` and `useSubmit` in `src/components/ui/kit.tsx`; rules in `src/lib/field-rules.ts` reuse `server/lib/validation.ts` and `server/domain/rules.ts` | `tests/ui/live-validation.test.tsx`, `tests/e2e/register.spec.ts` |
| NFR-035 Automated accessibility check | axe-core scan and 375 px check | `tests/e2e/layout-a11y.spec.ts` (runs in CI) |

## IMPL-01 Implementation class diagram (MVC)

| IMPL-01 class | File |
|---|---|
| AccountService | `server/services/account.service.ts` (+ `session.service.ts` for tokens) |
| CatalogService | `server/services/catalog.service.ts` |
| CartService | `server/services/cart.service.ts` |
| OrderService | `server/services/order.service.ts` (checkout, `placeOrder`) |
| OrderLifecycle | `server/services/order-lifecycle.service.ts` (status steps, cancel, prescription review, refunds) |
| OrderQueries | `server/services/order-queries.service.ts` |
| InventoryService | `server/services/inventory.service.ts` |
| StockAlertService, IStockObserver | `server/services/stock-alert.service.ts` |
| ProductAdminService | `server/services/product-admin.service.ts` |
| UserAdminService | `server/services/user-admin.service.ts` |
| ProductRepository | `server/repositories/product.repository.ts` |
| UserRepository | `server/repositories/user.repository.ts` |
| SettingsRepository | `server/repositories/settings.repository.ts` |
| IPaymentGateway, SimulatedGateway | `server/adapters/payment-gateway.ts` |
| OutboxNotifier, SmtpNotifier | `server/adapters/notifier.ts` |
| PrescriptionStore | `storePrescription` / `loadPrescription` in `server/services/prescription.service.ts` (AES-256-GCM, `server/lib/crypto.ts`) on `IFileStorage` |
| ProductImageStore | `ProductAdminService.image()` in `server/services/product-admin.service.ts` on `IFileStorage` (`server/adapters/file-storage.ts`: local or Cloudinary) |

### Admin and pharmacist routes from IMPL-01 (pages 2–3)

| IMPL-01 route | Page | API |
|---|---|---|
| admin_dashboard | `/admin`, `/staff` | `GET /staff/dashboard` |
| admin_orders, order detail | `/admin/orders`, `/admin/orders/[id]` (same pages as `/staff/orders…`) | `GET /staff/orders`, `GET /staff/orders/:id`, `POST …/status`, `POST …/cancel` |
| admin_prescriptions | `/admin/prescriptions`, `/staff/prescriptions` | `GET /staff/prescriptions`, `POST /staff/orders/:id/prescription/approve\|reject` |
| admin_inventory | `/admin/inventory`, `/staff/inventory` | `GET /staff/inventory`, `POST /staff/inventory/:id/restock` |
| admin products new / edit | `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit` | `/admin/products…` |
| categories | `/admin/categories` | `/admin/categories…` |
| users | `/admin/users`, `/admin/users/new`, `/admin/users/[id]` | `/admin/users…` |
| settings | `/admin/settings` | `GET/PUT /admin/settings` |
| audit | `/admin/audit` | `GET /admin/audit` |

## Class diagram V3 (MVC + patterns) and V4

Class diagram V4 (`docs/diagrams/ClassDiagram-V4.svg`) is V3 redrawn from the TypeScript code: the entity classes
are the Prisma models, the operations are the service methods, and Customer / Pharmacist / Admin are «role»
specialisations of User. The table below maps the V3 names.

| V3 class | Node build |
|---|---|
| **Views** | |
| LoginView, RegisterView | `src/app/(site)/(auth)/login`, `register` (+ `verify`, `forgot-password`, `reset-password`) |
| CatalogView | `src/app/(site)/medicine/page.tsx` (also `/category/[id]`, `/search`) |
| ProductDetailsView | `src/app/(site)/product/[id]/page.tsx` |
| CartView | `src/app/(site)/cart/` |
| CheckoutView | `src/app/(site)/checkout/` (+ `checkout/done/[id]`) |
| MyOrdersView | `src/app/(site)/orders/` (list, `[id]` live tracker, `[id]/invoice`) |
| PrescriptionReviewView | `src/components/desk/prescriptions.tsx`, `src/components/desk/order-detail.tsx` |
| AdminOrdersView | `src/components/desk/orders.tsx`, `order-detail.tsx` |
| InventoryView | `src/components/desk/inventory.tsx` |
| ProductFormView | `ProductForm` in `src/components/desk/products.tsx` |
| **Controllers** | |
| AuthController | `server/controllers/auth.controller.ts` |
| CatalogController | `server/controllers/catalog.controller.ts` |
| CartController, CheckoutController, OrderController | `server/controllers/customer.controller.ts` (`/cart…`, `/orders…`, `/account…`) |
| PrescriptionController | `server/controllers/staff.controller.ts` (review) and `customer.controller.ts` (own file) |
| InventoryController | `server/controllers/staff.controller.ts` (`/staff/inventory…`) |
| ProductController | `server/controllers/admin.controller.ts` (`/admin/products…`, `/admin/categories…`) |
| AuthGuard | `authenticate` / `requireRole` in `server/http/middleware.ts`; page guards in `src/proxy.ts` and `src/components/site/guard.tsx` |
| **Services and adapters** | |
| AccountService | `server/services/account.service.ts` |
| OrderService | `order.service.ts`, `order-lifecycle.service.ts`, `order-queries.service.ts` |
| PaymentService, CardPaymentGateway, IPaymentGateway | payment steps in `OrderService.placeOrder` and `OrderLifecycle` (refunds); gateway in `server/adapters/payment-gateway.ts` |
| PrescriptionService | `server/services/prescription.service.ts` (upload checks, encrypted storage); review in `OrderLifecycle` |
| InventoryService, StockAlertService, IStockObserver | `inventory.service.ts`, `stock-alert.service.ts` |
| AuditService | `server/services/audit.service.ts` (`recordAudit`, `recentAudit`) |
| EmailNotificationService, INotificationService | `server/services/notification.service.ts` (templates, `sendEmail`) and `server/adapters/notifier.ts`; queued through `server/jobs/queue.ts` |
| FileStorageService | `server/adapters/file-storage.ts` (`IFileStorage`, `LocalFileStorage`, `CloudinaryFileStorage`) |
| **Repositories** (`I…Repository` / `Sqlite…Repository`) | `ProductRepository`, `UserRepository`, `SettingsRepository` in `server/repositories/`; the rest are Prisma queries inside the services (see above) |
| **Domain model** (User, Customer, Admin, Address, AuthToken, Category, Product, Inventory, StockAlert, Cart, CartItem, Order, OrderItem, OrderStatusHistory, Payment, Prescription, AuditLog, Setting) | Prisma models in `prisma/schema.prisma`. Customer / Pharmacist / Admin are the `role` value on `User`. |

## ERD-01 → database tables

All 13 ERD tables exist with the same names (`prisma/schema.prisma`, migration `prisma/migrations/*_init`):
`users`, `addresses`, `carts`, `cart_items`, `orders`, `order_items`, `order_status_history`, `categories`,
`products`, `payments`, `inventory`, `stock_alerts`, `prescriptions`. The class diagrams' `AuthToken`, `AuditLog`
and `Setting` are the tables `auth_tokens`, `audit_logs` and `settings`. New in this build: `refresh_tokens`
(rotating sessions with reuse detection) and the `pgboss` schema created by the job queue. Business rules are also
enforced in the database with CHECK constraints (quantities, prices, stock never negative).

## Sequence diagrams (SD-01 … SD-16, with their SSDs)

| Diagram | Page | API | Code | Tests |
|---|---|---|---|---|
| SD-01 Registration | `/register`, `/verify` | `POST /auth/register`, `/auth/verify` | `AccountService.register`, `verifyEmail` | TC-01, TC-02, TC-03 |
| SD-02 Login and authentication | `/login` | `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/session` | `AccountService.authenticate`, `SessionService` | TC-07, TC-08, TC-09, TC-10, TC-12 |
| SD-03 Browse and search medicines | `/medicine` | `GET /products`, `/categories` | `CatalogService`, `ProductRepository.search` | TC-15, TC-18, TC-19, TC-61 |
| SD-04 View medicine details | `/product/[id]` | `GET /products/:id` | `CatalogService` | TC-16, TC-17 |
| SD-05 Add to cart and calculate bill | product page, `/cart` | `/cart`, `/cart/items…` | `CartService`, `bill()` in `server/domain/rules.ts` | TC-20, TC-22, TC-23, TC-24, TC-25 |
| SD-06 Place order and payment | `/checkout` | `POST /orders` | `OrderService.placeOrder`, `IPaymentGateway` | TC-26, TC-31, TC-32, TC-33, TC-60 |
| SD-07 Upload prescription | `/checkout` (file field) | `POST /orders` (multipart) | `readUpload`, `storePrescription` | TC-30, TC-36 |
| SD-08 Verify prescription | `/staff/prescriptions`, `/staff/orders/[id]` | `POST /staff/orders/:id/prescription/approve\|reject` | `OrderLifecycle` | TC-38, TC-39, TC-35, TC-40 |
| SD-09 Manage medicine | `/admin/products…`, `/admin/categories` | `/admin/products…`, `/admin/categories…` | `ProductAdminService` | TC-16/17 (hide), TC-51 |
| SD-10 Update stock | `/staff/inventory` | `POST /staff/inventory/:id/restock` | `InventoryService`, `StockAlertService` (Observer) | TC-49, TC-50, TC-51 |
| SD-11 Track order | `/orders/[id]` (live) | `GET /orders/:id`; Socket.IO `order:status` | `OrderQueries`, `server/realtime/socket.ts` | TC-42, TC-44, TC-37, TC-55 |
| SD-12 Order notifications | e-mails + desk toasts | Socket.IO `order:created`, `prescription:pending`, `stock:low` | `server/events.ts`, `notification.service.ts`, `jobs/queue.ts` | covered by the API tests that trigger them |
| SD-13 Reset password (UC-19) | `/forgot-password`, `/reset-password` | `POST /auth/forgot-password`, `GET /auth/reset-password/check`, `POST /auth/reset-password` | `AccountService.requestPasswordReset`, `checkResetToken`, `resetPassword`; `SessionService.revokeAllForUser` | TC-10 (SRS) |
| SD-14 Manage profile and addresses (UC-20) | `/account` | `/account/profile`, `/account/password`, `/account/addresses…` | `AccountService.updateProfile`, `changePassword`, `addAddress`, `updateAddress`, `setDefaultAddress`, `deleteAddress` | TC-04, TC-05, TC-06 |
| SD-15 Manage registered users (UC-12) | `/admin/users` | `GET /admin/users`, `/admin/users/:id`, `POST /admin/users/:id/activate\|deactivate` | `UserAdminService.list`, `details`, `setActive` | TC-12, TC-13, TC-14 |
| SD-16 Manage categories (UC-08 A4) | `/admin/categories` | `/admin/categories…` | `ProductAdminService.addCategory`, `renameCategory`, `deleteCategory` | TC-47 (SRS); `tests/e2e/roles.spec.ts` |

The diagrams added in December 2026 (AD-04 … AD-11, SD-13 … SD-16, SSD-13 … SSD-16, UCD-02) are in `docs/se/diagrams/`.
`docs/se/diagrams/COVERAGE.md` maps each use case UC-01 … UC-20 to its activity, sequence and system sequence diagrams.

## Other diagrams

| Diagram | Code |
|---|---|
| SM-01 Order state machine | `allowedNext`, `canCancel`, `initialStatus` in `server/domain/rules.ts`; enforced in `OrderLifecycle`; tested in `tests/unit/rules.test.ts` (TC-42) |
| AD-01 Place order and pay | `OrderService.placeOrder` (one transaction: revalidate → reserve stock → pay → order) |
| AD-02 Verify prescription and process order | `OrderLifecycle` approve / reject / status steps |
| AD-03 Cancel order | `OrderLifecycle.cancel` (stock returned, card refunded) |
| ARCH-01 / PKG-01 Architecture and packages | `server/index.ts` (one process: pages + API + Socket.IO + jobs); folders in the README "Project structure" |
| PAT-01 Observer | `IStockObserver`, `StockAlertService`, domain events in `server/events.ts` |
| PAT-02 Adapter | `IPaymentGateway`, `INotificationService`, `IFileStorage` in `server/adapters/` |
| PAT-03 Repository | `server/repositories/` |
| UCD-01 Use cases (3 actors) | Customer, Pharmacist, Admin roles; `requireRole` in `server/http/middleware.ts` |
| UCD-02 Use cases v2.2 (Pharmacist and Admin separate, FR-083) | `requireStaff` (Pharmacist or Admin) and `requireAdmin` in `server/http/middleware.ts` |
| AD-04 Register account | `AccountService.register`, `verifyEmail`, `resendVerification` |
| AD-05 Log in | `AccountService.authenticate` (lock after 5 failures, inactive account refused) |
| AD-06 Reset password | `AccountService.requestPasswordReset`, `checkResetToken`, `resetPassword` |
| AD-07 / AD-08 Manage products / categories | `ProductAdminService` |
| AD-09 Manage inventory | `InventoryService.restock`, `StockAlertService.onStockChanged` |
| AD-10 Manage registered users | `UserAdminService.list`, `details`, `setActive` |
| AD-11 Manage profile and addresses | `AccountService` profile, password and address methods |

## Test cases

The automated tests are named after the Phase-2 test-case IDs: `tests/unit/rules.test.ts`, `tests/unit/idle.test.ts`,
`tests/api/auth.test.ts`, `tests/api/shop.test.ts`, `tests/ui/components.test.tsx`, `tests/ui/live-validation.test.tsx`
(Vitest, `npm test`) and the browser flows in `tests/e2e/` (Playwright with an axe-core scan, `npm run test:e2e`).
Both run in CI on every push.

61 of the 62 manual test cases (TC-01 … TC-62) were run on this build: 59 pass, 2 partial, 0 fail. TC-57 is partial
because Safari was not checked; TC-59 because Neon keeps only 6 hours of history on the Free plan instead of a daily
backup. TC-58 needs three first-time users and is left for the team. The results, with screenshots, are in
`docs/testing/AyshCare_Manual_Test_Report.pdf`. The Tester column there is for the team's tester to repeat and sign.
