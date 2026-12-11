"""
Builds the project diagrams from this code base (TypeScript build), as draw.io files and SVGs:

    python docs/diagrams/build.py

ARCH-01  system architecture (layers, process, external services, CI/CD)
ERD-01   entity-relationship diagram of the 17 PostgreSQL tables (prisma/schema.prisma)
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


DIAGRAMS = {
    "ARCH-01-SystemArchitecture": arch01,
    "ERD-01-EntityRelationshipDiagram": erd01,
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
