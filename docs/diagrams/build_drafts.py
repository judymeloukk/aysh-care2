"""
DRAFTS for review (Thomas): the Phase-2 design diagrams redrawn for the TypeScript build
(Next.js 16 + Express 5 + PostgreSQL/Prisma, JWT access + rotating refresh tokens, Socket.IO, pg-boss job queue).

    python docs/diagrams/build_drafts.py

SD-02   log in, refresh (token rotation), protected request, log out
SD-11   track an order live (Socket.IO) and cancel it
SD-12   order notifications: status change by staff, e-mail through the job queue, live update
PKG-01  package diagram of src/, server/, prisma/, tests/
PAT-01  Observer (IStockObserver + the domain event bus)
PAT-02  Adapter (payment gateway, e-mail, file storage)
PAT-03  Repository (UserRepository, ProductRepository, SettingsRepository over Prisma)
OBJ-01  object diagram: one card-paid prescription order waiting for review (values read from the local database)

Every name below is taken from the code (server/, src/); nothing is planned-only. The sequence diagrams use a small
renderer in this file; the class, package and object diagrams use diagram_kit.py.
"""
from __future__ import annotations

import html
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
INK = "#1f2d4d"
FONT = "Arial, Helvetica, sans-serif"


# ====================================================================== sequence renderer
class Seq:
    """Lifelines, messages and combined fragments -> SVG and draw.io (uses draw.io's UML lifeline and frame shapes)."""

    ROW = 24
    HEAD = 46

    def __init__(self, name: str, title: str, subtitle: str, parts: list[tuple[str, str, str]], col: int = 160, x0: int = 20):
        self.name, self.title, self.subtitle = name, title, subtitle
        self.parts = parts
        self.col, self.x0 = col, x0
        self.top = 60 + 14 * len(subtitle.split("\n"))
        self.y = self.top + self.HEAD + 18
        self.items: list[tuple] = []
        self.frames: list[list] = []  # open frames
        self.closed: list[tuple] = []
        self.notes: list[tuple[float, float, float, str]] = []

    def cx(self, pid: str) -> float:
        i = [p[0] for p in self.parts].index(pid)
        return self.x0 + i * self.col + self.col / 2

    @property
    def width(self) -> float:
        return self.x0 * 2 + len(self.parts) * self.col

    # --- building
    def msg(self, a: str, b: str, text: str, kind: str = "sync"):
        """kind: sync (solid, filled head), async (solid, open head), ret (dashed, open head)."""
        if a == b:
            self.items.append(("self", self.cx(a), self.y, text))
            self.y += self.ROW + 12
        else:
            self.items.append(("msg", self.cx(a), self.cx(b), self.y, text, kind))
            self.y += self.ROW

    def section(self, text: str):
        self.y += 6
        self.items.append(("section", self.y, text))
        self.y += 26

    def note(self, pid: str, text: str, w: float = 300, dx: float = 8):
        lines = text.split("\n")
        x = self.cx(pid) + dx
        self.items.append(("note", x, self.y - 4, w, lines))
        self.y += len(lines) * 13 + 12

    def frag(self, kind: str, guard: str, a: str, b: str):
        x1 = self.cx(a) - self.col / 2 + 6
        x2 = self.cx(b) + self.col / 2 - 6
        self.frames.append([kind, x1, x2, self.y, [(self.y, guard)]])
        self.y += 30

    def els(self, guard: str):
        self.y += 4
        self.frames[-1][4].append((self.y, guard))
        self.y += 22

    def end(self):
        kind, x1, x2, y0, ops = self.frames.pop()
        self.y += 4
        self.closed.append((kind, x1, x2, y0, self.y, ops))
        self.y += 10

    # --- output
    def _label_x(self, xa: float, xb: float, text: str):
        """Centre the label over its arrow; a label wider than the arrow starts at the arrow's left end instead."""
        est = len(text) * 5.3
        lo, hi = min(xa, xb), max(xa, xb)
        if est <= hi - lo - 10:
            return (xa + xb) / 2, "middle"
        if lo + 6 + est <= self.width - 6:
            return lo + 6, "start"
        return hi - 6, "end"

    def _bottom(self) -> float:
        return self.y + 16

    def to_svg(self) -> str:
        e = html.escape
        H = self._bottom() + 20
        out = [
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.width} {H}" width="{self.width}" height="{H}" font-family="{FONT}" font-size="10">',
            "<defs>",
            f'<marker id="fill" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{INK}"/></marker>',
            f'<marker id="open" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10" fill="none" stroke="{INK}" stroke-width="1.3"/></marker>',
            "</defs>",
            f'<rect width="{self.width}" height="{H}" fill="#fff"/>',
            f'<text x="16" y="26" font-size="17" font-weight="bold" fill="{INK}">{e(self.title)}</text>',
        ]
        for i, ln in enumerate(self.subtitle.split("\n")):
            out.append(f'<text x="16" y="{46 + i * 14}" font-size="11" fill="#3b4d73">{e(ln)}</text>')
        bottom = self._bottom()
        # sections first (bands behind everything)
        for it in self.items:
            if it[0] == "section":
                _, y, text = it
                out.append(f'<rect x="{self.x0 - 10}" y="{y}" width="{self.width - 2 * self.x0 + 20}" height="20" fill="#eef2f9"/>')
                out.append(f'<text x="{self.x0}" y="{y + 14}" font-size="11.5" font-weight="bold" fill="#3b4d73">{e(text)}</text>')
        for p in self.parts:
            cx = self.cx(p[0])
            w = self.col - 18
            out.append(f'<line x1="{cx}" y1="{self.top + self.HEAD}" x2="{cx}" y2="{bottom}" stroke="#8a9bbd" stroke-dasharray="5 4"/>')
            out.append(f'<rect x="{cx - w / 2}" y="{self.top}" width="{w}" height="{self.HEAD}" rx="3" fill="{NAVY}" stroke="{INK}" stroke-width="1.3"/>')
            if p[2]:
                out.append(f'<text x="{cx}" y="{self.top + 17}" text-anchor="middle" font-size="9" fill="#3b4d73">«{e(p[2])}»</text>')
            out.append(f'<text x="{cx}" y="{self.top + (33 if p[2] else 27)}" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#14203a">{e(p[1])}</text>')
        for kind, x1, x2, y0, y1, ops in self.closed:
            out.append(f'<rect x="{x1}" y="{y0}" width="{x2 - x1}" height="{y1 - y0}" fill="none" stroke="{INK}" stroke-width="1.1"/>')
            out.append(f'<path d="M{x1},{y0} h44 v12 l-6,6 h-38 z" fill="#fff" stroke="{INK}" stroke-width="1.1"/>')
            out.append(f'<text x="{x1 + 6}" y="{y0 + 13}" font-size="10" font-weight="bold" fill="{INK}">{e(kind)}</text>')
            for i, (gy, guard) in enumerate(ops):
                if i:
                    out.append(f'<line x1="{x1}" y1="{gy}" x2="{x2}" y2="{gy}" stroke="{INK}" stroke-dasharray="6 4"/>')
                out.append(f'<text x="{x1 + (52 if i == 0 else 8)}" y="{gy + 14}" font-size="10" font-style="italic" fill="#3b4d73">{e(guard)}</text>')
        for it in self.items:
            if it[0] == "msg":
                _, xa, xb, y, text, kind = it
                dash = ' stroke-dasharray="5 4"' if kind == "ret" else ""
                mk = "fill" if kind == "sync" else "open"
                out.append(f'<line x1="{xa}" y1="{y + 14}" x2="{xb}" y2="{y + 14}" stroke="{INK}" stroke-width="1.1"{dash} marker-end="url(#{mk})"/>')
                tx, anchor = self._label_x(xa, xb, text)
                out.append(f'<text x="{tx}" y="{y + 10}" text-anchor="{anchor}" font-size="10" fill="#14203a" paint-order="stroke" stroke="#fff" stroke-width="3">{e(text)}</text>')
            elif it[0] == "self":
                _, x, y, text = it
                out.append(f'<path d="M{x},{y + 10} h26 v14 h-26" fill="none" stroke="{INK}" stroke-width="1.1" marker-end="url(#fill)"/>')
                out.append(f'<text x="{x + 32}" y="{y + 21}" font-size="10" fill="#14203a" paint-order="stroke" stroke="#fff" stroke-width="3">{e(text)}</text>')
            elif it[0] == "note":
                _, x, y, w, lines = it
                h = len(lines) * 13 + 8
                out.append(f'<path d="M{x},{y} h{w - 8} l8,8 v{h - 8} h{-w} z" fill="#fffbe6" stroke="#b59b3a"/>')
                for i, ln in enumerate(lines):
                    out.append(f'<text x="{x + 6}" y="{y + 13 + i * 13}" font-size="9.5" fill="#4a4020">{e(ln)}</text>')
        out.append("</svg>")
        return "\n".join(out)

    def to_drawio(self) -> str:
        e = lambda s: html.escape(s, quote=True)
        bottom = self._bottom()
        cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
        cells.append(f'<mxCell id="title" value="{e(self.title)}" style="text;fontSize=17;fontStyle=1;fontColor={INK};" vertex="1" parent="1"><mxGeometry x="16" y="8" width="1200" height="26" as="geometry"/></mxCell>')
        sub = "<br>".join(html.escape(t) for t in self.subtitle.split("\n"))
        cells.append(f'<mxCell id="sub" value="{e(sub)}" style="text;html=1;fontSize=11;fontColor=#3b4d73;verticalAlign=top;" vertex="1" parent="1"><mxGeometry x="16" y="34" width="{self.width - 32}" height="{14 * len(self.subtitle.split(chr(10))) + 6}" as="geometry"/></mxCell>')
        n = 0
        for it in self.items:
            if it[0] == "section":
                n += 1
                _, y, text = it
                cells.append(f'<mxCell id="sec{n}" value="{e(text)}" style="rounded=0;whiteSpace=wrap;html=1;fillColor=#eef2f9;strokeColor=none;align=left;spacingLeft=10;fontStyle=1;fontColor=#3b4d73;" vertex="1" parent="1"><mxGeometry x="{self.x0 - 10}" y="{y}" width="{self.width - 2 * self.x0 + 20}" height="20" as="geometry"/></mxCell>')
        for i, p in enumerate(self.parts):
            cx = self.cx(p[0])
            w = self.col - 18
            label = (f"«{p[2]}»<br>" if p[2] else "") + f"<b>{e(p[1])}</b>"
            cells.append(
                f'<mxCell id="ll{i}" value="{e(label)}" style="shape=umlLifeline;perimeter=lifelinePerimeter;whiteSpace=wrap;html=1;container=0;collapsible=0;recursiveResize=0;outlineConnect=0;size={self.HEAD};fillColor={NAVY};strokeColor={INK};fontSize=10;" vertex="1" parent="1"><mxGeometry x="{cx - w / 2}" y="{self.top}" width="{w}" height="{bottom - self.top}" as="geometry"/></mxCell>'
            )
        for j, (kind, x1, x2, y0, y1, ops) in enumerate(self.closed):
            cells.append(f'<mxCell id="fr{j}" value="{e(kind)}" style="shape=umlFrame;whiteSpace=wrap;html=1;width=44;height=18;fillColor=none;strokeColor={INK};fontStyle=1;fontSize=10;" vertex="1" parent="1"><mxGeometry x="{x1}" y="{y0}" width="{x2 - x1}" height="{y1 - y0}" as="geometry"/></mxCell>')
            for k, (gy, guard) in enumerate(ops):
                if k:
                    cells.append(f'<mxCell id="fr{j}s{k}" style="endArrow=none;dashed=1;html=1;strokeColor={INK};" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="{x1}" y="{gy}" as="sourcePoint"/><mxPoint x="{x2}" y="{gy}" as="targetPoint"/></mxGeometry></mxCell>')
                cells.append(f'<mxCell id="fr{j}g{k}" value="{e(guard)}" style="text;html=1;fontSize=10;fontStyle=2;fontColor=#3b4d73;align=left;verticalAlign=top;" vertex="1" parent="1"><mxGeometry x="{x1 + (50 if k == 0 else 6)}" y="{gy}" width="{max(120, x2 - x1 - 60)}" height="18" as="geometry"/></mxCell>')
        for m, it in enumerate(self.items):
            if it[0] == "msg":
                _, xa, xb, y, text, kind = it
                style = {"sync": "endArrow=block;endFill=1;", "async": "endArrow=open;endFill=0;", "ret": "endArrow=open;endFill=0;dashed=1;"}[kind]
                cells.append(
                    f'<mxCell id="m{m}" value="{e(text)}" style="html=1;verticalAlign=bottom;fontSize=10;labelBackgroundColor=#ffffff;strokeColor={INK};{style}" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="{xa}" y="{y + 14}" as="sourcePoint"/><mxPoint x="{xb}" y="{y + 14}" as="targetPoint"/></mxGeometry></mxCell>'
                )
            elif it[0] == "self":
                _, x, y, text = it
                cells.append(
                    f'<mxCell id="m{m}" value="{e(text)}" style="html=1;align=left;spacingLeft=4;fontSize=10;edgeStyle=orthogonalEdgeStyle;rounded=0;endArrow=block;endFill=1;strokeColor={INK};labelBackgroundColor=#ffffff;" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="{x}" y="{y + 10}" as="sourcePoint"/><mxPoint x="{x}" y="{y + 24}" as="targetPoint"/><Array as="points"><mxPoint x="{x + 26}" y="{y + 10}"/><mxPoint x="{x + 26}" y="{y + 24}"/></Array></mxGeometry></mxCell>'
                )
            elif it[0] == "note":
                _, x, y, w, lines = it
                h = len(lines) * 13 + 8
                cells.append(f'<mxCell id="n{m}" value="{e("<br>".join(html.escape(t) for t in lines))}" style="shape=note;whiteSpace=wrap;html=1;size=8;fillColor=#fffbe6;strokeColor=#b59b3a;fontSize=9.5;align=left;spacingLeft=4;verticalAlign=top;" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
        W, H = int(self.width), int(bottom + 20)
        return (
            f'<mxfile host="aysh-care build_drafts" type="device"><diagram id="{e(self.name)}" name="{e(self.name)}">'
            f'<mxGraphModel dx="{W}" dy="{H}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="{W}" pageHeight="{H}" math="0" shadow="0">'
            f"<root>{''.join(cells)}</root></mxGraphModel></diagram></mxfile>"
        )


# ====================================================================== SD-02
def sd02() -> Seq:
    s = Seq(
        "SD-02 Login and Authentication",
        "SD-02  Log in, stay logged in (refresh-token rotation) and log out  (design sequence diagram, TypeScript build)",
        "UC-02, UC-19. FR-007 … FR-014, FR-077; NFR-009, NFR-011, NFR-012, NFR-015. Tests: TC-07 … TC-14 (tests/api/auth.test.ts, tests/e2e/roles.spec.ts).\n"
        "Access token: JWT, 15 min, httpOnly cookie ac_at (SameSite=Lax). Refresh token: random, stored only as SHA-256 hash, 7-day family, cookie ac_rt (SameSite=Strict).",
        [
            ("u", "User (any role)", "actor"),
            ("page", "LoginPage / any page", "boundary · Next.js"),
            ("mw", "http/middleware.ts", "control"),
            ("auth", "authRouter /api/v1/auth", "control"),
            ("acc", "AccountService", "service"),
            ("repo", "UserRepository", "repository"),
            ("sess", "SessionService", "service"),
            ("db", "PostgreSQL (Prisma)", "database"),
            ("mail", "notification.service", "service"),
        ],
        col=168,
    )
    s.section("A. Log in")
    s.msg("u", "page", "submit(email, password)")
    s.msg("page", "mw", "POST /auth/login {email, password}")
    s.msg("mw", "mw", "originCheck (CSRF) · authLimiter 20 / 15 min")
    s.msg("mw", "auth", "next()")
    s.msg("auth", "acc", "authenticate(email, password)")
    s.msg("acc", "repo", "byEmail(email)")
    s.msg("repo", "acc", "user | null", "ret")
    s.frag("alt", "[no account]", "page", "mail")
    s.msg("acc", "page", "InvalidCredentials → 401 \"Invalid e-mail or password\"", "ret")
    s.els("[lockedUntil > now]")
    s.msg("acc", "page", "AccountUnavailable → 403 \"locked … try again after hh:mm\"", "ret")
    s.els("[bcrypt.compare(password, hash) fails]")
    s.msg("acc", "db", "user.update(failedLoginCount += 1)  (atomic)")
    s.frag("opt", "[failedLoginCount reaches 5 (FR-011)]", "acc", "mail")
    s.msg("acc", "repo", "update(lockedUntil = now + 15 min, failedLoginCount = 0)")
    s.msg("acc", "mail", "sendEmail(\"locked\", email, …)  → job queue (SD-12)", "async")
    s.end()
    s.msg("acc", "page", "InvalidCredentials → 401", "ret")
    s.els("[not active: unverified or deactivated]")
    s.msg("acc", "page", "AccountUnavailable → 403 with the reason", "ret")
    s.els("[credentials valid]")
    s.msg("acc", "repo", "update(failedLoginCount = 0, lockedUntil = null)")
    s.msg("acc", "auth", "user", "ret")
    s.msg("auth", "sess", "issue(user)")
    s.msg("sess", "db", "refreshToken.create(tokenHash = SHA-256(raw), new familyId, expiresAt = now + 7 d)")
    s.msg("sess", "sess", "signAccessToken({sub, role, name})  JWT, 15 min")
    s.msg("sess", "auth", "{accessToken, refreshToken (raw), user}", "ret")
    s.msg("auth", "page", "200 {user, redirectTo} + Set-Cookie ac_at, ac_rt (httpOnly)", "ret")
    s.msg("page", "u", "go to /medicine (CUSTOMER), /staff (PHARMACIST) or /admin (ADMIN)  (FR-009)", "ret")
    s.end()

    s.section("B. Every later request to the API (FR-010, NFR-012)")
    s.msg("page", "mw", "GET|POST /api/v1/…  (cookie ac_at)")
    s.msg("mw", "mw", "authenticate: verifyAccessToken(ac_at) → req.user")
    s.frag("alt", "[no valid access token]", "page", "auth")
    s.msg("mw", "page", "401 UNAUTHENTICATED  → page calls POST /auth/refresh (part C), then repeats", "ret")
    s.els("[role not allowed by requireCustomer / requireStaff / requireAdmin]")
    s.msg("mw", "page", "403 FORBIDDEN", "ret")
    s.els("[allowed]")
    s.msg("mw", "auth", "router handler runs (any router; auth shown)")
    s.end()

    s.section("C. Refresh: rotate the refresh token (POST /auth/refresh, also inside GET /auth/session)")
    s.msg("page", "auth", "POST /auth/refresh  (cookie ac_rt)")
    s.msg("auth", "sess", "rotate(raw)")
    s.msg("sess", "db", "refreshToken.findUnique(tokenHash = SHA-256(raw)) incl. user")
    s.frag("alt", "[not found]", "page", "db")
    s.msg("sess", "page", "Unauthenticated → 401, cookies cleared", "ret")
    s.els("[revokedAt set: an old token is replayed (theft)]")
    s.msg("sess", "db", "revokeFamily(familyId)  every token of the family")
    s.msg("sess", "page", "401 \"Your session ended. Log in again.\"", "ret")
    s.els("[unused > 30 min (FR-013), family expired, or user deactivated]")
    s.msg("sess", "db", "revokeFamily(familyId)")
    s.msg("sess", "page", "401 \"You were logged out after 30 minutes of inactivity.\"", "ret")
    s.els("[valid]")
    s.msg("sess", "db", "refreshToken.create(new hash, same familyId)")
    s.msg("sess", "db", "updateMany(id, revokedAt = null → revokedAt = now, replacedBy)")
    s.frag("alt", "[count ≠ 1: a parallel refresh won]", "sess", "db")
    s.msg("sess", "db", "revokeFamily(familyId) → 401")
    s.end()
    s.msg("sess", "auth", "new {accessToken, refreshToken}", "ret")
    s.msg("auth", "page", "200 {user} + new Set-Cookie ac_at, ac_rt", "ret")
    s.end()

    s.section("D. Log out (FR-014)")
    s.msg("u", "page", "Log out")
    s.msg("page", "auth", "POST /auth/logout  (cookie ac_rt)")
    s.msg("auth", "sess", "revoke(raw)")
    s.msg("sess", "db", "revokeFamily(familyId)")
    s.msg("auth", "page", "204, cookies cleared", "ret")
    s.msg("page", "u", "home page", "ret")
    s.note("acc", "Password change, reset, deactivation and account removal call\nSessionService.revokeAllForUser(userId): every session of the user ends.", w=440)
    return s


# ====================================================================== SD-11
def sd11() -> Seq:
    s = Seq(
        "SD-11 Track Order",
        "SD-11  Track an order live and cancel it  (design sequence diagram, TypeScript build)",
        "UC-07 extended by UC-16. FR-047, FR-051, FR-061, FR-062, FR-063, FR-071; BR-2; NFR-013, NFR-023.\n"
        "Tests: TC-35, TC-43, TC-44, TC-55 (tests/api/shop.test.ts, tests/e2e/order-flow.spec.ts).",
        [
            ("c", "Customer", "actor"),
            ("page", "OrderTracker /orders/[id]", "boundary · Next.js"),
            ("io", "Socket.IO server", "realtime · socket.ts"),
            ("ctrl", "customerRouter", "control · requireCustomer"),
            ("q", "OrderQueries", "service"),
            ("life", "OrderLifecycle", "service"),
            ("inv", "InventoryService", "service"),
            ("pay", "IPaymentGateway", "adapter"),
            ("db", "PostgreSQL (Uow tx)", "database"),
            ("bus", "events (TypedBus)", "event bus"),
            ("mail", "notification.service", "service"),
        ],
        col=150,
    )
    s.section("A. Open the order and subscribe to live updates")
    s.msg("c", "page", "open /orders/:id")
    s.msg("page", "ctrl", "GET /api/v1/orders/:id")
    s.msg("ctrl", "q", "detail(orderId, userId)")
    s.msg("q", "db", "order + items + history + payment + prescription")
    s.frag("alt", "[order belongs to another customer (NFR-013)]", "page", "db")
    s.msg("q", "page", "NotFoundError → 404", "ret")
    s.els("[own order]")
    s.msg("q", "page", "order details", "ret")
    s.msg("page", "c", "items, bill, address, status timeline, prescription status", "ret")
    s.end()
    s.msg("page", "io", "useLive(): connect /socket.io (cookie ac_at)")
    s.msg("io", "io", "verifyAccessToken → join room user:<id>")
    s.frag("alt", "[access token expired: connect_error \"unauthenticated\"]", "page", "ctrl")
    s.msg("page", "ctrl", "POST /auth/refresh (SD-02 C), then reconnect")
    s.end()

    s.section("B. A pharmacist moves the order on (SD-12 B): the page updates without reload (FR-062)")
    s.msg("bus", "io", "on(\"order.status\", e)  after commit", "async")
    s.msg("io", "page", "emit \"order:status\" to room user:<id>", "async")
    s.msg("page", "c", "new status in the timeline", "ret")

    s.section("C. The customer cancels (UC-16)")
    s.frag("opt", "[customer presses Cancel order and confirms in the second step]", "c", "mail")
    s.msg("c", "page", "Cancel order → confirm (optional reason)")
    s.msg("page", "ctrl", "POST /api/v1/orders/:id/cancel {reason}")
    s.msg("ctrl", "life", "customerCancel(orderId, userId, reason)")
    s.msg("life", "db", "transaction(uow): order.findUnique(id) incl. user")
    s.frag("alt", "[order.userId ≠ userId]", "ctrl", "db")
    s.msg("life", "ctrl", "NotFoundError → 404", "ret")
    s.els("[not canCancel(status): SHIPPED, DELIVERED or CANCELLED (BR-2)]")
    s.msg("life", "ctrl", "InvalidTransition → 422 \"already shipped …\"", "ret")
    s.els("[PENDING, AWAITING_RX or CONFIRMED]")
    s.msg("life", "inv", "restoreStock(uow, items)  (FR-071)")
    s.msg("inv", "db", "inventory += qty; audit STOCK_RETURN; observers (PAT-01)")
    s.frag("opt", "[payment CARD and PAID]", "life", "db")
    s.msg("life", "pay", "refund(transactionRef, amount)")
    s.msg("pay", "life", "true | false", "ret")
    s.frag("alt", "[false]", "life", "db")
    s.msg("life", "ctrl", "InvalidTransition → transaction rolls back, nothing changes", "ret")
    s.els("[true]")
    s.msg("life", "db", "payment.status = REFUNDED  (FR-047)")
    s.end()
    s.end()
    s.msg("life", "db", "updateMany(id, status = old → CANCELLED) + orderStatusHistory row")
    s.msg("life", "life", "uow.afterCommit(emit event, send e-mail)")
    s.msg("db", "life", "COMMIT", "ret")
    s.msg("life", "bus", "emit(\"order.status\", {…, CANCELLED})", "async")
    s.msg("life", "mail", "sendEmail(\"status_changed\")  → job queue", "async")
    s.msg("ctrl", "page", "200", "ret")
    s.msg("page", "c", "order shown as Cancelled", "ret")
    s.end()
    s.end()
    s.note("io", "The same event also reaches room \"staff\" as \"order:updated\",\nso open staff screens refresh their lists.", w=330)
    return s


# ====================================================================== SD-12
def sd12() -> Seq:
    s = Seq(
        "SD-12 Order Notifications",
        "SD-12  Order confirmation and status notifications: e-mail through the job queue, live update over Socket.IO  (TypeScript build)",
        "UC-10, UC-18 (also UC-06, UC-11, UC-16). FR-046, FR-057 … FR-060, FR-078, FR-079, FR-081; BR-1; NFR-026, NFR-033.\n"
        "Tests: TC-31, TC-34, TC-41, TC-42, TC-52 (tests/api/shop.test.ts, tests/e2e/order-flow.spec.ts).",
        [
            ("ph", "Pharmacist / Admin", "actor"),
            ("page", "OrderDetail (desk)", "boundary · Next.js"),
            ("ctrl", "staffRouter", "control · requireStaff"),
            ("life", "OrderLifecycle", "service"),
            ("db", "PostgreSQL (Uow tx)", "database"),
            ("bus", "events (TypedBus)", "event bus"),
            ("io", "Socket.IO server", "realtime"),
            ("note", "notification.service", "service"),
            ("boss", "pg-boss queue", "jobs"),
            ("smtp", "INotificationService", "adapter"),
            ("cust", "Customer", "actor"),
        ],
        col=150,
    )
    s.section("A. Order confirmation (end of SD-06: OrderService.placeOrder has committed)")
    s.msg("life", "bus", "emit(\"order.created\"); if AWAITING_RX also \"prescription.pending\"", "async")
    s.msg("bus", "io", "on(…)", "async")
    s.msg("io", "page", "\"order:created\" / \"prescription:pending\" to room staff", "async")
    s.msg("io", "cust", "\"order:status\" to room user:<id>", "async")
    s.msg("life", "note", "sendEmail(\"order_placed\", to, subject, data)", "async")
    s.msg("note", "boss", "send(\"send-email\", job, {retryLimit 3, retryDelay 30 s, backoff})")
    s.msg("boss", "note", "queued (the request does not wait for SMTP)", "ret")
    s.note("life", "OrderService is the sender here; it uses the same uow.afterCommit as OrderLifecycle.", w=380, dx=-60)

    s.section("B. Staff move the order to the next status (UC-10)")
    s.msg("ph", "page", "choose the next status (optional note)")
    s.msg("page", "ctrl", "POST /api/v1/staff/orders/:id/status {status, note}")
    s.msg("ctrl", "life", "advance(orderId, staffId, target, note)")
    s.msg("life", "db", "transaction(uow): order.findUnique(id) incl. user")
    s.frag("alt", "[status AWAITING_RX (BR-1, FR-056)]", "page", "db")
    s.msg("life", "page", "InvalidTransition → 422 \"approve or reject the prescription instead\"", "ret")
    s.els("[target ≠ allowedNext(status): skipped or backward (FR-059)]")
    s.msg("life", "page", "InvalidTransition → 422 \"… can only move to …\"", "ret")
    s.els("[PENDING→CONFIRMED, CONFIRMED→SHIPPED or SHIPPED→DELIVERED]")
    s.frag("opt", "[target DELIVERED and cash on delivery (FR-046)]", "life", "db")
    s.msg("life", "db", "payment.create(CASH_ON_DELIVERY, PAID)")
    s.end()
    s.msg("life", "db", "updateMany(id, status = old → target)")
    s.frag("alt", "[count ≠ 1: someone changed it first]", "life", "db")
    s.msg("life", "page", "InvalidTransition → 422 \"Reload the page\"", "ret")
    s.els("[count = 1]")
    s.msg("life", "db", "orderStatusHistory.create(status, changedBy, note)  (FR-060)")
    s.end()
    s.msg("db", "life", "COMMIT, then the afterCommit actions run", "ret")
    s.msg("life", "bus", "emit(\"order.status\", e)", "async")
    s.msg("bus", "io", "on(\"order.status\")", "async")
    s.msg("io", "cust", "\"order:status\" to user:<id> (SD-11 B)", "async")
    s.msg("io", "page", "\"order:updated\" to room staff", "async")
    s.msg("life", "note", "sendEmail(\"status_changed\", …)  (FR-079)", "async")
    s.msg("note", "boss", "send(\"send-email\", job)")
    s.msg("ctrl", "page", "200 updated order", "ret")
    s.msg("page", "ph", "new status badge", "ret")
    s.end()

    s.section("C. The send-email worker (runs apart from any request)")
    s.msg("boss", "note", "work(\"send-email\"): deliver(job)")
    s.msg("note", "note", "templates[job.template](data)  render text")
    s.msg("note", "smtp", "send({to, subject, text})  SmtpNotifier (production) / OutboxNotifier")
    s.frag("alt", "[SMTP error]", "note", "cust")
    s.msg("smtp", "boss", "error → job retried up to 3 times with back-off; then marked failed", "ret")
    s.note("note", "The order is never rolled back because of e-mail (NFR-026);\nthe failure is logged with the address masked.", w=360)
    s.els("[accepted]")
    s.msg("smtp", "cust", "e-mail: confirmation with the bill / status change", "async")
    s.end()

    s.section("D. Scheduled jobs (boss.schedule, store time zone): the workers run in the same process")
    s.msg("note", "note", "02:00 expiry-sweep: hide expired products (FR-073)")
    s.msg("note", "note", "02:10 low-stock-sweep: checkLowStock for every product (FR-072)")
    s.msg("note", "note", "07:00 daily-report: sendEmail(\"daily_report\") to the admin")
    return s


# ====================================================================== PKG-01
def pkg01() -> Diagram:
    d = Diagram("PKG-01 Package Diagram", 1560, 890, "PKG-01  Package diagram: the TypeScript build (folders = packages; arrows = «import» found in the source files)")
    d.group("g_fe", 20, 44, 470, 560, "src/  front end: Next.js 16 App Router, React 19, Bootstrap 5.3")
    d.box("app", 40, 74, 430, "src/app", [["(site): home, medicine, category, product, search, cart,", "  checkout, orders, account, prescriptions, skin-care,", "  (auth) login, register, verify, forgot/reset password", "(desk): staff (dashboard, orders, prescriptions, inventory)", "  admin (products, categories, users, settings, audit)", "layout.tsx · providers.tsx"]], stereotype="pages")
    d.box("comp", 40, 220, 205, "src/components", [["desk · home · shop", "site · skin-care · ui"]], stereotype="React components")
    d.box("lib", 265, 220, 205, "src/lib", [["api.ts  fetch client", "server-api.ts  SSR calls", "session.ts · live.ts (Socket.IO)", "field-rules.ts · format.ts", "types.ts · store-facts.ts"]], stereotype="client library")
    d.box("proxy", 40, 330, 205, "src/proxy.ts", [["page guard: session cookie", "or redirect to /login?next="]], stereotype="middleware")
    d.box("styles", 40, 410, 205, "src/styles · src/config", [["theme (navy), Bootstrap 5.3"]])

    d.group("g_be", 510, 44, 1030, 750, "server/  back end: Express 5, Socket.IO, pg-boss in the same Node.js process")
    d.box("index", 530, 74, 300, "server/index.ts", [["one process: Next.js handler + Express", "+ Socket.IO + pg-boss; idle.ts sleep mode"]], stereotype="entry point")
    d.box("appts", 850, 74, 300, "server/app.ts", [["createApp(): helmet, CORS, cookies,", "originCheck, apiLimiter, routers, errors"]], stereotype="Express app")
    d.box("http", 1170, 74, 350, "server/http", [["middleware.ts: authenticate, requireRole,", "originCheck, limiters, upload, paging", "errors.ts: notFound, errorHandler"]], stereotype="package")
    d.box("ctrl", 530, 180, 620, "server/controllers", [["auth · catalog · customer · staff · admin  (Express routers under /api/v1)"]], stereotype="package · controller", center=True)
    d.box("rt", 1170, 180, 170, "server/realtime", [["socket.ts: browsers connect", "to /socket.io; rooms"]], stereotype="package")
    d.box("jobs", 1360, 180, 160, "server/jobs", [["queue.ts (pg-boss)", "4 queues, 3 schedules"]], stereotype="package")
    d.box("svc", 530, 280, 990, "server/services", [["account · session · catalog · cart · order · order-queries · order-lifecycle · prescription · inventory · stock-alert", "product-admin · user-admin · dashboard · notification · audit"]], stereotype="package · model", center=True)
    d.box("dom", 530, 400, 230, "server/domain", [["rules.ts  bill, allowedNext,", "  canCancel, luhnOk, …", "errors.ts  domain errors"]], stereotype="package")
    d.box("repo", 780, 400, 230, "server/repositories", [["user · product · settings"]], stereotype="package")
    d.box("adp", 1030, 400, 250, "server/adapters", [["payment-gateway · notifier", "file-storage"]], stereotype="package")
    d.box("slib", 1300, 400, 220, "server/lib", [["security (bcrypt, JWT, hashes)", "crypto (AES-256-GCM files)", "filetypes · validation"]], stereotype="package")
    d.box("core", 530, 520, 480, "server/  db.ts · events.ts · config.ts", [["db(): PrismaClient · transaction(fn(uow)) with afterCommit", "events: TypedBus (order.created, order.status, prescription.pending, stock.low)", "config: environment variables"]], stereotype="infrastructure")
    d.box("gen", 530, 650, 480, "server/generated/prisma", [["Prisma client generated from prisma/schema.prisma"]], stereotype="generated")

    d.group("g_pr", 1030, 620, 490, 160, "prisma/", fill="#fbf7ee")
    d.box("prisma", 1050, 650, 450, "prisma", [["schema.prisma: 17 tables, 6 enums", "migrations/ · seed.ts (demo data and accounts)"]], stereotype="schema")

    d.group("g_t", 20, 620, 470, 174, "tests/", fill="#f4f8f2")
    d.box("tests", 40, 650, 430, "tests", [["unit/ (Vitest): rules, idle", "api/ (Vitest + Supertest): auth, shop", "ui/ (Testing Library): components, live validation", "e2e/ (Playwright + axe): roles, order flow, register, layout"]], stereotype="test")

    d.edge("app", "comp", "«import»", kind="dep", points=[(142, 194), (142, 220)], label_pos=(170, 210, 0))
    d.edge("app", "lib", "«import»", kind="dep", points=[(367, 194), (367, 220)], label_pos=(395, 210, 0))
    d.edge("comp", "lib", kind="dep")
    d.edge("lib", "ctrl", "HTTP /api/v1 + WebSocket", kind="flow", points=[(470, 250), (500, 250), (500, 200), (530, 200)], label_pos=(496, 300, -90))
    d.edge("index", "appts", kind="dep")
    d.edge("appts", "http", kind="dep")
    d.edge("appts", "ctrl", "«import»", kind="dep", points=[(1000, 108), (1000, 180)], label_pos=(1030, 150, 0))
    d.edge("ctrl", "svc", "«import»", kind="dep", points=[(840, 236), (840, 280)], label_pos=(870, 262, 0))
    d.edge("jobs", "svc", "«import»", kind="dep", points=[(1440, 236), (1440, 280)], label_pos=(1470, 262, 0))
    d.edge("svc", "dom", "«import»", kind="dep", points=[(645, 336), (645, 400)], label_pos=(675, 372, 0))
    d.edge("svc", "repo", "«import»", kind="dep", points=[(895, 336), (895, 400)], label_pos=(925, 372, 0))
    d.edge("svc", "adp", "«import» (interfaces)", kind="dep", points=[(1155, 336), (1155, 400)], label_pos=(1200, 372, 0))
    d.edge("svc", "slib", "«import»", kind="dep", points=[(1410, 336), (1410, 400)], label_pos=(1440, 372, 0))
    d.edge("repo", "core", "«import»", kind="dep", points=[(895, 466), (895, 520)], label_pos=(925, 496, 0))
    d.edge("core", "gen", "«import»", kind="dep", points=[(770, 588), (770, 650)], label_pos=(800, 622, 0))
    d.edge("gen", "prisma", kind="dep", points=[(1010, 670), (1050, 670)])
    d.notes.append((40, 820, 1480, "Dashed arrows are «import» dependencies (unlabelled where the boxes touch). Dependencies point one way: controllers → services → repositories / domain / adapters → db.ts → Prisma client. Services reach the database through db.ts (transaction + afterCommit);\n"
                                       "services, realtime and jobs meet only through events.ts (services emit after commit, socket.ts subscribes). index.ts and app.ts also import config, db, idle, realtime and jobs (not drawn).\n"
                                       "Not as strict as the Flask build: two auth routes (/me, /session) read the user through db() directly, and many services use the Prisma client inside db.transaction() instead of a repository."))
    return d


# ====================================================================== PAT-01
def pat01() -> Diagram:
    d = Diagram("PAT-01 Observer Pattern", 1500, 680, "PAT-01  Observer pattern (as implemented): stock observers and the domain event bus")
    d.group("g1", 20, 44, 700, 520, "1. IStockObserver: reactions to a stock change (server/services)")
    d.box("inv", 40, 74, 320, "InventoryService", [["-observers: IStockObserver[]"], ["+constructor(observers = defaultObservers())", "+reduceStock(uow, items, userId, note?)", "+restoreStock(uow, items, userId, note?)", "+restock(productId, rawQty, staffId): number", "+overview(opts)", "-changed(uow, productId, before, after, action, …)"]], stereotype="service · subject")
    d.box("iobs", 420, 74, 280, "IStockObserver", [["+onStockChanged(uow: Uow, productId): Promise<void>"]], stereotype="interface", italic=True, title_fill=GREY)
    d.box("sas", 420, 210, 280, "StockAlertService", [["+onStockChanged(uow, productId)", "  qty ≤ level and no open alert → create alert,", "    afterCommit: emit stock.low + e-mail admin", "  qty > level and open alert → resolve it"]], stereotype="service · concrete observer")
    d.box("fns", 40, 330, 320, "stock-alert.service (module)", [["+defaultObservers(): IStockObserver[]", "+checkLowStock(uow, productId)  used by the", "  low-stock-sweep job (02:10 daily)"]], stereotype="module")
    d.box("tbl", 420, 380, 280, "stock_alerts", [["alert_id, product_id, qty_at_alert,", "created_at, is_resolved, resolved_at"]], stereotype="table", title_fill=AMBER)
    d.box("uow", 40, 470, 320, "db.ts  Uow", [["tx: transaction client", "afterCommit(action): run only after COMMIT"]], stereotype="infrastructure")
    d.edge("inv", "iobs", "observers 0..*", kind="dep")
    d.edge("sas", "iobs", kind="realize")
    d.edge("fns", "sas", "«create»", kind="dep", points=[(360, 360), (390, 360), (390, 260), (420, 260)], label_pos=(390, 312, -90))
    d.edge("sas", "tbl", "INSERT / UPDATE", kind="dep")
    d.edge("inv", "uow", "uses", kind="dep", points=[(60, 202), (20 + 12, 202), (32, 500), (40, 500)], label_pos=(30, 350, -90))

    d.group("g2", 740, 44, 740, 520, "2. Domain event bus: services → Socket.IO (server/events.ts, server/realtime/socket.ts)")
    d.box("bus", 1000, 74, 300, "TypedBus  (events)", [["-emitter: EventEmitter"], ["+emit<K>(event: K, payload: DomainEvents[K])", "+on<K>(event: K, listener): unsubscribe()"]], stereotype="subject")
    d.box("evm", 1000, 190, 300, "DomainEvents", [["order.created  {orderId, userId, number, status, total}", "order.status  {orderId, userId, number, status, note}", "prescription.pending  {orderId, orderNumber}", "stock.low  {productId, name, qty, level}"]], stereotype="type map", title_fill=GREY)
    d.box("pubs", 760, 340, 220, "Publishers", [["OrderService.placeOrder", "OrderLifecycle.setStatus", "StockAlertService", "(all inside uow.afterCommit)"]], stereotype="services")
    d.box("sock", 1000, 340, 300, "attachRealtime(server)  socket.ts", [["handshake: verifyAccessToken(cookie ac_at)", "join user:<id>; staff roles also join staff", "events.on(…) → io.to(room).emit(…)"]], stereotype="observer")
    d.box("dash", 1320, 340, 140, "Browser", [["useLive() in", "src/lib/live.ts", "order tracker,", "desk shell"]], stereotype="client")
    d.edge("pubs", "bus", "emit()", kind="dep", points=[(870, 340), (870, 120), (1000, 120)], label_pos=(870, 230, -90))
    d.edge("sock", "bus", "on()", kind="dep", points=[(1150, 340), (1150, 298)], label_pos=(1170, 324, 0))
    d.edge("bus", "evm", kind="dep")
    d.edge("sock", "dash", kind="flow")
    d.edge("sas", "pubs", "is one of", kind="dep", points=[(700, 300), (740, 300), (740, 400), (760, 400)], label_pos=(740, 350, -90))
    d.notes.append((40, 580, 1440,
                    "How it works: every stock change (checkout reduceStock, cancel / reject restoreStock, staff restock) ends in InventoryService.changed(), which writes the audit row and calls onStockChanged() on each\n"
                    "observer inside the same transaction. StockAlertService opens at most one alert per product (FR-072), e-mails the admin after commit (FR-080) and resolves the alert on restock (FR-070).\n"
                    "The event bus is the same pattern one level up: services publish after COMMIT, so a rolled-back order never reaches a browser; socket.ts is the only subscriber, so no service contains WebSocket code.\n"
                    "Benefit: a new reaction is one more observer or one more events.on(); the subject does not change. Tests: tests/api/shop.test.ts \"TC-49 / TC-50 / TC-51: restock, low-stock alert and audit entries\";\n"
                    "tests/e2e/order-flow.spec.ts \"customer checks out, pharmacist confirms, the customer sees it live\". Code: server/services/inventory.service.ts, stock-alert.service.ts, server/events.ts, server/realtime/socket.ts."))
    return d


# ====================================================================== PAT-02
def pat02() -> Diagram:
    d = Diagram("PAT-02 Adapter Pattern", 1560, 720, "PAT-02  Adapter pattern (as implemented): payment gateway, e-mail and file storage (server/adapters, NFR-031)")
    # payment
    d.group("gp", 20, 44, 500, 560, "Payment")
    d.box("c_ord", 40, 74, 220, "OrderService", [["+placeOrder(userId, body, file?)", "  authorize(); refund() if the", "  order then fails"]], stereotype="client")
    d.box("c_life", 280, 74, 220, "OrderLifecycle", [["-cancel(…): refund() a PAID", "  card payment (FR-047)"]], stereotype="client")
    d.box("i_pay", 100, 200, 340, "IPaymentGateway", [["+isTestMode: boolean", "+authorize(amountPiastres, card, reference): AuthResult", "+refund(transactionRef, amountPiastres?): boolean"]], stereotype="interface", italic=True, title_fill=GREY)
    d.box("sim", 100, 330, 340, "SimulatedGateway", [["+DECLINED = {4000000000000002}", "+isTestMode = true"], ["+authorize(): SIM-<hex> ref or declined", "+refund(ref): ref starts with \"SIM-\""]], stereotype="adapter", title_fill=AMBER)
    d.box("card", 40, 480, 220, "CardDetails", [["holder, number, expMonth,", "expYear, cvc (memory only)"]], stereotype="interface", title_fill=GREY)
    d.box("auth", 280, 480, 220, "AuthResult", [["approved, transactionRef,", "message?"]], stereotype="interface", title_fill=GREY)
    d.edge("c_ord", "i_pay", "paymentGateway()", kind="dep", points=[(150, 130), (150, 200)], label_pos=(150, 170, 0))
    d.edge("c_life", "i_pay", "paymentGateway()", kind="dep", points=[(390, 116), (390, 200)], label_pos=(390, 170, 0))
    d.edge("sim", "i_pay", kind="realize")

    # e-mail
    d.group("ge", 540, 44, 480, 560, "E-mail")
    d.box("c_note", 560, 74, 440, "notification.service (module)", [["+sendEmail(template, to, subject, data): never throws (NFR-026)", "+deliver(job): render template, then notificationService().send()"]], stereotype="client")
    d.box("i_note", 640, 200, 280, "INotificationService", [["+send(email: {to, subject, text}): boolean"]], stereotype="interface", italic=True, title_fill=GREY)
    d.box("outbox", 560, 330, 220, "OutboxNotifier", [["-folder = var/outbox", "+sent: Email[]"], ["+send(): writes an .eml file"]], stereotype="adapter", title_fill=AMBER)
    d.box("smtp", 800, 330, 200, "SmtpNotifier", [["-transport (nodemailer)"], ["+send(): transport.sendMail()"]], stereotype="adapter", title_fill=AMBER)
    d.box("x_smtp", 800, 480, 200, "SMTP provider", [["production e-mail"]], stereotype="external", title_fill=PINK)
    d.edge("c_note", "i_note", "notificationService()", kind="dep")
    d.edge("outbox", "i_note", kind="realize")
    d.edge("smtp", "i_note", kind="realize")
    d.edge("smtp", "x_smtp", "SMTP", kind="flow")

    # files
    d.group("gf", 1040, 44, 500, 560, "File storage")
    d.box("c_rx", 1060, 74, 220, "prescription.service", [["storePrescription(upload):", "  encrypt (AES-256-GCM), save", "loadPrescription(ref): decrypt"]], stereotype="client")
    d.box("c_padm", 1300, 74, 220, "ProductAdminService", [["saves product pictures", "(bucket \"products\")"]], stereotype="client")
    d.box("i_file", 1140, 200, 300, "IFileStorage", [["+save(bucket, data, ext): StoredFile", "+load(bucket, ref): Buffer"]], stereotype="interface", italic=True, title_fill=GREY)
    d.box("local", 1060, 330, 220, "LocalFileStorage", [["-root = var/uploads"], ["+save() · +load()", "+productPath(name)"]], stereotype="adapter", title_fill=AMBER)
    d.box("cld", 1300, 330, 220, "CloudinaryFileStorage", [["prescriptions: private,", "  read back only through the API"], ["+save() · +load()"]], stereotype="adapter", title_fill=AMBER)
    d.box("x_cld", 1300, 480, 220, "Cloudinary", [["production uploads"]], stereotype="external", title_fill=PINK)
    d.edge("c_rx", "i_file", "fileStorage()", kind="dep", points=[(1170, 130), (1170, 200)], label_pos=(1170, 170, 0))
    d.edge("c_padm", "i_file", "fileStorage()", kind="dep", points=[(1410, 116), (1410, 200)], label_pos=(1410, 170, 0))
    d.edge("local", "i_file", kind="realize")
    d.edge("cld", "i_file", kind="realize")
    d.edge("cld", "x_cld", "HTTPS", kind="flow")

    d.notes.append((40, 625, 1500,
                    "Each adapter file keeps one module-level instance chosen from config at start-up and exposes it through an accessor: paymentGateway(), notificationService() (NOTIFIER = smtp | outbox),\n"
                    "fileStorage() (STORAGE_DRIVER = cloudinary | local). Clients call only the interface; setPaymentGateway(), setNotificationService() and setFileStorage() let a test or another\n"
                    "deployment swap the instance without touching a client. A real card provider is added as one more class with authorize() and refund();\n"
                    "no client changes. Card details are never stored or logged (NFR-011). Code: server/adapters/payment-gateway.ts, notifier.ts, file-storage.ts.\n"
                    "Tests: tests/api/shop.test.ts \"TC-39 / TC-35: rejecting a prescription cancels the order, refunds the card and restores stock\"; tests/e2e/register.spec.ts reads the verification e-mail from var/outbox."))
    return d


# ====================================================================== PAT-03
def pat03() -> Diagram:
    d = Diagram("PAT-03 Repository Pattern", 1500, 770, "PAT-03  Repository pattern (as implemented): data access behind intention-revealing methods (server/repositories)")
    d.box("r_user", 40, 230, 400, "UserRepository", [["-db: Tx (Prisma client or transaction)"], ["+byEmail(email)  +byId(id)", "+insert({fullName, email, phone, passwordHash, role, isActive})", "+update(id, data)", "+addToken(userId, tokenHash, tokenType, expiresAt)", "+findToken(tokenHash, tokenType)  +useToken(id, now)", "+expireTokens(userId, tokenType, now)", "+addresses(userId)  +address(userId, addressId)"]], stereotype="repository")
    d.box("r_prod", 470, 230, 400, "ProductRepository", [["-db: Tx"], ["+categories({includeSkinCareLine})  +category(id)", "+searchSellable(filters, today)  paged, sorted", "+featured(today, limit)  +skinCareLine(today)", "+findSellable(id, today)  +findById(id)", "sellableWhere(today): active, in date (FR-073)"]], stereotype="repository")
    d.box("r_set", 900, 230, 300, "SettingsRepository", [["-db: Tx"], ["+get(key)  +getInt(key)", "+getPiastres(key)  money as integer", "+all()  +set(key, value)"]], stereotype="repository")
    d.box("s_acc", 40, 74, 200, "AccountService", [["register, authenticate,", "reset password, addresses"]], stereotype="client")
    d.box("s_ord", 260, 74, 180, "OrderService", [["address(userId, id):", "own addresses only"]], stereotype="client")
    d.box("s_cat", 470, 74, 190, "CatalogService", [["search, featured,", "product, delivery terms"]], stereotype="client")
    d.box("s_padm", 680, 74, 190, "ProductAdminService", [["findById after save,", "default reorder level"]], stereotype="client")
    d.box("s_cart", 900, 74, 140, "CartService", [["delivery fee,", "threshold, max qty"]], stereotype="client")
    d.box("s_uadm", 1060, 74, 140, "UserAdminService", [["settings screen"]], stereotype="client")
    d.box("prisma", 380, 470, 500, "Prisma client  (server/generated/prisma)", [["parameterised SQL generated from the schema; $queryRaw tagged", "templates for the hand-written queries (stock decrement, dashboard reports)"]], stereotype="data mapper")
    d.box("dbts", 900, 470, 300, "db.ts", [["db(): PrismaClient", "transaction(fn(uow)): one commit,", "  then uow.afterCommit actions"]], stereotype="unit of work")
    d.box("pg", 480, 600, 300, "PostgreSQL", [["Neon (production) · local server (development)"]], stereotype="database", title_fill=AMBER)
    for c, r in (("s_acc", "r_user"), ("s_ord", "r_user"), ("s_cat", "r_prod"), ("s_padm", "r_prod"), ("s_cart", "r_set"), ("s_uadm", "r_set")):
        d.edge(c, r, kind="dep")
    d.edge("s_cat", "r_set", kind="dep", points=[(565, 130), (565, 160), (1000, 160), (1000, 230)])
    d.edge("r_user", "prisma", "uses", kind="dep", points=[(240, 404), (240, 500), (380, 500)], label_pos=(300, 496, 0))
    d.edge("r_prod", "prisma", "uses", kind="dep", points=[(670, 388), (670, 470)], label_pos=(695, 440, 0))
    d.edge("r_set", "prisma", "uses", kind="dep", points=[(1050, 336), (1050, 420), (840, 420), (840, 470)], label_pos=(940, 416, 0))
    d.edge("dbts", "prisma", kind="dep")
    d.edge("prisma", "pg", "SQL (TLS in production)", kind="flow")
    d.notes.append((1220, 230, 260, "A repository is built with either db()\nor the transaction client uow.tx, so the\nsame methods work inside a business\ntransaction (NFR-006):\n  new UserRepository(tx).insert(…)"))
    d.notes.append((40, 680, 1440,
                    "Problem: data access spread through the code is hard to review for injection and hard to change. Solution: a repository per aggregate root with methods such as byEmail(), searchSellable(), getPiastres();\n"
                    "business values (delivery fee, free-delivery threshold, maximum quantity, reorder level) come from SettingsRepository, never from code (FR-082, NFR-030). Every query is parameterised by Prisma.\n"
                    "Honest scope: three repositories exist. Order, inventory, prescription, audit and dashboard code use the Prisma client directly inside db.transaction(), and auth.controller /me and /session read the user\n"
                    "through db(): Prisma is itself the data mapper there. Tests: tests/api/auth.test.ts and tests/api/shop.test.ts run every repository against a real PostgreSQL test database."))
    return d


# ====================================================================== OBJ-01
def obj01() -> Diagram:
    d = Diagram("OBJ-01 Object Diagram", 1160, 740, "OBJ-01  Object diagram: a prescription order paid by card, waiting for pharmacist review (TypeScript build)")
    U = "#ffffff"
    d.box("cust", 40, 80, 300, "customer39 : User", [["id = 39", "fullName = \"Test rej\"", "email = \"mt-rej-1796993400416@ayshcare.test\"", "role = CUSTOMER", "isActive = true"]], fill=U)
    d.box("order", 420, 80, 340, "order85 : Order", [["id = 85", "orderNumber = \"OMS-2026-000085\"", "orderDate = 2026-12-11 12:50:13 UTC", "status = AWAITING_RX", "paymentMethod = CARD", "shippingAddress = \"12 Tahrir St, Cairo\"", "shippingPhone = \"01012345678\"", "subtotal = 135.00", "deliveryFee = 30.00", "totalAmount = 165.00"]], fill=U)
    d.box("pay", 840, 80, 300, "payment61 : Payment", [["id = 61", "amount = 165.00", "method = CARD", "status = PAID", "transactionRef = \"SIM-9EE91A15AABF6332\"", "paidAt = 2026-12-11 12:50:13 UTC"]], fill=U)
    d.box("rx", 840, 270, 300, "rx2 : Prescription", [["id = 2", "originalName = \"rx.png\"", "contentType = \"image/png\"", "status = PENDING", "reviewedBy = null", "(fileUrl: encrypted file, not shown)"]], fill=U)
    d.box("hist", 40, 290, 300, "history159 : OrderStatusHistory", [["id = 159", "status = AWAITING_RX", "changedBy = 39", "changedAt = 2026-12-11 12:50:13 UTC", "note = \"Order placed\""]], fill=U)
    d.box("item", 420, 330, 340, "item159 : OrderItem", [["id = 159", "quantity = 1", "unitPrice = 135.00  (price frozen at checkout)"]], fill=U)
    d.box("prod", 420, 460, 340, "augmentin : Product", [["id = 14", "name = \"Augmentin 1 g\"", "manufacturer = \"GSK\"", "price = 135.00", "requiresPrescription = true", "isActive = true"]], fill=U)
    d.box("inv", 840, 460, 300, "inventory14 : Inventory", [["quantityInStock = 28  (read 12 Dec 2026)", "reorderLevel = 10", "expiryDate = 2028-11-29"]], fill=U)
    d.box("cat", 40, 480, 300, "antibiotics : Category", [["id = 5", "name = \"Antibiotics\""]], fill=U)
    d.edge("cust", "order", "places", kind="assoc")
    d.edge("order", "pay", "paid by", kind="assoc")
    d.edge("order", "rx", "requires", kind="assoc", points=[(760, 230), (800, 230), (800, 320), (840, 320)], label_pos=(800, 275, -90))
    d.edge("order", "hist", "history", kind="assoc", points=[(420, 250), (380, 250), (380, 330), (340, 330)], label_pos=(380, 290, -90))
    d.edge("order", "item", "contains", kind="assoc", points=[(590, 230), (590, 330)], label_pos=(620, 290, 0))
    d.edge("item", "prod", "of", kind="assoc")
    d.edge("prod", "inv", "stock", kind="assoc")
    d.edge("prod", "cat", "in", kind="assoc", points=[(420, 510), (340, 510)], label_pos=(380, 505, 0))
    d.notes.append((40, 640, 1100,
                    "Values read on 12 December 2026 from the local test database (seed data + the manual-test run of 11 December 2026) with a read-only query; the customer is a test account made by\n"
                    "the manual-test script. What the snapshot shows: subtotal 1 × 135.00 = 135.00; delivery fee 30.00 because 135.00 is below the free-delivery threshold of 500.00 (settings, BR-3);\n"
                    "total 165.00 was authorised by the test-mode gateway (SIM- reference). The order holds a prescription-only product, so it starts in AWAITING_RX (BR-1) and stays there until a\n"
                    "pharmacist approves (→ CONFIRMED) or rejects (→ CANCELLED, card refunded, stock restored). The stock shown is today's value, not the value at checkout.\n"
                    "Not shown on purpose: password hash, refresh-token hashes, the encrypted prescription file reference."))
    return d


SEQS = {"SD-02-LoginAndAuthentication": sd02, "SD-11-TrackOrder": sd11, "SD-12-OrderNotifications": sd12}
DIAGRAMS = {
    "PKG-01-PackageDiagram": pkg01,
    "PAT-01-ObserverPattern": pat01,
    "PAT-02-AdapterPattern": pat02,
    "PAT-03-RepositoryPattern": pat03,
    "OBJ-01-ObjectDiagram": obj01,
}

if __name__ == "__main__":
    only = set(sys.argv[1:])
    for name, fn in {**SEQS, **DIAGRAMS}.items():
        if only and name not in only:
            continue
        dia = fn()
        (OUT / f"{name}.drawio").write_text(dia.to_drawio(), encoding="utf-8", newline="\n")
        (OUT / f"{name}.svg").write_text(dia.to_svg(), encoding="utf-8", newline="\n")
        print("wrote", name)
