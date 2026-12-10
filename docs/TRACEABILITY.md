# Traceability: SE Phase 2 diagrams → code

This build is the Node.js/Next.js version of the Phase-2 design. The diagrams are the ones in the Phase-2 folder of
the Flask repository (`Phase-2/DIAGRAM_INVENTORY.md`); this file shows where each element lives in this code base.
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

## Class diagram V3 (MVC + patterns)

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

## Sequence diagrams (SD-01 … SD-12, with their SSDs)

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

## Test cases

The automated tests are named after the Phase-2 test-case IDs: `tests/unit/rules.test.ts`,
`tests/api/auth.test.ts`, `tests/api/shop.test.ts`, `tests/ui/components.test.tsx`. Run them with `npm test`.
