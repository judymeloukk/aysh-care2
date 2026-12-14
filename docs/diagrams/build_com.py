"""
Communication diagrams COM-01 ... COM-05, redrawn for the TypeScript build (Next.js 16 + Express 5 + PostgreSQL/Prisma).
They replace the Phase-2 drawings made for the earlier Flask build and show the same five scenarios.

    python docs/diagrams/build_com.py

COM-01  place an order and pay (card or cash on delivery)                 server/services/order.service.ts
COM-02  upload a prescription at checkout, pharmacist approves or rejects  prescription.service.ts, order-lifecycle.service.ts
COM-03  pharmacist moves an order on; stock and low-stock alerts           order-lifecycle.service.ts, inventory.service.ts
COM-04  admin adds, edits and hides products; staff restock                product-admin.service.ts, inventory.service.ts
COM-05  register, verify the e-mail, log in                                account.service.ts, session.service.ts

Every object, method and route below is taken from the code. Notation: objects are "name : Class" (underlined),
links are plain lines, and the messages sent over a link are listed beside it; the arrow points to the receiver.
[ ] = guard, *[ ] = iteration, 1a / 1b = alternatives. Each diagram is written as an SVG and a draw.io file.
"""
from __future__ import annotations

import html
import pathlib

OUT = pathlib.Path(__file__).parent
FONT = "Arial, Helvetica, sans-serif"
INK = "#1f2d4d"
LINE = 13  # px per message line
CHAR = 5.45  # average px per character at 10 px
FILL = {
    "boundary": "#e3f1e6",
    "controller": "#dfe7f5",
    "service": "#fbefd9",
    "observer": "#fbefd9",
    "repository": "#eceff4",
    "data access": "#eceff4",
    "adapter": "#f6e3ea",
    "event bus": "#e8e3f6",
    "realtime": "#e8e3f6",
    "job queue": "#e8e3f6",
    "module": "#fbefd9",
    "library": "#eceff4",
}
OBJ_H = 42
e = html.escape


def text_w(s: str) -> float:
    return len(s) * CHAR


class Com:
    def __init__(self, name: str, title: str, subtitle: str, width: int, height: int):
        self.name, self.title, self.subtitle = name, title, subtitle
        self.width, self.height = width, height
        self.objs: dict[str, dict] = {}
        self.links: list[dict] = []
        self.notes: list[tuple[float, float, float, str]] = []

    # ------------------------------------------------------------------ building
    def obj(self, oid: str, cx: float, cy: float, name: str, cls: str = "", stereo: str = "", w: float | None = None):
        """Object box centred on (cx, cy)."""
        label = f"{name} : {cls}" if cls else name
        w = w or max(text_w(label) * 1.08 + 20, text_w(f"«{stereo}»") + 20, 110)
        self.objs[oid] = {"x": cx - w / 2, "y": cy - OBJ_H / 2, "w": w, "h": OBJ_H, "label": label, "stereo": stereo, "actor": False}

    def actor(self, oid: str, cx: float, cy: float, name: str):
        self.objs[oid] = {"x": cx - 35, "y": cy - 24, "w": 70, "h": 62, "label": name, "stereo": "", "actor": True}

    def P(self, oid: str, side: str, off: float = 0) -> tuple[float, float]:
        """Point on a side of a box (L, R, T, B), shifted by off along that side."""
        o = self.objs[oid]
        cx, cy = o["x"] + o["w"] / 2, o["y"] + o["h"] / 2
        if o["actor"]:
            cy = o["y"] + 22
            return {"L": (cx - 16, cy + off), "R": (cx + 16, cy + off), "T": (cx + off, o["y"] - 2), "B": (cx + off, o["y"] + 64)}[side]
        return {"L": (o["x"], cy + off), "R": (o["x"] + o["w"], cy + off), "T": (cx + off, o["y"]), "B": (cx + off, o["y"] + o["h"])}[side]

    def link(self, a: str, b: str, msgs: list[tuple[str, str]], at: tuple[float, float] | None = None, anchor: str = "start", pts: list[tuple[float, float]] | None = None):
        """msgs: (sender id, text). pts: the full route, both ends included (else a straight line between the boxes).
        at: top-left (start), top-centre (middle) or top-right (end) of the message block."""
        self.links.append({"a": a, "b": b, "msgs": msgs, "at": at, "anchor": anchor, "pts": pts, "via": (pts or [])[1:-1]})

    def selfmsg(self, a: str, msgs: list[str], side: str = "top", at: tuple[float, float] | None = None, anchor: str = "start"):
        self.links.append({"a": a, "b": a, "msgs": [(a, m) for m in msgs], "at": at, "anchor": anchor, "via": [], "side": side})

    def note(self, x: float, y: float, w: float, text: str):
        self.notes.append((x, y, w, text))

    # ------------------------------------------------------------------ geometry
    def centre(self, oid: str) -> tuple[float, float]:
        o = self.objs[oid]
        if o["actor"]:
            return o["x"] + o["w"] / 2, o["y"] + 24
        return o["x"] + o["w"] / 2, o["y"] + o["h"] / 2

    def clip(self, oid: str, tx: float, ty: float) -> tuple[float, float]:
        """Point where the line from the centre of oid towards (tx, ty) leaves its box."""
        o = self.objs[oid]
        cx, cy = self.centre(oid)
        dx, dy = tx - cx, ty - cy
        if dx == 0 and dy == 0:
            return cx, cy
        hw, hh = o["w"] / 2 + 2, o["h"] / 2 + 2
        s = min(hw / abs(dx) if dx else 1e9, hh / abs(dy) if dy else 1e9)
        return cx + dx * s, cy + dy * s

    def path(self, ln: dict) -> list[tuple[float, float]]:
        a, b = ln["a"], ln["b"]
        if a == b:
            o = self.objs[a]
            x, y, w, h = o["x"], o["y"], o["w"], o["h"]
            side = ln.get("side", "top")
            if side == "top":
                return [(x + w - 46, y), (x + w - 46, y - 18), (x + w - 14, y - 18), (x + w - 14, y)]
            if side == "bottom":
                return [(x + w - 46, y + h), (x + w - 46, y + h + 18), (x + w - 14, y + h + 18), (x + w - 14, y + h)]
            if side == "right":
                return [(x + w, y + 10), (x + w + 18, y + 10), (x + w + 18, y + h - 10), (x + w, y + h - 10)]
            return [(x, y + 10), (x - 18, y + 10), (x - 18, y + h - 10), (x, y + h - 10)]
        if ln["pts"]:
            return ln["pts"]
        return [self.clip(a, *self.centre(b)), self.clip(b, *self.centre(a))]

    @staticmethod
    def arrow(p: tuple[float, float], q: tuple[float, float]) -> str:
        dx, dy = q[0] - p[0], q[1] - p[1]
        if abs(dx) >= abs(dy):
            return "→" if dx > 0 else "←"
        return "↓" if dy > 0 else "↑"

    def lines(self, ln: dict, near: tuple[float, float]) -> list[str]:
        """Prefix each message with an arrow pointing to its receiver, read off the link segment nearest the label.
        Lines that start with spaces continue the message above and get no arrow."""
        pts = self.path(ln)
        segs = list(zip(pts, pts[1:]))

        def dist(sg):
            (x1, y1), (x2, y2) = sg
            px = min(max(near[0], min(x1, x2)), max(x1, x2))
            py = min(max(near[1], min(y1, y2)), max(y1, y2))
            return (px - near[0]) ** 2 + (py - near[1]) ** 2

        out = []
        for sender, text in ln["msgs"]:
            if text.startswith(" "):
                out.append("  " + text)
                continue
            if ln["a"] == ln["b"]:
                out.append(f"↺ {text}")
                continue
            sg = min(segs, key=dist)
            # segments run from a to b; flip when b sends
            p, q = sg if sender == ln["a"] else (sg[1], sg[0])
            out.append(f"{self.arrow(p, q)} {text}")
        return out

    def label_box(self, ln: dict) -> tuple[float, float, str, list[str]]:
        n = len(ln["msgs"])
        if ln["at"]:
            x, y = ln["at"]
            w = max(text_w(t) for _, t in ln["msgs"]) + 10
            cx = x + w / 2 if ln["anchor"] == "start" else x if ln["anchor"] == "middle" else x - w / 2
            return x, y, ln["anchor"], self.lines(ln, (cx, y + LINE * n / 2))
        pts = self.path(ln)
        if ln["a"] == ln["b"]:
            (x1, y1), (x2, y2) = pts[1], pts[2]
            side = ln.get("side", "top")
            if side == "top":
                return x1, y1 - 4 - LINE * n, "start", self.lines(ln, (x1, y1))
            if side == "bottom":
                return x1, y1 + 6, "start", self.lines(ln, (x1, y1))
            return (x1 + 6, y1, "start", self.lines(ln, (x1, y1))) if side == "right" else (x1 - 6, y1, "end", self.lines(ln, (x1, y1)))
        segs = list(zip(pts, pts[1:]))
        (x1, y1), (x2, y2) = max(segs, key=lambda t: abs(t[0][0] - t[1][0]) + abs(t[0][1] - t[1][1]))
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        if abs(x2 - x1) >= abs(y2 - y1):
            return mx, my - 6 - LINE * n, "middle", self.lines(ln, (mx, my))
        return mx + 8, my - LINE * n / 2, "start", self.lines(ln, (mx, my))

    # ------------------------------------------------------------------ SVG
    def svg(self) -> str:
        out = [
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.width} {self.height}" width="{self.width}" height="{self.height}" font-family="{FONT}" font-size="10">',
            f'<rect width="{self.width}" height="{self.height}" fill="#fff"/>',
            f'<text x="16" y="28" font-size="17" font-weight="bold" fill="{INK}">{e(self.title)}</text>',
        ]
        for i, s in enumerate(self.subtitle.split("\n")):
            out.append(f'<text x="16" y="{48 + i * 14}" font-size="10.5" fill="#3b4d73">{e(s)}</text>')
        for ln in self.links:
            pts = self.path(ln)
            d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)
            out.append(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="1.2"/>')
        for oid, o in self.objs.items():
            out.append(self._svg_obj(o))
        for ln in self.links:
            x, y, anchor, lines = self.label_box(ln)
            for i, t in enumerate(lines):
                out.append(
                    f'<text x="{x:.1f}" y="{y + 10 + i * LINE:.1f}" text-anchor="{anchor}" fill="#14203a" paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round">{e(t)}</text>'
                )
        for x, y, w, text in self.notes:
            rows = text.split("\n")
            h = len(rows) * LINE + 10
            out.append(f'<path d="M{x},{y} h{w - 10} l10,10 v{h - 10} h{-w} z" fill="#fffbe6" stroke="#b59b3a"/>')
            for i, r in enumerate(rows):
                out.append(f'<text x="{x + 7}" y="{y + 16 + i * LINE}" font-size="10" fill="#4a4020">{e(r)}</text>')
        out.append("</svg>")
        return "\n".join(out)

    def _svg_obj(self, o: dict) -> str:
        x, y, w, h = o["x"], o["y"], o["w"], o["h"]
        if o["actor"]:
            cx = x + w / 2
            return "\n".join([
                f'<circle cx="{cx}" cy="{y + 7}" r="7" fill="#fff" stroke="{INK}" stroke-width="1.3"/>',
                f'<path d="M{cx},{y + 14} V{y + 32} M{cx - 12},{y + 20} H{cx + 12} M{cx},{y + 32} L{cx - 10},{y + 45} M{cx},{y + 32} L{cx + 10},{y + 45}" stroke="{INK}" stroke-width="1.3" fill="none"/>',
                f'<text x="{cx}" y="{y + 58}" text-anchor="middle" font-size="11" font-weight="bold" fill="#14203a">{e(o["label"])}</text>',
            ])
        fill = FILL.get(o["stereo"], "#ffffff")
        tw = text_w(o["label"]) * 1.08
        return "\n".join([
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="3" fill="{fill}" stroke="{INK}" stroke-width="1.3"/>',
            f'<text x="{x + w / 2}" y="{y + 15}" text-anchor="middle" font-size="9.5" fill="#3b4d73">«{e(o["stereo"])}»</text>',
            f'<text x="{x + w / 2}" y="{y + 31}" text-anchor="middle" font-size="11" font-weight="bold" fill="#14203a">{e(o["label"])}</text>',
            f'<line x1="{x + w / 2 - tw / 2}" y1="{y + 33.5}" x2="{x + w / 2 + tw / 2}" y2="{y + 33.5}" stroke="#14203a" stroke-width="0.9"/>',
        ])

    # ------------------------------------------------------------------ draw.io
    def drawio(self) -> str:
        q = lambda s: html.escape(s, quote=True)
        cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
        cells.append(f'<mxCell id="title" value="{q(self.title)}" style="text;fontSize=17;fontStyle=1;fontColor={INK};" vertex="1" parent="1"><mxGeometry x="16" y="8" width="1200" height="26" as="geometry"/></mxCell>')
        sub = "<br>".join(e(s) for s in self.subtitle.split("\n"))
        cells.append(f'<mxCell id="sub" value="{q(sub)}" style="text;html=1;fontSize=10;fontColor=#3b4d73;align=left;verticalAlign=top;" vertex="1" parent="1"><mxGeometry x="16" y="36" width="{self.width - 32}" height="{14 * len(self.subtitle.split(chr(10))) + 6}" as="geometry"/></mxCell>')
        for oid, o in self.objs.items():
            if o["actor"]:
                cells.append(f'<mxCell id="{oid}" value="{q(o["label"])}" style="shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;fontStyle=1;" vertex="1" parent="1"><mxGeometry x="{o["x"] + 23}" y="{o["y"]}" width="24" height="46" as="geometry"/></mxCell>')
            else:
                val = f"«{e(o['stereo'])}»<br><b><u>{e(o['label'])}</u></b>"
                cells.append(f'<mxCell id="{oid}" value="{q(val)}" style="rounded=1;arcSize=6;whiteSpace=wrap;html=1;fillColor={FILL.get(o["stereo"], "#ffffff")};strokeColor={INK};fontSize=11;" vertex="1" parent="1"><mxGeometry x="{o["x"]}" y="{o["y"]}" width="{o["w"]}" height="{o["h"]}" as="geometry"/></mxCell>')
        for i, ln in enumerate(self.links):
            pts = self.path(ln)
            way = '<Array as="points">' + "".join(f'<mxPoint x="{x:.0f}" y="{y:.0f}"/>' for x, y in (pts[1:-1] if ln["a"] == ln["b"] else ln["via"])) + "</Array>"
            cells.append(f'<mxCell id="l{i}" style="endArrow=none;html=1;rounded=0;strokeColor={INK};" edge="1" parent="1" source="{ln["a"]}" target="{ln["b"]}"><mxGeometry relative="1" as="geometry">{way}</mxGeometry></mxCell>')
            x, y, anchor, lines = self.label_box(ln)
            w = max(text_w(t) for t in lines) + 12
            gx = x if anchor == "start" else x - w / 2 if anchor == "middle" else x - w
            align = {"start": "left", "middle": "center", "end": "right"}[anchor]
            val = "<br>".join(e(t) for t in lines)
            cells.append(f'<mxCell id="m{i}" value="{q(val)}" style="text;html=1;fontSize=10;align={align};verticalAlign=top;spacing=0;labelBackgroundColor=#ffffff;" vertex="1" parent="1"><mxGeometry x="{gx:.0f}" y="{y:.0f}" width="{w:.0f}" height="{LINE * len(lines) + 4}" as="geometry"/></mxCell>')
        for i, (x, y, w, text) in enumerate(self.notes):
            h = len(text.split("\n")) * LINE + 10
            cells.append(f'<mxCell id="n{i}" value="{q(text.replace(chr(10), "<br>"))}" style="shape=note;whiteSpace=wrap;html=1;size=10;fillColor=#fffbe6;strokeColor=#b59b3a;fontSize=10;align=left;spacingLeft=4;verticalAlign=top;" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
        body = "".join(cells)
        return (
            f'<mxfile host="aysh-care build_com" type="device"><diagram id="{q(self.name)}" name="{q(self.name)}">'
            f'<mxGraphModel dx="{self.width}" dy="{self.height}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="{self.width}" pageHeight="{self.height}" math="0" shadow="0">'
            f"<root>{body}</root></mxGraphModel></diagram></mxfile>"
        )

    def write(self):
        (OUT / f"{self.name}.svg").write_text(self.svg(), encoding="utf-8")
        (OUT / f"{self.name}.drawio").write_text(self.drawio(), encoding="utf-8")
        print("wrote", self.name)


LEGEND = "Arrows (→ ← ↑ ↓) point to the receiver; ↺ = message to itself; [ ] = guard; *[ ] = for each item; a / b = alternatives."


# ====================================================================== COM-01 place order and pay
def com01():
    d = Com(
        "COM-01-PlaceOrderAndPayment",
        "COM-01 — Place Order and Payment (communication diagram, TypeScript build)",
        "Corresponds to SD-06 (stock: SD-10). Use cases UC-06, UC-15. FR-034 – FR-046, FR-071, FR-078; BR-9; NFR-006, NFR-011, NFR-027.\n"
        "Code: src/app/(site)/checkout/checkout-form.tsx → POST /api/v1/orders (server/controllers/customer.controller.ts) → server/services/order.service.ts.\n" + LEGEND,
        1700, 1060,
    )
    P = d.P
    d.actor("cust", 90, 170, "Customer")
    d.obj("form", 340, 170, "checkoutForm", "CheckoutForm", "boundary")
    d.obj("router", 700, 170, "customerRouter", "Express Router", "controller")
    d.obj("orders", 700, 470, "orders", "OrderService", "service", w=260)
    d.obj("rx", 260, 470, "prescriptionSvc", "prescription.service", "module")
    d.obj("gw", 280, 700, "gateway", "IPaymentGateway (SimulatedGateway)", "adapter")
    d.obj("users", 1250, 300, "users", "UserRepository", "repository")
    d.obj("cart", 1250, 470, "cart", "CartService", "service")
    d.obj("db", 1250, 640, "tx", "Prisma transaction (Uow)", "data access")
    d.obj("inv", 1250, 800, "inventory", "InventoryService", "service")
    d.obj("mail", 1250, 960, "notifications", "NotificationService", "service")
    d.obj("bus", 700, 800, "events", "TypedBus", "event bus")
    d.obj("io", 700, 950, "io", "Socket.IO Server", "realtime")

    d.link("cust", "form", [("cust", "1: submit(addressId, paymentMethod, card?, prescription file?)")], at=(40, 116))
    d.link("form", "router", [("form", "1.1: POST /orders (multipart form)")], at=(515, 128), anchor="middle")
    d.selfmsg("router", ["1.1.1: requireCustomer (JWT access cookie)"])
    d.link("router", "orders", [("router", "1.1.2 [customer]: placeOrder(userId, body, file)")], at=(692, 300), anchor="end")
    d.selfmsg("orders", ["1.1.2.4 [CARD]: parseCard(body)   (Luhn, expiry, CVC)"])
    d.link("orders", "users", [("orders", "1.1.2.1: address(userId, addressId)   (own address only, NFR-013)")], at=(750, 278),
           pts=[P("orders", "T", 40), (740, 300), P("users", "L")])
    d.link("orders", "cart", [("orders", "1.1.2.2: lines(userId)   (re-checks every line, FR-038)"), ("orders", "1.1.2.5: bill(lines)")], at=(845, 434))
    d.link("orders", "db", [("orders", "1.1.2.8 [approved or COD]: transaction(): lock, re-check"),
                            ("orders", "      cart and total, order.create(items, history,"),
                            ("orders", "      payment?, prescription?)"),
                            ("orders", "1.1.2.10: cartItem.deleteMany(userId); commit")], at=(1010, 515),
           pts=[P("orders", "R", 14), (1000, 484), (1000, 640), P("db", "L")])
    d.link("orders", "rx", [("orders", "1.1.2.3 [Rx item in cart]: readUpload(file)"), ("orders", "1.1.2.7 [Rx item]: storePrescription(upload)   (COM-02)")], at=(470, 420), anchor="middle")
    d.link("orders", "gw", [("orders", "1.1.2.6 [CARD]: authorize(total, card, reference)   (BR-9: before the order exists)"),
                            ("orders", "1.1.2.13 [1.1.2.8 – 1.1.2.10 failed, card authorised]: refund(transactionRef, total)")], at=(612, 584), anchor="end",
           pts=[P("orders", "B", -80), (620, 700), P("gw", "R")])
    d.link("orders", "bus", [("orders", "1.1.2.11 [after commit]: emit(order.created);"), ("orders", "      [AWAITING_RX] emit(prescription.pending)")], at=(692, 660), anchor="end")
    d.link("bus", "io", [("bus", "1.1.2.11.1: order:created → room staff; order:status → room user:<id>")], at=(692, 862), anchor="end")
    d.link("orders", "inv", [("orders", "1.1.2.9: reduceStock(uow, lines, userId)   (COM-03, message 2)")], at=(812, 778),
           pts=[P("orders", "B", 60), (760, 800), P("inv", "L")])
    d.link("orders", "mail", [("orders", "1.1.2.12 [after commit]: sendEmail(order_placed, email, order)")], at=(812, 938),
           pts=[P("orders", "B", 100), (800, 960), P("mail", "L")])
    d.note(40, 905, 480,
           "Failure paths\n"
           "[form errors] 1.1.2.1 – 1.1.2.4 collect field errors: ValidationError, HTTP 422.\n"
           "[cart empty or item unavailable] 1.1.2.2 throws EmptyCart / ItemsUnavailable.\n"
           "[card declined] 1.1.2.6 returns approved = false: PaymentDeclined;\n"
           "    nothing is created and the cart is kept (FR-045).\n"
           "[stock taken meanwhile] 1.1.2.9 throws InsufficientStock: the transaction\n"
           "    rolls back and 1.1.2.13 refunds the card authorisation.")
    d.note(1180, 96, 420, "Card details stay in memory during 1.1.2.4 – 1.1.2.6 only;\nthe order keeps the transaction reference (NFR-011).\nE-mails and live events go out only after commit.")
    d.write()


# ====================================================================== COM-02 prescription upload and review
def com02():
    d = Com(
        "COM-02-UploadAndVerifyPrescription",
        "COM-02 — Upload Prescription and Verify Prescription (communication diagram, TypeScript build)",
        "Corresponds to SD-07, SD-08. Use cases UC-14, UC-11. FR-039, FR-047 – FR-056, FR-079; BR-1, BR-6; NFR-004, NFR-013, NFR-016.\n"
        "Code: checkout-form.tsx, components/desk/prescriptions.tsx, order-detail.tsx → customer.controller.ts, staff.controller.ts → prescription.service.ts, order-lifecycle.service.ts.\n" + LEGEND,
        1780, 1120,
    )
    P = d.P
    d.actor("cust", 90, 170, "Customer")
    d.obj("form", 330, 170, "checkoutForm", "CheckoutForm", "boundary")
    d.obj("crouter", 680, 170, "customerRouter", "Express Router", "controller")
    d.obj("orders", 1050, 170, "orders", "OrderService", "service")
    d.obj("bus", 1500, 170, "events", "TypedBus", "event bus")
    d.obj("rx", 1050, 400, "prescriptionSvc", "prescription.service", "module")
    d.obj("store", 1500, 400, "storage", "IFileStorage (Local / Cloudinary)", "adapter")
    d.actor("ph", 90, 660, "Pharmacist")
    d.obj("queue", 330, 560, "queue", "PrescriptionQueue", "boundary")
    d.obj("desk", 330, 760, "orderDesk", "OrderDesk", "boundary")
    d.obj("queries", 680, 420, "queries", "OrderQueries", "service")
    d.obj("srouter", 680, 660, "staffRouter", "Express Router", "controller")
    d.obj("life", 1050, 820, "lifecycle", "OrderLifecycle", "service")
    d.obj("db", 1500, 680, "tx", "Prisma transaction (Uow)", "data access")
    d.obj("inv", 1500, 820, "inventory", "InventoryService", "service")
    d.obj("gw", 1050, 1000, "gateway", "IPaymentGateway", "adapter")
    d.obj("mail", 1500, 1000, "notifications", "NotificationService", "service")

    d.link("cust", "form", [("cust", "1: choose file (JPG, PNG or PDF), place order")], at=(40, 116))
    d.link("form", "crouter", [("form", "1.1: POST /orders, file field \"prescription\"")], at=(505, 128), anchor="middle")
    d.selfmsg("crouter", ["1.1.1: requireCustomer; upload(\"prescription\", 5 MB)"])
    d.link("crouter", "orders", [("crouter", "1.1.2: placeOrder(userId, body, file)   (COM-01)")], at=(872, 188), anchor="middle")
    d.link("orders", "bus", [("orders", "1.1.2.3 [after commit, AWAITING_RX]:"), ("orders", "      emit(prescription.pending)")], at=(1275, 128), anchor="middle")
    d.link("orders", "rx", [("orders", "1.1.2.1: readUpload(file)   (≤ 5 MB; type read from the content, FR-048, FR-049)"),
                            ("orders", "1.1.2.2: storePrescription(upload)")], at=(1060, 262))
    d.link("rx", "store", [("rx", "1.1.2.2.1: save(\"prescriptions\", encrypt(data), \".bin\")   (AES-256-GCM, NFR-016)"),
                           ("rx", "3.1.4.1: load(\"prescriptions\", fileUrl), then decrypt(…)")], at=(1180, 434))
    d.link("ph", "queue", [("ph", "2: open Prescriptions")], at=(100, 534), pts=[P("ph", "T"), (90, 560), P("queue", "L")])
    d.link("ph", "desk", [("ph", "3: open the order and its file"), ("ph", "4a [approve]: approve"), ("ph", "4b [reject]: reject(reason)")], at=(100, 790),
           pts=[P("ph", "B"), (90, 760), P("desk", "L")])
    d.link("queue", "srouter", [("queue", "2.1: GET /staff/prescriptions")], at=(450, 538), pts=[P("queue", "R"), (640, 560), P("srouter", "T", -40)])
    d.link("desk", "srouter", [("desk", "3.1: GET /staff/prescriptions/:id/file"),
                              ("desk", "4a.1: POST /staff/orders/:id/prescription/approve"),
                              ("desk", "4b.1: POST /staff/orders/:id/prescription/reject {reason}")], at=(420, 772),
           pts=[P("desk", "R"), (640, 760), P("srouter", "B", -40)])
    d.selfmsg("srouter", ["2.1.1, 3.1.1, 4.1.1: requireStaff (PHARMACIST or ADMIN, NFR-012)"], side="right", at=(780, 700))
    d.link("srouter", "queries", [("srouter", "2.1.2: pendingPrescriptions()"), ("srouter", "3.1.2: prescription(id)")], at=(690, 500))
    d.link("srouter", "rx", [("srouter", "3.1.3: loadPrescription(fileUrl)")], at=(840, 628),
           pts=[P("srouter", "R", -10), (1000, 650), P("rx", "B", -50)])
    d.link("srouter", "life", [("srouter", "4a.1.2: approvePrescription(orderId, staffId)"), ("srouter", "4b.1.2: rejectPrescription(orderId, staffId, reason)")], at=(700, 762),
           pts=[P("srouter", "B", 20), (700, 820), P("life", "L")])
    d.selfmsg("life", ["4b.1.2.1 [reason empty]: ValidationError (BR-6)", "4.1.2.1: pendingRx(): [rx PENDING and order AWAITING_RX]"], side="bottom", at=(1170, 846))
    d.link("life", "db", [("life", "4a.1.2.2: prescription.update(APPROVED, reviewedBy, reviewedAt)"),
                          ("life", "4a.1.2.3: setStatus(CONFIRMED): updateMany + statusHistory.create"),
                          ("life", "4b.1.2.2: prescription.update(REJECTED, reviewNote = reason)"),
                          ("life", "4b.1.2.5: setStatus(CANCELLED) + statusHistory.create")], at=(1090, 588),
           pts=[P("life", "T", 30), (1080, 680), P("db", "L")])
    d.link("life", "inv", [("life", "4b.1.2.3: restoreStock(uow, items, staffId)")], at=(1270, 792), anchor="middle")
    d.link("life", "gw", [("life", "4b.1.2.4 [paid by card]: refund(transactionRef, amount)")], at=(1042, 930), anchor="end")
    d.link("life", "mail", [("life", "4a / 4b.1.2.6 [after commit]:"), ("life", "      sendEmail(status_changed, …, reason?)")], at=(1170, 952),
           pts=[P("life", "R", 14), (1160, 834), (1160, 1000), P("mail", "L")])
    d.link("life", "bus", [("life", "4a / 4b.1.2.7 [after commit]: emit(order.status)")], at=(1696, 560), anchor="end",
           pts=[P("life", "R", -14), (1320, 806), (1320, 740), (1700, 740), (1700, 170), P("bus", "R")])
    d.note(40, 920, 560,
           "Failure paths\n"
           "[file missing, empty, over 5 MB or not JPG / PNG / PDF] 1.1.2.1 throws ValidationError;\n"
           "    no order is created.\n"
           "[already reviewed, or order no longer AWAITING_RX] 4.1.2.1 throws InvalidTransition;\n"
           "    nothing changes (BR-1, NFR-004).\n"
           "[gateway refuses the refund] 4b.1.2.4 throws and the whole rejection rolls back.\n"
           "Approving is the only way out of AWAITING_RX (FR-054); staff cannot skip it (FR-056).")
    d.write()


# ====================================================================== COM-03 process order, stock and alerts
def com03():
    d = Com(
        "COM-03-ProcessOrderAndUpdateInventory",
        "COM-03 — Process Order and Update Inventory (communication diagram, TypeScript build)",
        "Corresponds to SD-12 (status change, notifications), SD-10 (stock). Use cases UC-10, UC-06 (stock), UC-16 / UC-11 (restore). FR-046, FR-057 – FR-060, FR-071, FR-072, FR-074, FR-079, FR-080; NFR-026, NFR-027, NFR-033.\n"
        "Code: components/desk/order-detail.tsx → POST /api/v1/staff/orders/:id/status → order-lifecycle.service.ts; inventory.service.ts, stock-alert.service.ts (Observer), notification.service.ts, jobs/queue.ts, realtime/socket.ts.\n" + LEGEND,
        1780, 1080,
    )
    P = d.P
    d.actor("ph", 90, 170, "Pharmacist")
    d.obj("desk", 330, 170, "orderDesk", "OrderDesk", "boundary")
    d.obj("router", 700, 170, "staffRouter", "Express Router", "controller")
    d.obj("bus", 1150, 170, "events", "TypedBus", "event bus")
    d.obj("io", 1520, 170, "io", "Socket.IO Server", "realtime")
    d.obj("tracker", 1520, 330, "tracker", "OrderTracker", "boundary")
    d.obj("life", 700, 450, "lifecycle", "OrderLifecycle", "service", w=230)
    d.obj("db", 1150, 450, "tx", "Prisma transaction (Uow)", "data access")
    d.obj("mail", 250, 450, "notifications", "NotificationService", "service")
    d.obj("boss", 250, 640, "boss", "PgBoss (send-email job)", "job queue")
    d.obj("smtp", 250, 830, "mailer", "INotificationService (SMTP / outbox)", "adapter")
    d.obj("orders", 700, 720, "orders", "OrderService", "service")
    d.obj("inv", 1150, 720, "inventory", "InventoryService", "service")
    d.obj("audit", 1560, 720, "audit", "audit.service", "module")
    d.obj("alert", 1150, 930, "stockAlert", "StockAlertService : IStockObserver", "observer")

    d.link("ph", "desk", [("ph", "1: choose the next status (+ note)")], at=(40, 116))
    d.link("desk", "router", [("desk", "1.1: POST /staff/orders/:id/status {status, note}")], at=(515, 128), anchor="middle")
    d.selfmsg("router", ["1.1.1: requireStaff (PHARMACIST or ADMIN)"])
    d.link("router", "life", [("router", "1.1.2: advance(orderId, staffId, target, note)")], at=(692, 300), anchor="end")
    d.selfmsg("life", ["1.1.2.2 [not AWAITING_RX]: target = allowedNext(current)?   (domain/rules.ts, FR-059)"], side="bottom", at=(470, 494))
    d.link("life", "db", [("life", "1.1.2.1: order.findUnique(orderId, include user)"),
                          ("life", "1.1.2.3 [DELIVERED, cash on delivery]: payment.create(PAID)  (FR-046)"),
                          ("life", "1.1.2.4: order.updateMany(where status unchanged)"),
                          ("life", "      + statusHistory.create   (FR-060)")], at=(830, 372))
    d.link("life", "bus", [("life", "1.1.2.5 [after commit]: emit(order.status)")], at=(770, 278),
           pts=[P("life", "T", 60), (760, 300), (1110, 300), P("bus", "B", -40)])
    d.link("bus", "io", [("bus", "1.1.2.5.1: order:status → room user:<id>;"), ("bus", "      order:updated → room staff")], at=(1335, 114), anchor="middle")
    d.link("io", "tracker", [("io", "1.1.2.5.1.1: order:status"), ("io", "      (customer's live timeline, FR-062)")], at=(1530, 232))
    d.link("life", "mail", [("life", "1.1.2.6 [after commit]:"), ("life", "      sendEmail(status_changed, …)  (FR-079)")], at=(470, 404), anchor="middle")
    d.link("mail", "boss", [("mail", "1.1.2.6.1: send(\"send-email\", job, retryLimit 3)   (NFR-026)")], at=(260, 534))
    d.link("boss", "smtp", [("boss", "1.1.2.6.1.1 (worker): deliver(job) → send({to, subject, text})")], at=(260, 724))
    d.link("orders", "inv", [("orders", "2: reduceStock(uow, items, userId)"), ("orders", "      (checkout, COM-01 1.1.2.9)")], at=(925, 680), anchor="middle")
    d.link("life", "inv", [("life", "3: restoreStock(uow, items, userId)   (cancel or reject)")], at=(775, 580),
           pts=[P("life", "B", 60), (760, 600), (1110, 600), P("inv", "T", -40)])
    d.link("inv", "db", [("inv", "2.1 *[each item]: UPDATE inventory SET qty = qty − n WHERE qty ≥ n   (NFR-027)"),
                         ("inv", "3.1 *[each item]: inventory.update(quantityInStock + n)")], at=(1160, 512))
    d.link("inv", "audit", [("inv", "2.2 / 3.2 *[each item]: recordAudit(tx, userId, INVENTORY,"), ("inv", "      productId, STOCK_OUT | STOCK_RETURN, before, after)")], at=(1380, 760), anchor="middle")
    d.link("inv", "alert", [("inv", "2.3 / 3.3 *[each item]: onStockChanged(uow, productId)   (Observer)")], at=(1160, 812))
    d.link("alert", "db", [("alert", "2.3.1 [qty ≤ reorder level, no open alert]: stockAlert.create"),
                           ("alert", "3.3.1 [qty > reorder level, open alert]: stockAlert.update(isResolved)")], at=(1690, 560), anchor="end",
           pts=[P("alert", "R", -8), (1700, 922), (1700, 450), P("db", "R")])
    d.link("alert", "bus", [("alert", "2.3.2 [alert opened, after commit]: emit(stock.low)")], at=(1740, 900), anchor="end",
           pts=[P("alert", "R", 8), (1750, 938), (1750, 100), (1170, 100), P("bus", "T", 20)])
    d.link("alert", "mail", [("alert", "2.3.3 [alert opened, after commit]: sendEmail(low_stock, adminEmail)   (FR-080)")], at=(500, 1010),
           pts=[P("alert", "B"), (1150, 1030), (60, 1030), (60, 450), P("mail", "L")])
    d.note(440, 830, 520,
           "Failure paths\n"
           "[order is AWAITING_RX] advance() throws InvalidTransition (FR-056, NFR-004).\n"
           "[target is not the next status] 1.1.2.2 fails: InvalidTransition (FR-059).\n"
           "[someone changed the order first] 1.1.2.4 updates 0 rows: InvalidTransition.\n"
           "[stock below n] 2.1 updates no row: InsufficientStock; the checkout rolls back.\n"
           "A status change never changes stock: only 2 (checkout) and 3 (cancel) do.")
    d.write()


# ====================================================================== COM-04 products and restock
def com04():
    d = Com(
        "COM-04-ManageProductsAndInventory",
        "COM-04 — Manage Products and Inventory (communication diagram, TypeScript build)",
        "Corresponds to SD-09, SD-10 part C. Use cases UC-08, UC-09. FR-064 – FR-070, FR-074; NFR-007, NFR-012, NFR-033.\n"
        "Code: components/desk/products.tsx (ProductForm, ProductsDesk) → /api/v1/admin/products (admin.controller.ts) → product-admin.service.ts;\n"
        "components/desk/inventory.tsx (InventoryDesk) → /api/v1/staff/inventory/:productId/restock (staff.controller.ts) → inventory.service.ts.\n" + LEGEND,
        1720, 1060,
    )
    P = d.P
    d.actor("admin", 90, 190, "Admin")
    d.obj("form", 340, 170, "productForm", "ProductForm", "boundary")
    d.obj("list", 340, 320, "productsDesk", "ProductsDesk", "boundary")
    d.obj("arouter", 740, 245, "adminRouter", "Express Router", "controller")
    d.obj("prod", 740, 480, "products", "ProductAdminService", "service", w=220)
    d.obj("store", 300, 480, "storage", "IFileStorage", "adapter")
    d.obj("db", 1250, 480, "tx", "Prisma transaction (Uow)", "data access")
    d.obj("audit", 1250, 700, "audit", "audit.service", "module")
    d.obj("alert", 1250, 900, "stockAlert", "StockAlertService : IStockObserver", "observer")
    d.actor("staff", 90, 880, "Pharmacist / Admin")
    d.obj("invdesk", 340, 880, "inventoryDesk", "InventoryDesk", "boundary")
    d.obj("srouter", 740, 880, "staffRouter", "Express Router", "controller")
    d.obj("inv", 740, 700, "inventory", "InventoryService", "service")

    d.link("admin", "form", [("admin", "1a [add]: save new product (fields, image)"), ("admin", "1b [edit]: save changes")], at=(40, 110),
           pts=[P("admin", "T"), (90, 170), P("form", "L")])
    d.link("admin", "list", [("admin", "2: hide / restore a product")], at=(100, 296), pts=[P("admin", "B"), (90, 320), P("list", "L")])
    d.link("form", "arouter", [("form", "1a.1: POST /admin/products (multipart)"), ("form", "1b.1: PUT /admin/products/:id (multipart)")], at=(440, 130),
           pts=[P("form", "R"), (700, 170), P("arouter", "T", -40)])
    d.link("list", "arouter", [("list", "2.1: POST /admin/products/:id/hide | restore")], at=(440, 330), pts=[P("list", "R"), (700, 320), P("arouter", "B", -40)])
    d.selfmsg("arouter", ["1a.1.1, 1b.1.1, 2.1.1: requireAdmin (NFR-012)"], side="right", at=(850, 240))
    d.link("arouter", "prod", [("arouter", "1a.1.2: create(body, file, adminId)"),
                               ("arouter", "1b.1.2: update(productId, body, file, adminId)"),
                               ("arouter", "2.1.2: setActive(productId, active, adminId)")], at=(750, 326))
    d.selfmsg("prod", ["1a.1.2.1 / 1b.1.2.1: validate(body)   (FR-065)"], side="top", at=(816, 430))
    d.link("prod", "store", [("prod", "1a.1.2.2 / 1b.1.2.2 [new image]:"), ("prod", "      save(\"products\", buffer, ext)")], at=(520, 500), anchor="middle")
    d.link("prod", "db", [("prod", "1a.1.2.3 [valid]: product.create + inventory(stock, reorder level, expiry)"),
                          ("prod", "1b.1.2.3 [valid]: product.update + inventory.update"),
                          ("prod", "2.1.2.1: product.update(isActive)   (hidden, not deleted)")], at=(1000, 386), anchor="middle")
    d.link("prod", "audit", [("prod", "1a.1.2.4: recordAudit(PRODUCT, CREATE, null, new)"),
                             ("prod", "1b.1.2.4: recordAudit(PRODUCT, UPDATE, before, after)"),
                             ("prod", "2.1.2.2: recordAudit(PRODUCT, DELETE | RESTORE, before, after)")], at=(830, 520),
           pts=[P("prod", "B", 70), (810, 560), (1290, 560), P("audit", "T", 40)])
    d.link("prod", "alert", [("prod", "1a.1.2.5 / 1b.1.2.5: checkLowStock(uow, productId)")], at=(630, 1008),
           pts=[P("prod", "B", -70), (670, 600), (610, 600), (610, 1030), (1250, 1030), P("alert", "B")])
    d.link("staff", "invdesk", [("staff", "3: restock(received quantity)")], at=(40, 830))
    d.link("invdesk", "srouter", [("invdesk", "3.1: POST /staff/inventory/"), ("invdesk", "      :productId/restock {quantity}")], at=(446, 838))
    d.selfmsg("srouter", ["3.1.1: requireStaff"], side="right")
    d.link("srouter", "inv", [("srouter", "3.1.2: restock(productId, quantity, staffId)")], at=(750, 780))
    d.selfmsg("inv", ["3.1.2.1: [whole number, 1 … 100 000] else ValidationError (FR-070)"], side="left", at=(626, 690), anchor="end")
    d.link("inv", "db", [("inv", "3.1.2.2: inventory.update(quantityInStock + quantity)")], at=(820, 610),
           pts=[P("inv", "T", 60), (800, 630), (1180, 630), P("db", "B", -70)])
    d.link("inv", "audit", [("inv", "3.1.2.3: recordAudit(INVENTORY, RESTOCK, before, after)")], at=(850, 676))
    d.link("inv", "alert", [("inv", "3.1.2.4: onStockChanged(uow, productId)")], at=(1068, 790),
           pts=[P("inv", "R", 14), (1060, 714), (1060, 900), P("alert", "L")])
    d.link("alert", "db", [("alert", "3.1.2.4.1 [qty > reorder level, open alert]: stockAlert.update(isResolved)"),
                           ("alert", "1a / 1b.1.2.5.1 [qty ≤ reorder level, no open alert]: stockAlert.create")], at=(1670, 640), anchor="end",
           pts=[P("alert", "R"), (1680, 900), (1680, 480), P("db", "R")])
    d.note(1210, 110, 450,
           "Failure paths\n"
           "[not ADMIN] requireAdmin answers 403; nothing else is sent.\n"
           "[invalid fields or image] validate() returns field errors:\n"
           "    ValidationError, HTTP 422; nothing is saved (FR-065).\n"
           "[quantity ≤ 0 or not a whole number] 3.1.2.1 fails (FR-070).\n"
           "Every change and its audit row commit together (NFR-033).")
    d.write()


# ====================================================================== COM-05 register, verify, log in
def com05():
    d = Com(
        "COM-05-RegistrationAndLogin",
        "COM-05 — Customer Registration and Login (communication diagram, TypeScript build)",
        "Corresponds to SD-01, SD-02 part A. Use cases UC-01, UC-02. FR-001 – FR-004, FR-007 – FR-011, FR-075, FR-077; NFR-009, NFR-015.\n"
        "Code: (auth)/register/register-form.tsx, verify/verify-screen.tsx, login/login-form.tsx → /api/v1/auth (auth.controller.ts) → account.service.ts, session.service.ts, lib/security.ts.\n" + LEGEND,
        1720, 1040,
    )
    P = d.P
    d.actor("guest", 90, 440, "Guest / Customer")
    d.obj("reg", 340, 200, "registerForm", "RegisterForm", "boundary")
    d.obj("ver", 340, 440, "verifyScreen", "VerifyScreen", "boundary")
    d.obj("login", 340, 690, "loginForm", "LoginForm", "boundary")
    d.obj("router", 700, 440, "authRouter", "Express Router", "controller", w=200)
    d.obj("acc", 1080, 440, "accounts", "AccountService", "service", w=200)
    d.obj("users", 1500, 440, "users", "UserRepository", "repository")
    d.obj("sec", 1080, 170, "security", "lib/security.ts", "library")
    d.obj("db", 1500, 170, "tx", "Prisma (transaction)", "data access")
    d.obj("mail", 1500, 770, "notifications", "NotificationService", "service")
    d.obj("sess", 1080, 900, "sessions", "SessionService", "service")

    d.link("guest", "reg", [("guest", "1: submit(fullName, email, phone,"), ("guest", "      password, confirm)")], at=(100, 150), pts=[P("guest", "T"), (90, 200), P("reg", "L")])
    d.link("guest", "ver", [("guest", "2: open the e-mailed link (token)")], at=(135, 404), pts=[P("guest", "R", -2), P("ver", "L")])
    d.link("guest", "login", [("guest", "3: submit(email, password)")], at=(100, 704), pts=[P("guest", "B"), (90, 690), P("login", "L")])
    d.link("reg", "router", [("reg", "1.1: POST /auth/register")], at=(450, 178), pts=[P("reg", "R"), (660, 200), P("router", "T", -40)])
    d.link("ver", "router", [("ver", "2.1: POST /auth/verify {token}")], at=(505, 404), anchor="middle")
    d.link("login", "router", [("login", "3.1: POST /auth/login")], at=(450, 668), pts=[P("login", "R"), (660, 690), P("router", "B", -40)])
    d.link("router", "acc", [("router", "1.1.2: register(body)"), ("router", "2.1.2: verifyEmail(token)"), ("router", "3.1.2: authenticate(email, password)")], at=(890, 392), anchor="middle")
    d.selfmsg("acc", ["1.1.2.1: validate fields; passwordProblems(password)"], side="top", at=(1134, 384))
    d.link("acc", "users", [("acc", "1.1.2.2: byEmail(email)"),
                            ("acc", "1.1.2.4 [new e-mail]: insert(user, isActive = false)"),
                            ("acc", "1.1.2.6: expireTokens; addToken(userId, hashToken(raw),"),
                            ("acc", "      EMAIL_VERIFICATION, + 24 h)"),
                            ("acc", "2.1.2.1: findToken(hashToken(token), EMAIL_VERIFICATION)"),
                            ("acc", "2.1.2.2 [unused, not expired]: useToken(id); update(isActive = true)"),
                            ("acc", "3.1.2.1: byEmail(email)"),
                            ("acc", "3.1.2.3a [wrong password]: failedLoginCount + 1"),
                            ("acc", "3.1.2.4a [5th failure]: update(lockedUntil = now + 15 min)"),
                            ("acc", "3.1.2.3b [right, active]: update(failedLoginCount = 0)")], at=(1300, 454), anchor="middle")
    d.link("acc", "sec", [("acc", "1.1.2.3 [new e-mail]: hashPassword(password)   (bcrypt, NFR-009)"),
                          ("acc", "3.1.2.2 [not locked]: verifyPassword(hash, password)")], at=(1072, 230), anchor="end")
    d.link("acc", "db", [("acc", "1.1.2.5 [new e-mail]: cart.create(userId)   (FR-003)")], at=(1100, 280),
           pts=[P("acc", "T", -60), (1020, 300), (1460, 300), P("db", "B", -40)])
    d.link("acc", "mail", [("acc", "1.1.2.7: sendEmail(verify, email, link with raw token)   (FR-075)"),
                           ("acc", "3.1.2.5a [5th failure]: sendEmail(locked, email)   (FR-077)")], at=(1060, 734),
           pts=[P("acc", "B", -40), (1040, 770), P("mail", "L")])
    d.link("router", "sess", [("router", "3.1.3 [authenticated]: issue(user)")], at=(730, 876), pts=[P("router", "B", 20), (720, 900), P("sess", "L")])
    d.link("sess", "db", [("sess", "3.1.3.1: refreshToken.create(hashToken(raw), familyId, + 7 days)")], at=(1620, 864), anchor="end",
           pts=[P("sess", "R", -12), (1670, 888), (1670, 170), P("db", "R")])
    d.link("sess", "sec", [("sess", "3.1.3.2: signAccessToken(sub, role, name)   (JWT, 15 min)")], at=(1350, 100), anchor="middle",
           pts=[P("sess", "R", 12), (1630, 912), (1630, 120), (1080, 120), P("sec", "T")])
    d.selfmsg("router", ["1.1.1, 2.1.1, 3.1.1: authLimiter (20 tries / 15 min)", "3.1.4: set httpOnly cookies ac_at + ac_rt;", "      reply redirectTo = homeFor(role)   (FR-009)"], side="bottom", at=(760, 486))
    d.note(40, 900, 560,
           "Failure paths\n"
           "[invalid field or weak password] 1.1.2.1 returns field errors: HTTP 422.\n"
           "[e-mail already registered] 1.1.2.2 finds a user: 1.1.2.3 – 1.1.2.7 are not sent.\n"
           "[token used or expired] 2.1.2.2 is not sent: TokenError.\n"
           "[locked, unverified or deactivated] AccountUnavailable; [wrong password]\n"
           "    InvalidCredentials. No session is issued.")
    d.write()


if __name__ == "__main__":
    com01()
    com02()
    com03()
    com04()
    com05()
