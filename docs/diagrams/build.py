"""
Builds the project diagrams from this code base (TypeScript build), as draw.io files and SVGs:

    python docs/diagrams/build.py

ARCH-01  system architecture (layers, process, external services, CI/CD)
ERD-01   entity-relationship diagram of the 17 PostgreSQL tables (prisma/schema.prisma)
CD-V4    class diagram of the domain classes (Prisma models, roles, enumerations)
IMPL-01  implementation class diagram (MVC): routers, services, repositories, adapters
More diagrams are added by writing another function that returns a Diagram and listing it in DIAGRAMS.
"""
from __future__ import annotations

import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from diagram_kit import Diagram  # noqa: E402

OUT = pathlib.Path(__file__).parent

NAVY = "#dfe7f5"
GREEN = "#e3f1e6"
AMBER = "#fbefd9"
GREY = "#eceff4"
PINK = "#f6e3ea"


def arch01() -> Diagram:
    d = Diagram("ARCH-01 System Architecture", 1480, 1000, "ARCH-01  System architecture: layered MVC in one Node.js process (Next.js + Express + Socket.IO)")

    # Client
    d.group("client", 20, 50, 300, 600, "Client: web browser")
    d.box("pages", 40, 85, 260, "Next.js pages (React 19)", [["Storefront: /, /medicine, /skin-care,", "  /product/[id], /cart, /checkout", "Customer: /account, /orders, /prescriptions", "Pharmacist desk: /staff/…", "Admin: /admin/…"]], stereotype="View")
    d.box("ui", 40, 215, 260, "UI components", [["kit.tsx: Field (live validation), Pager,", "  Alert, StatusBadge; Bootstrap 5 + Sass", "Charts: Recharts (each with a table view)", "Motion: GSAP, Lenis, three.js"]], stereotype="View")
    d.box("query", 40, 345, 260, "Data access in the browser", [["TanStack Query + fetch (lib/api.ts)", "httpOnly cookies, credentials: include", "No direct database access"]])
    d.box("sock_c", 40, 455, 260, "Socket.IO client (lib/live.ts)", [["order:status, order:created,", "prescription:pending, stock:low"]])
    d.notes.append((40, 560, 260, "Patterns: MVC / layered, Repository,\nAdapter, Observer (events, stock alerts),\nUnit of Work, State machine (SM-01)"))

    # Server process
    d.group("proc", 360, 50, 800, 760, "Railway container (Docker): one Node.js 24 process, server/index.ts", fill="#f3f6fb")
    d.box("next", 380, 85, 360, "Next.js 16 App Router", [["Server components render pages (SSR)", "proxy.ts: sends guests to /login?next=…", "Server pages read the API over loopback"]], stereotype="View")
    d.box("mw", 760, 85, 380, "Express 5 app: /api/v1 (server/app.ts)", [["helmet · CORS allowlist · Origin check (CSRF)", "rate limits (API, log-in) · cookie-parser", "requireAuth (JWT cookie) · requireRole(...)", "error handler: { error: { code, message } }"]], stereotype="Middleware")
    d.box("ctrl", 380, 215, 760, "Controllers (server/controllers)", [["auth.controller · catalog.controller · customer.controller · staff.controller · admin.controller", "parse and validate input (lib/validation.ts), call one service, shape the JSON response"]], stereotype="Controller")
    d.box("svc", 380, 330, 500, "Services: business logic, MOD-01 … MOD-09", [
        ["account · session (refresh rotation) · catalog · cart", "order · order-lifecycle (SM-01) · order-queries", "prescription · inventory · stock-alert (Observer)", "product-admin · user-admin · dashboard · audit", "notification (e-mail templates)"],
    ], stereotype="Model")
    d.box("dom", 900, 330, 240, "Domain", [["rules.ts: bill, delivery fee, state", "  machine, password policy, card checks", "errors.ts: typed AppError", "events.ts: in-process event bus"]], stereotype="Model")
    d.box("repo", 380, 500, 360, "Repositories + Unit of Work (db.ts)", [["product · user · settings repositories", "transaction(): commit, then after-commit", "  actions (events, e-mails)", "Prisma 7 client (parameterised queries)"]], stereotype="Model")
    d.box("adp", 760, 500, 380, "Adapters (Adapter pattern)", [["IPaymentGateway → SimulatedGateway", "INotificationService → OutboxNotifier | SmtpNotifier", "IFileStorage → LocalFileStorage | CloudinaryFileStorage", "AES-256-GCM encryption for prescriptions"]], stereotype="Adapter", h=160)
    d.box("rt", 380, 690, 360, "Realtime: Socket.IO (realtime/socket.ts)", [["Cookie-authenticated connections", "Rooms: user:<id>, staff", "Subscribes to the event bus"]])
    d.box("jobs", 760, 690, 380, "Background jobs: pg-boss (jobs/queue.ts)", [["send-email (retries)", "expiry-sweep 02:00 · low-stock-sweep 02:10", "daily-report 07:00 (Africa/Cairo)", "idle.ts: pauses jobs and pool when idle"]])

    # External
    d.group("ext", 1200, 50, 260, 760, "Managed services")
    d.box("pg", 1220, 85, 220, "PostgreSQL (Neon)", [["17 tables + pg-boss schema", "Prisma migrations, CHECK", "  constraints, demo seed", "Pooled URL for the app,", "  direct URL for migrations"]], stereotype="Database", title_fill=GREEN)
    d.box("cld", 1220, 470, 220, "Cloudinary", [["Product and category photos;", "  prescriptions (encrypted)"]], stereotype="File storage", title_fill=AMBER)
    d.box("mail", 1220, 560, 220, "E-mail", [["Outbox files (demo); SMTP"]], stereotype="Notifications", title_fill=AMBER)
    d.box("pay", 1220, 637, 220, "Card gateway", [["Simulated in test mode"]], stereotype="Payments", title_fill=AMBER)

    # CI/CD
    d.group("cicd", 20, 840, 1440, 140, "Delivery pipeline", fill="#f7f7f7", stroke="#9aa3b5")
    d.box("gh", 40, 875, 250, "GitHub repository", [["feature branches, pull requests"]], title_fill=GREY)
    d.box("ci", 340, 875, 420, "GitHub Actions CI (.github/workflows/ci.yml)", [["typecheck · lint · Vitest (unit, API, UI) on PostgreSQL 16", "build · Playwright e2e + axe in Chromium"]], title_fill=GREY)
    d.box("rw", 810, 875, 300, "Railway", [["Wait for CI, then Docker build", "migrate deploy + seed, health check"]], title_fill=GREY)
    d.box("live", 1160, 875, 280, "Live site (HTTPS)", [["aysh-care2-production", ".up.railway.app"]], title_fill=GREEN)

    d.edge("pages", "next", "page requests", kind="flow")
    d.edge("next", "mw", "", kind="flow")
    d.edge("query", "mw", "HTTPS JSON /api/v1", kind="flow", points=[(300, 380), (340, 380), (340, 198), (1110, 198), (1110, 180)])
    d.edge("sock_c", "rt", "WebSocket", kind="flow", points=[(300, 480), (330, 480), (330, 720), (380, 720)], label_pos=(327, 600, -90))
    d.edge("mw", "ctrl", "", kind="flow")
    d.edge("ctrl", "svc", "calls", kind="flow")
    d.edge("svc", "dom", "uses", kind="flow")
    d.edge("svc", "repo", "", kind="flow")
    d.edge("svc", "adp", "via interfaces", kind="dep")
    d.edge("svc", "rt", "events after commit", kind="dep", points=[(390, 444), (370, 444), (370, 745), (380, 745)], label_pos=(367, 600, -90))
    d.edge("svc", "jobs", "enqueue", kind="dep", points=[(750, 444), (750, 720), (760, 720)], label_pos=(747, 640, -90))
    d.edge("repo", "pg", "SQL over TLS", kind="flow", points=[(720, 500), (720, 470), (890, 470), (890, 310), (1180, 310), (1180, 135), (1220, 135)])
    d.edge("jobs", "pg", "queue tables", kind="flow", points=[(1140, 760), (1190, 760), (1190, 165), (1220, 165)])
    d.edge("adp", "cld", "", kind="flow", points=[(1140, 510), (1220, 510)])
    d.edge("adp", "mail", "", kind="flow", points=[(1140, 590), (1220, 590)])
    d.edge("adp", "pay", "", kind="flow", points=[(1140, 652), (1220, 652)])
    d.edge("gh", "ci", "push / PR", kind="flow")
    d.edge("ci", "rw", "checks", kind="flow")
    d.edge("rw", "live", "deploy", kind="flow")
    return d


TABLES: dict[str, tuple[float, float, list[str]]] = {
    # name: (x, y, columns)  PK = primary key, FK = foreign key, UQ = unique
    "users": (20, 60, ["PK user_id  int", "full_name  varchar(100)", "UQ email  varchar(120)", "password_hash  varchar(255)", "phone  varchar(20)?", "role  CUSTOMER|PHARMACIST|ADMIN", "is_active  bool", "failed_login_count  int", "locked_until  timestamptz?", "created_at  timestamptz"]),
    "auth_tokens": (20, 300, ["PK token_id  int", "FK user_id → users", "token_hash  varchar(255)", "token_type  EMAIL_VERIFICATION|", "  PASSWORD_RESET", "expires_at · used_at? · created_at"]),
    "refresh_tokens": (20, 445, ["PK refresh_id  int", "FK user_id → users", "UQ token_hash  varchar(255)", "family_id  varchar(64)", "expires_at · last_used_at", "revoked_at? · replaced_by?", "created_at"]),
    "addresses": (20, 605, ["PK address_id  int", "FK user_id → users", "street  varchar(150)", "city  varchar(60)", "phone  varchar(20)?", "is_default  bool"]),
    "carts": (330, 60, ["PK cart_id  int", "FK UQ user_id → users", "updated_at  timestamptz"]),
    "cart_items": (330, 165, ["PK cart_item_id  int", "FK cart_id → carts", "FK product_id → products", "quantity  int (1–10)", "UQ (cart_id, product_id)"]),
    "orders": (330, 330, ["PK order_id  int", "UQ order_number  OMS-YYYY-nnnnnn", "FK user_id → users", "order_date  timestamptz", "status  PENDING|AWAITING_RX|", "  CONFIRMED|SHIPPED|", "  DELIVERED|CANCELLED", "payment_method  CARD|", "  CASH_ON_DELIVERY", "shipping_address · shipping_phone?", "subtotal · delivery_fee ·", "  total_amount  decimal"]),
    "order_status_history": (330, 600, ["PK history_id  int", "FK order_id → orders", "status  order status", "FK changed_by → users?", "changed_at · note?"]),
    "order_items": (640, 330, ["PK order_item_id  int", "FK order_id → orders", "FK product_id → products", "quantity  int", "unit_price  decimal(10,2)"]),
    "payments": (640, 470, ["PK payment_id  int", "FK UQ order_id → orders", "amount  decimal(10,2)", "method  CARD|CASH_ON_DELIVERY", "status  PENDING|PAID|", "  FAILED|REFUNDED", "transaction_ref? · paid_at?"]),
    "prescriptions": (640, 640, ["PK prescription_id  int", "FK UQ order_id → orders", "FK user_id → users (owner)", "file_url · original_name? ·", "  content_type?", "status  PENDING|APPROVED|REJECTED", "FK reviewed_by → users?", "reviewed_at? · review_note?", "uploaded_at"]),
    "categories": (950, 60, ["PK category_id  int", "UQ name  varchar(80)", "description?  varchar(255)", "image_url?  varchar(255)"]),
    "products": (950, 180, ["PK product_id  int", "FK category_id → categories", "name  varchar(150)", "manufacturer?  varchar(100)", "description?  text", "price  decimal(10,2) > 0", "dosage_form?  varchar(40)", "requires_prescription  bool", "image_url?  varchar(255)", "is_active  bool"]),
    "inventory": (950, 410, ["PK inventory_id  int", "FK UQ product_id → products", "quantity_in_stock  int ≥ 0", "reorder_level  int", "expiry_date  date?", "updated_at"]),
    "stock_alerts": (950, 560, ["PK alert_id  int", "FK product_id → products", "qty_at_alert  int", "is_resolved  bool", "created_at · resolved_at?"]),
    "audit_logs": (1260, 60, ["PK log_id  int", "FK user_id → users?", "entity_type  PRODUCT|CATEGORY|", "  INVENTORY|USER|SETTINGS", "entity_id?  int", "action  varchar(40)", "old_value? · new_value?  text", "created_at"]),
    "settings": (1260, 250, ["PK setting_key  varchar(50)", "setting_value  varchar(100)", "description?", "updated_at", "delivery_fee · free_delivery_", "  threshold · default_reorder_", "  level · max_qty_per_product"]),
}


def erd01() -> Diagram:
    d = Diagram("ERD-01 Entity Relationship Diagram", 1530, 810, "ERD-01  Entity-relationship diagram: 17 PostgreSQL tables (prisma/schema.prisma)")
    for name, (x, y, cols) in TABLES.items():
        fill = GREEN if name in ("orders", "order_items", "payments", "prescriptions", "order_status_history") else AMBER if name in ("products", "categories", "inventory", "stock_alerts") else PINK if name in ("audit_logs", "settings") else NAVY
        d.box(name, x, y, 250, name, [cols], title_fill=fill)
    a = "assoc"
    d.edge("users", "auth_tokens", kind=a, src_mult="1", dst_mult="0..*")
    d.edge("users", "refresh_tokens", kind=a, src_mult="1", dst_mult="0..*", points=[(20, 190), (8, 190), (8, 505), (20, 505)])
    d.edge("users", "addresses", kind=a, src_mult="1", dst_mult="0..*", points=[(270, 205), (288, 205), (288, 660), (270, 660)])
    d.edge("users", "carts", kind=a, src_mult="1", dst_mult="0..1")
    d.edge("users", "orders", kind=a, src_mult="1", dst_mult="0..*", points=[(270, 170), (306, 170), (306, 420), (330, 420)])
    d.edge("users", "audit_logs", kind=a, src_mult="0..1", dst_mult="0..*", points=[(145, 60), (145, 46), (1385, 46), (1385, 60)])
    d.edge("carts", "cart_items", kind=a, src_mult="1", dst_mult="0..*")
    d.edge("cart_items", "products", kind=a, src_mult="0..*", dst_mult="1")
    d.edge("orders", "order_items", kind=a, src_mult="1", dst_mult="1..*")
    d.edge("order_items", "products", kind=a, src_mult="0..*", dst_mult="1", points=[(890, 360), (920, 360), (920, 300), (950, 300)])
    d.edge("orders", "payments", kind=a, src_mult="1", dst_mult="0..1", points=[(580, 482), (640, 482)])
    d.edge("orders", "prescriptions", kind=a, src_mult="1", dst_mult="0..1", points=[(580, 506), (612, 506), (612, 700), (640, 700)])
    d.edge("orders", "order_status_history", kind=a, src_mult="1", dst_mult="1..*")
    d.edge("categories", "products", kind=a, src_mult="1", dst_mult="0..*")
    d.edge("products", "inventory", kind=a, src_mult="1", dst_mult="1")
    d.edge("products", "stock_alerts", kind=a, src_mult="1", dst_mult="0..*", points=[(1200, 320), (1222, 320), (1222, 600), (1200, 600)])
    d.notes.append((1260, 410, 250, "Not drawn, to keep the lines readable:\nusers 1 — 0..* prescriptions (owner)\nusers 0..1 — 0..* prescriptions (reviewer)\nusers 0..1 — 0..* order_status_history\n  (changed_by)."))
    d.notes.append((1260, 510, 250, "CHECK constraints (migration):\nprice > 0 · quantity_in_stock ≥ 0 ·\nreorder_level ≥ 0 · cart quantity 1–10 ·\norder item quantity > 0 · payment > 0 ·\ntotal = subtotal + delivery_fee ·\nrejected prescription needs a note."))
    d.notes.append((1260, 625, 250, "pg-boss keeps its job tables in its own\nschema. Colours: accounts (blue),\norders (green), catalogue and stock\n(amber), audit and settings (pink)."))
    return d


def cd_v4() -> Diagram:
    d = Diagram("ClassDiagram-V4", 1810, 900, "CD-V4  Class diagram, version 4: domain classes of the TypeScript build (prisma/schema.prisma); behaviour is in the services of IMPL-01")
    E, S = "entity", "role"
    d.box("AuthToken", 20, 60, 230, "AuthToken", [["-tokenHash: string", "-tokenType: TokenType", "-expiresAt: Date", "-usedAt: Date?"], ["isValid() [AccountService]"]], stereotype=E)
    d.box("RefreshToken", 20, 200, 230, "RefreshToken", [["-tokenHash: string (SHA-256)", "-familyId: string", "-expiresAt: Date", "-lastUsedAt: Date", "-revokedAt: Date?", "-replacedBy: int?"], ["rotate(), revoke() [SessionService]"]], stereotype=E + " · NEW v2.2", title_fill=PINK)
    d.box("Address", 20, 390, 230, "Address", [["-street: string", "-city: string", "-phone: string?", "-isDefault: boolean"]], stereotype=E)
    d.box("User", 290, 60, 250, "User", [["-id: int", "-fullName: string", "-email: string {unique}", "-passwordHash: string (bcrypt)", "-phone: string?", "-role: Role", "-isActive: boolean", "-failedLoginCount: int", "-lockedUntil: Date?"], ["register(), authenticate() [AccountService]", "changePassword(), requestPasswordReset()", "removeAccount() [AccountService]"]], stereotype=E)
    d.box("Customer", 290, 320, 250, "Customer", [["placeOrder() [OrderService]", "customerCancel() [OrderLifecycle]", "manage cart and addresses"]], stereotype=S, title_fill=GREY)
    d.box("Pharmacist", 290, 430, 250, "Pharmacist", [["approve/rejectPrescription()", "advance(), staffCancel() [OrderLifecycle]", "restock() [InventoryService]", "dashboard summary()"]], stereotype=S + " · NEW v2.2", title_fill=PINK)
    d.box("Admin", 290, 555, 250, "Admin", [["products, categories [ProductAdminService]", "users, staff, settings [UserAdminService]", "audit log [recentAudit]"]], stereotype=S, title_fill=GREY)
    d.box("Cart", 600, 60, 250, "Cart", [["-updatedAt: Date"], ["lines(), bill(), count() [CartService]"]], stereotype=E)
    d.box("CartItem", 600, 170, 250, "CartItem", [["-quantity: int {1..10}"], ["addItem(), setQuantity(), remove()"]], stereotype=E)
    d.box("Order", 600, 290, 250, "Order", [["-orderNumber: string {unique}", "-orderDate: Date", "-status: OrderStatus", "-paymentMethod: PaymentMethod", "-shippingAddress: string", "-shippingPhone: string?", "-subtotal: decimal", "-deliveryFee: decimal", "-totalAmount: decimal"], ["canCancel(), allowedNext() [rules.ts]", "placeOrder() [OrderService]", "advance(), cancel() [OrderLifecycle]"]], stereotype=E, title_fill=GREEN)
    d.box("Payment", 600, 580, 250, "Payment", [["-amount: decimal", "-method: PaymentMethod", "-status: PaymentStatus", "-transactionRef: string?", "-paidAt: Date?"], ["authorize(), refund() [IPaymentGateway]"]], stereotype=E, title_fill=GREEN)
    d.box("Prescription", 600, 745, 250, "Prescription", [["-fileUrl: string (encrypted file)", "-originalName, contentType: string?", "-status: PrescriptionStatus", "-reviewedAt: Date? · reviewNote: string?"], ["approve(), reject(note) [OrderLifecycle]"]], stereotype=E, title_fill=GREEN)
    d.box("OrderItem", 910, 290, 250, "OrderItem", [["-quantity: int {> 0}", "-unitPrice: decimal (frozen)"]], stereotype=E, title_fill=GREEN)
    d.box("OrderStatusHistory", 910, 420, 250, "OrderStatusHistory", [["-status: OrderStatus", "-changedAt: Date", "-note: string?"]], stereotype=E, title_fill=GREEN)
    d.box("Category", 1220, 60, 250, "Category", [["-name: string {unique}", "-description, imageUrl: string?"], ["add, rename, delete [ProductAdminService]"]], stereotype=E, title_fill=AMBER)
    d.box("Product", 1220, 190, 250, "Product", [["-name: string", "-manufacturer: string?", "-description: string?", "-price: decimal {> 0}", "-dosageForm: string?", "-requiresPrescription: boolean", "-imageUrl: string?", "-isActive: boolean"], ["isSellable() [catalog.service]", "create(), update(), setActive()"]], stereotype=E, title_fill=AMBER)
    d.box("Inventory", 1220, 470, 250, "Inventory", [["-quantityInStock: int {>= 0}", "-reorderLevel: int", "-expiryDate: Date?"], ["reduceStock(), restoreStock(),", "restock() [InventoryService]"]], stereotype=E, title_fill=AMBER)
    d.box("StockAlert", 1220, 625, 250, "StockAlert", [["-qtyAtAlert: int", "-isResolved: boolean", "-resolvedAt: Date?"], ["onStockChanged() [StockAlertService]"]], stereotype=E, title_fill=AMBER)
    d.box("AuditLog", 1530, 60, 260, "AuditLog", [["-entityType: string", "-entityId: int?", "-action: string", "-oldValue, newValue: string? (JSON)", "-createdAt: Date"], ["recordAudit(), recentAudit()"]], stereotype=E, title_fill=PINK)
    d.box("Setting", 1530, 240, 260, "Setting", [["-key: string {id}", "-value: string", "-description: string?"], ["get(), getInt(), set() [SettingsRepository]"]], stereotype=E, title_fill=PINK)
    d.box("Enums", 1530, 380, 260, "Enumerations", [["Role: CUSTOMER | PHARMACIST | ADMIN", "TokenType: EMAIL_VERIFICATION |", "  PASSWORD_RESET", "OrderStatus: PENDING | AWAITING_RX |", "  CONFIRMED | SHIPPED | DELIVERED |", "  CANCELLED", "PaymentMethod: CARD | CASH_ON_DELIVERY", "PaymentStatus: PENDING | PAID |", "  FAILED | REFUNDED", "PrescriptionStatus: PENDING |", "  APPROVED | REJECTED"]], stereotype="enumeration", title_fill=GREY)

    a = "assoc"
    d.edge("User", "AuthToken", kind=a, src_mult="1", dst_mult="0..*", points=[(290, 100), (250, 100)])
    d.edge("User", "RefreshToken", kind=a, src_mult="1", dst_mult="0..*", points=[(290, 230), (250, 230)])
    d.edge("User", "Address", kind=a, src_mult="1", dst_mult="0..*", points=[(290, 265), (270, 265), (270, 420), (250, 420)])
    d.edge("Customer", "User", kind="inherit")
    d.edge("Pharmacist", "User", kind="inherit", points=[(540, 460), (562, 460), (562, 250), (540, 250)])
    d.edge("Admin", "Pharmacist", kind="inherit")
    d.edge("User", "Cart", kind=a, src_mult="1", dst_mult="0..1", points=[(540, 90), (600, 90)])
    d.edge("User", "Order", kind=a, src_mult="1", dst_mult="0..*", points=[(540, 200), (582, 200), (582, 320), (600, 320)])
    d.edge("Cart", "CartItem", kind="compose", src_mult="1", dst_mult="0..*")
    d.edge("CartItem", "Product", kind=a, src_mult="0..*", dst_mult="1", points=[(850, 210), (1220, 210)])
    d.edge("Order", "OrderItem", kind="compose", src_mult="1", dst_mult="1..*", points=[(850, 320), (910, 320)])
    d.edge("OrderItem", "Product", kind=a, src_mult="0..*", dst_mult="1", points=[(1160, 320), (1220, 320)])
    d.edge("Order", "OrderStatusHistory", kind="compose", src_mult="1", dst_mult="1..*", points=[(850, 450), (910, 450)])
    d.edge("Order", "Payment", kind=a, src_mult="1", dst_mult="0..1")
    d.edge("Order", "Prescription", kind=a, src_mult="1", dst_mult="0..1", points=[(600, 480), (586, 480), (586, 775), (600, 775)])
    d.edge("Category", "Product", kind=a, src_mult="1", dst_mult="0..*")
    d.edge("Product", "Inventory", kind="compose", src_mult="1", dst_mult="1")
    d.edge("Product", "StockAlert", kind=a, src_mult="1", dst_mult="0..*", points=[(1470, 330), (1495, 330), (1495, 655), (1470, 655)])
    d.edge("User", "AuditLog", kind=a, src_mult="0..1", dst_mult="0..*", points=[(415, 60), (415, 44), (1660, 44), (1660, 60)])
    d.notes.append((910, 545, 250, "Customer, Pharmacist and Admin are roles of\nUser (User.role: Role), checked by\nrequireRole() on every API route. Admin\nhas every Pharmacist permission (FR-083)."))
    d.notes.append((910, 640, 250, "Entities are Prisma models (data only).\nThe operations in each box name the\nservice method that acts on it [Service];\nsee IMPL-01 for the services."))
    d.notes.append((910, 735, 250, "Not drawn, to keep the lines readable:\nUser 1 — 0..* Prescription (owner),\nUser 0..1 — 0..* Prescription (reviewer),\nUser 0..1 — 0..* OrderStatusHistory."))
    d.notes.append((1530, 600, 260, "Changes from V3: classes follow the\nTypeScript code; Sqlite repositories\nreplaced by Prisma (PostgreSQL);\nnew RefreshToken class and Pharmacist\nrole; Role enum gains PHARMACIST."))
    return d


def impl01() -> Diagram:
    d = Diagram("IMPL-01 Implementation Class Diagram (MVC)", 1900, 1100, "IMPL-01  Implementation class diagram (MVC): server/ of the TypeScript build; every operation is a real function")
    C, SV = "controller", "service"
    d.group("g_ctrl", 20, 44, 1860, 266, "Controller layer: Express routers under /api/v1 (server/controllers); each calls the services named in its box")
    d.box("mw", 40, 74, 1820, "http/middleware.ts", [["authenticate (JWT cookie)  ·  requireLogin  ·  requireCustomer  ·  requireStaff (PHARMACIST, ADMIN)  ·  requireAdmin  ·  originCheck (CSRF)  ·  apiLimiter 300/min  ·  authLimiter 20/15 min  ·  upload(field, maxBytes)  ·  paging()"]], stereotype="middleware", center=True)
    d.box("c_auth", 40, 150, 340, "authRouter  /auth", [["POST /register · /verify · /resend-verification", "POST /login · /refresh · /logout", "POST /forgot-password · /reset-password", "GET /reset-password/check · /me · /session"], ["uses: AccountService, SessionService"]], stereotype=C)
    d.box("c_cat", 400, 150, 320, "catalogRouter  /", [["GET /store · /categories · /categories/:id", "GET /products · /products/:id", "GET /products/featured · /products/skin-care"], ["guard: none (public)", "uses: CatalogService"]], stereotype=C)
    d.box("c_cust", 740, 150, 380, "customerRouter  /  {requireCustomer}", [["GET|POST /cart, /cart/items; PATCH|DELETE /cart/items/:id", "POST|GET /orders; GET /orders/:id", "POST /orders/:id/cancel; GET /orders/:id/prescription", "GET|PATCH /account/profile; POST /account/password", "/account/addresses (CRUD, default); /account/remove"], ["uses: CartService, OrderService, OrderQueries,", "  OrderLifecycle, AccountService, prescription"]], stereotype=C)
    d.box("c_staff", 1140, 150, 350, "staffRouter  /staff  {requireStaff}", [["GET /dashboard", "GET /orders · /orders/:id; POST .../status · .../cancel", "GET /prescriptions · /prescriptions/:id/file", "POST /orders/:id/prescription/approve · /reject", "GET /inventory; POST /inventory/:id/restock"], ["uses: DashboardService, OrderQueries,", "  OrderLifecycle, InventoryService, prescription"]], stereotype=C)
    d.box("c_admin", 1510, 150, 350, "adminRouter  /admin  {requireAdmin}", [["/products: GET, POST, PUT /:id, /:id/hide|restore", "/categories: GET, POST, PUT /:id, DELETE /:id", "/users: GET, GET /:id, POST, /:id/activate|deactivate", "GET|PUT /settings; GET /audit"], ["uses: ProductAdminService, UserAdminService,", "  CatalogService, recentAudit"]], stereotype=C)

    d.group("g_svc", 20, 326, 1860, 398, "Model layer: services (server/services), business logic for MOD-01 … MOD-09", fill="#f4f8f2")
    y1, y2 = 356, 574
    d.box("s_acc", 40, y1, 290, "AccountService", [["+createUser(input)", "+register(body)  +verifyEmail(token)", "+resendVerification(email)", "+authenticate(email, password): User", "+requestPasswordReset(email)", "+resetPassword(token, pw, confirm)", "+profile(id)  +updateProfile(id, body)", "+changePassword(id, body)", "+addresses / add / update / delete", "+removeAccount(id, password)"]], stereotype=SV + " · MOD-01")
    d.box("s_sess", 350, y1, 250, "SessionService", [["+issue(user): IssuedSession", "+rotate(raw): IssuedSession", "+revoke(raw)", "+revokeFamily(familyId)", "+revokeAllForUser(userId)"]], stereotype=SV + " · MOD-01 · NEW", title_fill=PINK)
    d.box("s_cat", 620, y1, 250, "CatalogService", [["+categories()  +category(id)", "+search(filters)  +featured(n)", "+skinCare()  +product(id)", "+deliveryTerms()  +stats()"]], stereotype=SV + " · MOD-02")
    d.box("s_cart", 890, y1, 250, "CartService", [["+lines(userId): CartLine[]", "+bill(lines): Bill", "+addItem(userId, productId, qty)", "+setQuantity(…)  +remove(…)", "+count(userId)  +view(userId)", "+maxQty()"]], stereotype=SV + " · MOD-03")
    d.box("s_ord", 1160, y1, 230, "OrderService", [["+placeOrder(userId, body, file?)", "  one transaction: stock, order,", "  payment, prescription, cart"]], stereotype=SV + " · MOD-04")
    d.box("s_oq", 1410, y1, 210, "OrderQueries", [["+forCustomer(id, page)", "+customerSummary(id)", "+search(filters)", "+detail(orderId, userId?)", "+pendingPrescriptions()", "+prescription(id)"]], stereotype=SV + " · MOD-05")
    d.box("s_dash", 1640, y1, 220, "DashboardService", [["+summary(days = 30)", "  totals and chart series"]], stereotype=SV + " · NEW", title_fill=PINK)
    d.box("s_life", 40, y2, 290, "OrderLifecycle  (state machine SM-01)", [["+approvePrescription(orderId, staffId)", "+rejectPrescription(orderId, staffId, why)", "+advance(orderId, staffId, target, note?)", "+staffCancel(orderId, staffId, why)", "+customerCancel(orderId, userId, why?)"]], stereotype=SV + " · MOD-05/06")
    d.box("s_inv", 350, y2, 250, "InventoryService", [["-observers: IStockObserver[]", "+reduceStock(uow, items, by)", "+restoreStock(uow, items, by)", "+restock(productId, qty, staffId)", "+overview(opts)"]], stereotype=SV + " · MOD-07")
    d.box("s_alert", 620, y2, 250, "StockAlertService", [["+onStockChanged(uow, productId)", "checkLowStock(uow, productId)"]], stereotype=SV + " · Observer")
    d.box("s_padm", 890, y2, 250, "ProductAdminService", [["+validate(body, creating)", "+create(body, file, adminId)", "+update(id, body, file, adminId)", "+setActive(id, active, adminId)", "+list(opts)  +get(id)", "+add/rename/deleteCategory(…)"]], stereotype=SV + " · MOD-07")
    d.box("s_uadm", 1160, y2, 230, "UserAdminService", [["+list(opts)  +details(id)", "+setActive(id, active, adminId)", "+createStaff(body, adminId)", "+settings()", "+updateSettings(body, adminId)"]], stereotype=SV + " · MOD-01/09")
    d.box("s_mod", 1410, y2, 450, "Function modules", [["prescription.service: readUpload(file), storePrescription(upload), loadPrescription(ref)", "notification.service: sendEmail(template, to, subject, data), deliver(job)", "audit.service: recordAudit(tx, …), recentAudit(page, size, entity?)"]], stereotype="module · MOD-06/08/09")

    d.group("g_data", 20, 740, 1860, 345, "Data access, domain, adapters and infrastructure", fill="#fbf7ee")
    d.box("r_prod", 40, 770, 260, "ProductRepository", [["-db: Tx", "+categories()  +category(id)", "+searchSellable(filters, today)", "+featured(today, n)  +skinCareLine()", "+findSellable(id, today)  +findById(id)"]], stereotype="repository")
    d.box("r_user", 40, 900, 260, "UserRepository", [["+byEmail(email)  +byId(id)", "+insert(data)  +update(id, data)", "+addToken(…)  +findToken(hash, type)", "+expireTokens(userId, type, now)"]], stereotype="repository")
    d.box("r_set", 320, 770, 230, "SettingsRepository", [["+get(key)  +getInt(key)", "+getPiastres(key)", "+all()  +set(key, value)"]], stereotype="repository")
    d.box("uow", 320, 870, 230, "db.ts  (Unit of Work)", [["db(): PrismaClient", "transaction(fn(uow)): commit, then", "  run uow.afterCommit actions", "Uow { tx, afterCommit(fn) }"]], stereotype="infrastructure")
    d.box("rules", 870, 770, 250, "domain/rules.ts", [["bill(lines, fee, threshold): Bill", "allowedNext(status)  canCancel(status)", "initialStatus(containsRx)", "luhnOk(number)  passwordProblems(pw)", "availability(qty, reorderLevel)", "formatOrderNumber(year, seq)"]], stereotype="domain")
    d.box("events", 570, 850, 250, "events.ts  TypedBus", [["order:status · order:created", "prescription:pending · stock:low", "emit() after commit; on() in socket.ts"]], stereotype="Observer")
    d.box("i_obs", 570, 770, 250, "IStockObserver", [["+onStockChanged(uow, productId)"]], stereotype="interface", italic=True, title_fill=GREY)
    d.box("i_pay", 870, 905, 250, "IPaymentGateway", [["+isTestMode: boolean", "+authorize(amount, card, ref)", "+refund(transactionRef, amount?)"]], stereotype="interface", italic=True, title_fill=GREY)
    d.box("a_sim", 870, 1005, 250, "SimulatedGateway", [["test-mode card authorisation"]], stereotype="adapter", title_fill=AMBER)
    d.box("i_note", 1140, 770, 240, "INotificationService", [["+send(email): boolean"]], stereotype="interface", italic=True, title_fill=GREY)
    d.box("a_out", 1140, 880, 115, "OutboxNotifier", [["var/outbox files"]], stereotype="adapter", title_fill=AMBER)
    d.box("a_smtp", 1265, 880, 115, "SmtpNotifier", [["nodemailer"]], stereotype="adapter", title_fill=AMBER)
    d.box("i_file", 1400, 770, 240, "IFileStorage", [["+save(bucket, data, ext): StoredFile", "+load(bucket, ref): Buffer"]], stereotype="interface", italic=True, title_fill=GREY)
    d.box("a_loc", 1400, 890, 115, "LocalFileStorage", [["var/ folder"]], stereotype="adapter", title_fill=AMBER)
    d.box("a_cld", 1525, 890, 115, "CloudinaryStorage", [["private for Rx"]], stereotype="adapter", title_fill=AMBER)
    d.box("rt", 1660, 770, 200, "realtime/socket.ts", [["cookie-authenticated handshake", "rooms user:<id>, staff", "forwards events to browsers"]], stereotype="realtime")
    d.box("jobs", 1660, 880, 200, "jobs/queue.ts  (pg-boss)", [["send-email (3 retries)", "expiry-sweep · low-stock-sweep", "daily-report"]], stereotype="jobs")

    d.edge("s_inv", "i_obs", "notifies 0..*", kind="dep", points=[(475, 686), (475, 748), (600, 748), (600, 770)], label_pos=(530, 744, 0))
    d.edge("s_alert", "i_obs", kind="realize", points=[(720, 647), (720, 770)])
    d.edge("a_sim", "i_pay", kind="realize")
    d.edge("a_out", "i_note", kind="realize")
    d.edge("a_smtp", "i_note", kind="realize")
    d.edge("a_loc", "i_file", kind="realize")
    d.edge("a_cld", "i_file", kind="realize")
    d.edge("s_alert", "events", "emits stock:low", kind="dep", points=[(850, 647), (850, 890), (820, 890)], label_pos=(846, 720, -90))
    d.edge("events", "rt", "socket.ts subscribes: on()", kind="dep", points=[(695, 932), (695, 1075), (1870, 1075), (1870, 810), (1860, 810)], label_pos=(1500, 1071, 0))
    d.notes.append((40, 1010, 510, "Arrows show the patterns: Observer (IStockObserver, event bus), Adapter (the\nthree interfaces and their implementations). Service → repository, rules and\nadapter calls follow the imports of each file; see docs/TRACEABILITY.md."))
    return d


DIAGRAMS = {
    "ARCH-01-SystemArchitecture": arch01,
    "ERD-01-EntityRelationshipDiagram": erd01,
    "ClassDiagram-V4": cd_v4,
    "IMPL-01-ImplementationClassDiagram-MVC": impl01,
}

if __name__ == "__main__":
    only = set(sys.argv[1:])
    for name, fn in DIAGRAMS.items():
        if only and name not in only:
            continue
        dia = fn()
        (OUT / f"{name}.drawio").write_text(dia.to_drawio(), encoding="utf-8", newline="\n")
        (OUT / f"{name}.svg").write_text(dia.to_svg(), encoding="utf-8", newline="\n")
        print("wrote", name)
