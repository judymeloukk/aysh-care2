"""
SE diagrams that complete the Phase-2 set for SRS v2.2 (the TypeScript build): one activity and one sequence
diagram for every use case, as the course asks, and the use case diagram with the separate Pharmacist role.

    python docs/diagrams/build_se.py          ->  docs/se/diagrams/*.drawio (editable) and *.svg

UCD-02          use case diagram v2.2 (Pharmacist separated from Admin, FR-083)
AD-04 … AD-09   activity diagrams for UC-01, UC-02, UC-19, UC-08, UC-09 (+UC-17), UC-12, UC-20
SD-13 … SD-16   design sequence diagrams for UC-19, UC-20, UC-12, UC-08 A4 (categories)
SSD-13 … SSD-16 their system sequence diagrams

Every class, route and operation named here exists in server/ or src/ (checked against the code on 13 Dec 2026);
use case steps and alternative flows follow SRS v2.2 section 8.
"""
from __future__ import annotations

import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from uml_kit import UCD, Act, Seq  # noqa: E402

OUT = pathlib.Path(__file__).resolve().parents[1] / "se" / "diagrams"


# ====================================================================== helpers
def X(a: Act, lane: int, slot: float) -> float:
    return a.lane_x(lane) + slot * a.lanes[lane][1]


def Y(a: Act, row: float) -> float:
    return a.y0 + row * a.ROW


def nd(a: Act, nid: str) -> dict:
    return a.nodes[nid]


def loop_left(a: Act, src: str, dst: str, gx: float, label: str = "", **k) -> None:
    """Back-edge along a gutter on the left: leaves src on its left side, enters dst on its left side."""
    a.flow(src, dst, label, via=[(gx, nd(a, src)["cy"]), (gx, nd(a, dst)["cy"])], exit="left", entry="left", **k)


# ====================================================================== AD-04
def ad04() -> Act:
    a = Act(
        "AD-04 Register Account",
        "AD-04  Activity diagram: Register Account",
        "UC-01 (the e-mail goes through the Email Service). FR-001 – FR-004, FR-075; NFR-009, NFR-015. Alternative flows: A1 e-mail already registered, A2 invalid field or weak password,\n"
        "A3 link expired. Code: AccountService.register, verifyEmail, resendVerification (server/services/account.service.ts).",
        [("Guest", 290), ("Aysh Care System", 520), ("Email Service", 240)],
        rows=13,
    )
    a.node("s", "start", 0, 0)
    a.node("form", "action", 0, 1, "Click Register; enter full name, e-mail, phone, password and confirmation")
    a.node("val", "action", 1, 2, "Validate the fields and the password policy (FR-002); look up the e-mail")
    a.node("ok", "decision", 1, 3, "Data valid?")
    a.node("err", "action", 1, 4.1, "Show the error next to each field; keep the entries", slot=0.14, w=128)
    a.node("dup", "action", 1, 4.1, "Show “already registered” with Log In and Forgot Password", slot=0.86, w=128)
    a.node("dupend", "flowend", 1, 5.1, slot=0.86)
    a.node("create", "action", 1, 4.3, "Create the account: role CUSTOMER, inactive, with an empty cart (FR-003)")
    a.node("tok", "action", 1, 5.4, "Issue a verification token valid for 24 hours; store only its SHA-256 hash")
    a.node("mail", "action", 2, 6.5, "Send the verification e-mail with the link (UC-18, job queue)")
    a.node("open", "action", 0, 7.6, "Open the link from the e-mail")
    a.node("link", "decision", 1, 8.6, "Link valid?")
    a.node("resend", "action", 0, 9.6, "Ask for a new link (Resend verification)")
    a.node("bad", "action", 1, 9.6, "Show “link not valid or already used”", slot=0.86, w=128)
    a.node("badend", "flowend", 1, 10.5, slot=0.86)
    a.node("act", "action", 1, 9.9, "Mark the token used and activate the account (one transaction)")
    a.node("done", "action", 0, 11, "See “Your account is active”; log in (UC-02)")
    a.node("e", "end", 0, 12)

    a.flow("s", "form")
    a.flow("form", "val")
    a.flow("val", "ok")
    a.flow("ok", "err", "[A2: invalid field\nor weak password]")
    loop_left(a, "err", "form", X(a, 0, 0.05))
    a.flow("ok", "dup", "[A1: e-mail\nalready registered]")
    a.flow("dup", "dupend")
    a.flow("ok", "create", "[valid]")
    a.flow("create", "tok")
    a.flow("tok", "mail")
    a.flow("mail", "open")
    a.flow("open", "link")
    a.flow("link", "resend", "[A3: expired]")
    a.flow("resend", "tok", back="left", off=14)
    a.flow("link", "bad", "[unknown or\nalready used]")
    a.flow("bad", "badend")
    a.flow("link", "act", "[valid]")
    a.flow("act", "done")
    a.flow("done", "e")
    return a


# ====================================================================== AD-05
def ad05() -> Act:
    a = Act(
        "AD-05 Log In",
        "AD-05  Activity diagram: Log In",
        "UC-02 (extended by UC-19; the lock e-mail goes through the Email Service). FR-007 – FR-011, FR-013, FR-014, FR-077, FR-083; NFR-009, NFR-012. Alternative flows: A1 wrong credentials\n"
        "(5th failure in a row locks the account for 15 minutes and e-mails the user), A2 unverified or deactivated, A3 forgot password. Code: AccountService.authenticate, SessionService.issue.",
        [("User (Customer, Pharmacist or Admin)", 330), ("Aysh Care System", 760)],
        rows=13,
    )
    M, ERR, REF = 0.45, 0.78, 0.2
    a.node("s", "start", 0, 0)
    a.node("enter", "action", 0, 1, "Enter e-mail and password; click Log In")
    a.node("find", "action", 1, 2, "Find the account by e-mail (at most 20 tries per 15 minutes)", slot=M)
    a.node("found", "decision", 1, 3, "Account found?", slot=M)
    a.node("locked", "decision", 1, 4.1, "Locked until a later time?", slot=M)
    a.node("lockmsg", "action", 1, 5.0, "Refuse: “Locked, try again after hh:mm”", slot=REF, w=150)
    a.node("lockend", "flowend", 1, 5.85, slot=REF)
    a.node("pw", "decision", 1, 5.3, "Password matches the stored hash?", slot=M)
    a.node("count", "action", 1, 6.3, "Add 1 to the failure count", slot=ERR, w=150)
    a.node("fifth", "decision", 1, 7.3, "5th failure in a row?", slot=ERR)
    a.node("lock", "action", 1, 8.3, "Lock the account for 15 minutes; reset the count; e-mail the user (UC-18)", slot=ERR, w=170)
    a.node("m", "merge", 1, 9.3, slot=ERR)
    a.node("inv", "action", 1, 10.1, "Answer “Invalid e-mail or password”", slot=ERR, w=170)
    a.node("active", "decision", 1, 6.4, "Account active?", slot=M)
    a.node("inact", "action", 1, 7.0, "Refuse with the reason (not verified or deactivated)", slot=REF, w=150)
    a.node("inactend", "flowend", 1, 7.8, slot=REF)
    a.node("sess", "action", 1, 7.6, "Reset the failure count; start the session: access token 15 min, refresh token 7 days (httpOnly cookies)", slot=M, w=220)
    a.node("home", "action", 0, 8.7, "See the start page of the role: /medicine, /staff or /admin (FR-009)")
    a.node("e", "end", 0, 9.6)
    a.node("forgot", "decision", 0, 11, "Forgot the password?")
    a.node("reset", "action", 0, 12, "Reset the password (UC-19, AD-06), then log in again", w=210)

    a.flow("s", "enter")
    a.flow("enter", "find")
    a.flow("find", "found")
    a.flow("found", "m", "[no]", via=[(X(a, 1, 0.97), Y(a, 3)), (X(a, 1, 0.97), Y(a, 9.3))], exit="right", entry="right")
    a.flow("found", "locked", "[yes]")
    a.flow("locked", "lockmsg", "[yes]")
    a.flow("lockmsg", "lockend")
    a.flow("locked", "pw", "[no]")
    a.flow("pw", "count", "[no: A1]")
    a.flow("count", "fifth")
    a.flow("fifth", "lock", "[yes]")
    a.flow("fifth", "m", "[no]", via=[(X(a, 1, 0.645), Y(a, 7.3)), (X(a, 1, 0.645), Y(a, 9.3))], exit="left", entry="left")
    a.flow("lock", "m")
    a.flow("m", "inv")
    a.flow("pw", "active", "[yes]")
    a.flow("active", "inact", "[no: A2]")
    a.flow("inact", "inactend")
    a.flow("active", "sess", "[yes]")
    a.flow("sess", "home")
    a.flow("home", "e")
    a.flow("inv", "forgot")
    a.flow("forgot", "enter", "[no]", back="left", off=16)
    a.flow("forgot", "reset", "[yes: A3]")
    return a


# ====================================================================== AD-06
def ad06() -> Act:
    a = Act(
        "AD-06 Reset Password",
        "AD-06  Activity diagram: Reset Password",
        "UC-19 (extends UC-02; the link is e-mailed through the Email Service). FR-012, FR-076; NFR-009, NFR-015. Alternative flow: A1 link expired or already used. The answer never shows whether an\n"
        "account exists. Code: AccountService.requestPasswordReset, checkResetToken, resetPassword; SessionService.revokeAllForUser.",
        [("User (Customer, Pharmacist or Admin)", 320), ("Aysh Care System", 640), ("Email Service", 240)],
        rows=15,
    )
    a.node("s", "start", 0, 0)
    a.node("ask", "action", 0, 1, "Click Forgot Password; enter the e-mail")
    a.node("look", "action", 1, 2, "Look up the account by e-mail")
    a.node("exists", "decision", 1, 3, "Account exists?")
    a.node("tok", "action", 1, 4, "Expire older reset links; issue a token valid for 30 minutes (only its hash is stored)")
    a.node("mail", "action", 2, 5, "Send the reset e-mail with the link (UC-18, job queue)")
    a.node("m", "merge", 1, 6)
    a.node("ans", "action", 1, 7, "Answer “If an account uses this address, we sent a link valid for 30 minutes”")
    a.node("open", "action", 0, 8, "Open the link from the e-mail")
    a.node("valid", "decision", 1, 9, "Link valid and unused?")
    a.node("refuse", "action", 1, 10, "Refuse the link; offer a new request", slot=0.86, w=140)
    a.node("newpw", "action", 0, 10, "Enter the new password twice")
    a.node("policy", "decision", 1, 11, "Meets the policy and matches?")
    a.node("perr", "action", 1, 11, "Show the error next to the field", slot=0.13, w=120)
    a.node("save", "action", 1, 12, "In one transaction: store the new hash, mark the token used, clear the lock; then end every session of the user", w=280)
    a.node("login", "action", 0, 13, "Log in with the new password (UC-02)")
    a.node("e", "end", 0, 14)

    a.flow("s", "ask")
    a.flow("ask", "look")
    a.flow("look", "exists")
    a.flow("exists", "m", "[no: nothing is sent]", via=[(X(a, 1, 0.2), Y(a, 3)), (X(a, 1, 0.2), Y(a, 6))])
    a.flow("exists", "tok", "[yes]")
    a.flow("tok", "mail")
    a.flow("mail", "m", via=[(nd(a, "mail")["cx"], Y(a, 6))])
    a.flow("m", "ans")
    a.flow("ans", "open")
    a.flow("open", "valid")
    a.flow("valid", "refuse", "[A1: expired or used]")
    a.flow("refuse", "ask", via=[(X(a, 2, 0.97), nd(a, "refuse")["cy"]), (X(a, 2, 0.97), nd(a, "ask")["cy"])], exit="right", entry="right")
    a.flow("valid", "newpw", "[yes]")
    a.flow("newpw", "policy")
    a.flow("policy", "perr", "[no]")
    loop_left(a, "perr", "newpw", X(a, 0, 0.05))
    a.flow("policy", "save", "[yes]")
    a.flow("save", "login")
    a.flow("login", "e")
    return a


# ====================================================================== AD-07
def ad07() -> Act:
    a = Act(
        "AD-07 Manage Products",
        "AD-07  Activity diagram: Manage Products (add, edit, hide or restore)",
        "UC-08 basic flow, A1 edit, A2 delete (soft: hidden, kept for past orders), A3 invalid data; categories (A4) are in AD-08. FR-064 – FR-067, FR-074; NFR-007.\n"
        "Admin only (FR-083). Code: ProductAdminService.validate, create, update, setActive (server/services/product-admin.service.ts).",
        [("Admin", 380), ("Aysh Care System", 660)],
        rows=13,
    )
    a.node("s", "start", 0, 0, slot=0.38)
    a.node("open", "action", 0, 1, "Open Admin › Products", slot=0.38)
    a.node("list", "action", 1, 2, "List the products with search and filters (name, category, status)", slot=0.45)
    a.node("what", "decision", 0, 3, "Action?", slot=0.38)
    a.node("form", "action", 0, 4.4, "Fill in the form: name, category, manufacturer, description, price, dosage form, image, stock (new only), reorder level, expiry date, Rx flag", slot=0.38, w=230)
    a.node("conf", "action", 0, 4.2, "Confirm hiding or restoring", slot=0.86, w=96)
    a.node("val", "action", 1, 5.6, "Validate the fields (price > 0, expiry in the future, stock ≥ 0); check the image (JPG, PNG or WebP, ≤ 2 MB)", slot=0.45, w=240)
    a.node("ok", "decision", 1, 6.7, "Valid?", slot=0.45)
    a.node("err", "action", 1, 6.7, "Highlight the invalid fields; keep the form", slot=0.12, w=120)
    a.node("img", "action", 1, 7.7, "Store the image (Cloudinary, or the local disk in development)", slot=0.45)
    a.node("save", "action", 1, 8.8, "One transaction: save the product and its stock record (a price change affects carts and new orders only); audit entry; low-stock check (UC-17)", slot=0.45, w=260)
    a.node("hide", "action", 1, 5.3, "Set is_active false (hidden from the store) or true; write the audit entry", slot=0.86, w=150)
    a.node("m", "merge", 1, 9.9, slot=0.45)
    a.node("see", "action", 0, 10.6, "See the updated list; the store shows the change at once", slot=0.38)
    a.node("e", "end", 0, 11.5, slot=0.38)

    a.flow("s", "open")
    a.flow("open", "list")
    a.flow("list", "what")
    a.flow("what", "form", "[add, or edit: A1]")
    a.flow("what", "conf", "[hide or\nrestore: A2]")
    a.flow("conf", "hide")
    a.flow("form", "val")
    a.flow("val", "ok")
    a.flow("ok", "err", "[no: A3]")
    loop_left(a, "err", "form", X(a, 0, 0.03))
    a.flow("ok", "img", "[yes]")
    a.flow("img", "save")
    a.flow("save", "m")
    a.flow("hide", "m", via=[(nd(a, "hide")["cx"], Y(a, 9.9))])
    a.flow("m", "see")
    a.flow("see", "e")
    return a


# ====================================================================== AD-08
def ad08() -> Act:
    a = Act(
        "AD-08 Manage Categories",
        "AD-08  Activity diagram: Manage Categories",
        "UC-08 A4: add, rename or remove a category; duplicate names and removal of a non-empty category are refused. FR-068, FR-074. Admin only (FR-083).\n"
        "Code: ProductAdminService.addCategory, renameCategory, deleteCategory (server/services/product-admin.service.ts).",
        [("Admin", 360), ("Aysh Care System", 700)],
        rows=11,
    )
    a.node("s", "start", 0, 0)
    a.node("open", "action", 0, 1, "Open Admin › Categories")
    a.node("list", "action", 1, 2, "List the categories", slot=0.42)
    a.node("what", "decision", 0, 3, "Action?")
    a.node("form", "action", 0, 4, "Enter the name and an optional description; Save")
    a.node("check", "action", 1, 5, "Check the name: required, at most 80 characters, no other category with the same name (any letter case)", slot=0.42, w=250)
    a.node("ok", "decision", 1, 6, "Valid?", slot=0.42)
    a.node("err", "action", 1, 6, "Show “A category named … already exists” or the field error", slot=0.12, w=124)
    a.node("save", "action", 1, 7, "Save (create or rename) and write the audit entry", slot=0.42)
    a.node("conf", "action", 1, 4, "Confirm the removal", slot=0.8, w=120)
    a.node("cnt", "decision", 1, 5.1, "Category has products?", slot=0.8)
    a.node("del", "action", 1, 6.4, "Delete the category; write the audit entry", slot=0.8, w=130)
    a.node("refuse", "action", 1, 7.2, "Refuse: “contains products (n); move or delete them first”", slot=0.8, w=130)
    a.node("rend", "flowend", 1, 8.1, slot=0.8)
    a.node("m", "merge", 1, 8.4, slot=0.42)
    a.node("see", "action", 0, 9.2, "See the updated list")
    a.node("e", "end", 0, 10)

    a.flow("s", "open")
    a.flow("open", "list")
    a.flow("list", "what")
    a.flow("what", "form", "[add or rename]")
    a.flow("what", "conf", "[remove]", via=[(nd(a, "what")["cx"] + nd(a, "what")["w"] / 2 + 0.01, Y(a, 3)), (nd(a, "conf")["cx"], Y(a, 3))], exit="right")
    a.flow("form", "check")
    a.flow("check", "ok")
    a.flow("ok", "err", "[no]")
    loop_left(a, "err", "form", X(a, 0, 0.05))
    a.flow("ok", "save", "[yes]")
    a.flow("save", "m")
    a.flow("conf", "cnt")
    a.flow("cnt", "del", "[no]")
    a.flow("cnt", "refuse", "[yes]", via=[(X(a, 1, 0.985), Y(a, 5.1)), (X(a, 1, 0.985), Y(a, 7.2))], exit="right", entry="right")
    a.flow("refuse", "rend")
    a.flow("del", "m", via=[(X(a, 1, 0.64), Y(a, 6.4)), (X(a, 1, 0.64), Y(a, 8.4))], exit="left", entry="right")
    a.flow("m", "see")
    a.flow("see", "e")
    return a


# ====================================================================== AD-09
def ad09() -> Act:
    a = Act(
        "AD-09 Manage Inventory",
        "AD-09  Activity diagram: Manage Inventory (restock) with the low-stock alert",
        "UC-09 (UC-17 resolves or opens the alert). FR-069, FR-070, FR-071, FR-074, FR-083 (Pharmacist or Admin). Alternative flow: A1 quantity ≤ 0.\n"
        "Code: InventoryService.restock, StockAlertService.onStockChanged (Observer, PAT-01).",
        [("Pharmacist or Admin", 330), ("Aysh Care System", 680)],
        rows=12,
    )
    a.node("s", "start", 0, 0)
    a.node("open", "action", 0, 1, "Open Staff › Inventory")
    a.node("list", "action", 1, 2, "List products: stock, reorder level, expiry date, open alert; low-stock rows first and highlighted", w=250)
    a.node("pick", "action", 0, 3, "Select a product; enter the received quantity")
    a.node("chk", "action", 1, 4, "Check the quantity: a whole number from 1 to 100 000")
    a.node("ok", "decision", 1, 5, "Valid?")
    a.node("rej", "action", 1, 5, "Reject: “Enter the received quantity as a positive whole number”", slot=0.13, w=128)
    a.node("add", "action", 1, 6, "One transaction: add the quantity; write the audit entry (RESTOCK)")
    a.node("lvl", "decision", 1, 7.1, "Stock compared with the reorder level")
    a.node("res", "action", 1, 8.1, "Resolve the open alert (UC-17)", slot=0.87, w=130)
    a.node("new", "action", 1, 8.1, "Open a low-stock alert; e-mail the admin; notify staff pages (UC-17)", slot=0.13, w=128)
    a.node("m", "merge", 1, 9.2)
    a.node("see", "action", 0, 10, "See the new stock in the list")
    a.node("e", "end", 0, 11)

    a.flow("s", "open")
    a.flow("open", "list")
    a.flow("list", "pick")
    a.flow("pick", "chk")
    a.flow("chk", "ok")
    a.flow("ok", "rej", "[no: A1]")
    loop_left(a, "rej", "pick", X(a, 0, 0.05))
    a.flow("ok", "add", "[yes]")
    a.flow("add", "lvl")
    a.flow("lvl", "res", "[above, alert open]")
    a.flow("lvl", "new", "[at or below,\nno open alert]")
    a.flow("lvl", "m", "[otherwise]")
    a.flow("res", "m", via=[(nd(a, "res")["cx"], Y(a, 9.2))])
    a.flow("new", "m", via=[(nd(a, "new")["cx"], Y(a, 9.2))])
    a.flow("m", "see")
    a.flow("see", "e")
    return a


# ====================================================================== AD-10
def ad10() -> Act:
    a = Act(
        "AD-10 Manage Registered Users",
        "AD-10  Activity diagram: Manage Registered Users",
        "UC-12. FR-015 – FR-017; NFR-013. Alternative flow: A1 activate or deactivate after confirmation; a deactivated user cannot log in and is logged out at once.\n"
        "Admin only (FR-083). Code: UserAdminService.list, details, setActive (server/services/user-admin.service.ts).",
        [("Admin", 340), ("Aysh Care System", 680)],
        rows=13,
    )
    a.node("s", "start", 0, 0)
    a.node("open", "action", 0, 1, "Open Admin › Users")
    a.node("list", "action", 1, 2, "List users: name, e-mail, phone, role, registration date, number of orders, status (newest first, 20 per page)", w=270)
    a.node("next", "decision", 0, 3, "Next?")
    a.node("filter", "action", 1, 3, "Filter by keyword (name, e-mail or phone), role and status", slot=0.85, w=150)
    a.node("det", "action", 1, 4.1, "Show the user's details, addresses and last 50 orders")
    a.node("chg", "decision", 0, 5.1, "Change the status?")
    a.node("cend", "flowend", 0, 5.1, slot=0.9)
    a.node("conf", "action", 0, 6.1, "Confirm activating or deactivating")
    a.node("own", "decision", 1, 7.1, "Own account?")
    a.node("refuse", "action", 1, 7.1, "Refuse: “You cannot deactivate your own account”", slot=0.86, w=140)
    a.node("rend", "flowend", 1, 8.0, slot=0.86)
    a.node("set", "action", 1, 8.2, "One transaction: set is_active, clear failed log-ins and the lock; write the audit entry")
    a.node("deact", "decision", 1, 9.2, "Deactivated?")
    a.node("rev", "action", 1, 9.2, "End every session of the user at once", slot=0.14, w=130)
    a.node("m", "merge", 1, 10.2)
    a.node("see", "action", 0, 11, "See the new status in the list")
    a.node("e", "end", 0, 12)

    a.flow("s", "open")
    a.flow("open", "list")
    a.flow("list", "next")
    a.flow("next", "filter", "[search or filter]")
    a.flow("filter", "list", via=[(nd(a, "filter")["cx"], nd(a, "list")["cy"])], exit="top", entry="right")
    a.flow("next", "det", "[open a user]", via=[(nd(a, "next")["cx"], Y(a, 3.55)), (nd(a, "det")["cx"], Y(a, 3.55))], exit="bottom", entry="top", gpos=(nd(a, "next")["cx"] + 6, Y(a, 3.55) - 5, "start"))
    a.flow("det", "chg")
    a.flow("chg", "cend", "[no]")
    a.flow("chg", "conf", "[yes: A1]")
    a.flow("conf", "own")
    a.flow("own", "refuse", "[yes]")
    a.flow("refuse", "rend")
    a.flow("own", "set", "[no]")
    a.flow("set", "deact")
    a.flow("deact", "rev", "[yes]")
    a.flow("deact", "m", "[no: activated]")
    a.flow("rev", "m", via=[(nd(a, "rev")["cx"], Y(a, 10.2))])
    a.flow("m", "see")
    a.flow("see", "e")
    return a


# ====================================================================== AD-11
def ad11() -> Act:
    a = Act(
        "AD-11 Manage Profile and Addresses",
        "AD-11  Activity diagram: Manage Profile and Addresses",
        "UC-20. FR-005, FR-006; NFR-013 (another customer's address answers 404). Alternative flow: A1 invalid data or wrong current password.\n"
        "Code: AccountService.updateProfile, changePassword, addAddress, updateAddress, setDefaultAddress, deleteAddress (server/services/account.service.ts).",
        [("Customer", 380), ("Aysh Care System", 720)],
        rows=22,
    )
    L = X(a, 0, 0.06)
    a.node("s", "start", 0, 0)
    a.node("open", "action", 0, 1, "Open My Account")
    a.node("show", "action", 1, 2, "Show the profile and the saved addresses (default first)")
    # block 1: name and phone
    a.node("q1", "decision", 0, 3, "Edit name or phone?")
    a.node("ed1", "action", 0, 4, "Edit the name or phone; Save")
    a.node("v1", "decision", 1, 5, "Name given, phone digits only (7 – 19)?")
    a.node("e1", "action", 1, 5, "Show the error next to the field", slot=0.86, w=130)
    a.node("s1", "action", 1, 6, "Save the name and phone")
    a.node("m1", "merge", 0, 7)
    # block 2: password
    a.node("q2", "decision", 0, 8, "Change the password?")
    a.node("ed2", "action", 0, 9, "Enter the current password and the new one twice")
    a.node("v2", "decision", 1, 10, "Current password right, new one meets the policy?")
    a.node("e2", "action", 1, 10, "Show “The current password is incorrect” or the policy error", slot=0.86, w=130)
    a.node("s2", "action", 1, 11, "Store the new password hash")
    a.node("m2", "merge", 0, 12)
    # block 3: addresses
    a.node("q3", "decision", 0, 13, "Manage addresses?")
    a.node("ed3", "action", 0, 14, "Add, edit or delete an address, or mark one as the default")
    a.node("op", "decision", 1, 15, "Operation?")
    a.node("v3", "decision", 1, 16, "Street and city given?", slot=0.17)
    a.node("s3", "action", 1, 17, "Save the address (the first one becomes the default)", slot=0.17, w=170)
    a.node("dft", "action", 1, 16.2, "One transaction: clear the old default; set this one", w=170)
    a.node("del", "action", 1, 16.2, "Delete it; if it was the default, the oldest remaining one becomes the default", slot=0.84, w=180)
    a.node("m3", "merge", 1, 18)
    a.node("m4", "merge", 0, 19)
    a.node("see", "action", 0, 19.9, "See the updated profile and addresses", w=200)
    a.node("e", "end", 0, 20.8)

    a.flow("s", "open")
    a.flow("open", "show")
    a.flow("show", "q1")
    a.flow("q1", "ed1", "[yes]")
    a.flow("q1", "m1", "[no]", via=[(L, Y(a, 3)), (L, Y(a, 7))])
    a.flow("ed1", "v1")
    a.flow("v1", "e1", "[no: A1]")
    a.flow("e1", "ed1", via=[(nd(a, "e1")["cx"], nd(a, "ed1")["cy"])])
    a.flow("v1", "s1", "[yes]")
    a.flow("s1", "m1")
    a.flow("m1", "q2")
    a.flow("q2", "ed2", "[yes]")
    a.flow("q2", "m2", "[no]", via=[(L, Y(a, 8)), (L, Y(a, 12))])
    a.flow("ed2", "v2")
    a.flow("v2", "e2", "[no: A1]")
    a.flow("e2", "ed2", via=[(nd(a, "e2")["cx"], nd(a, "ed2")["cy"])])
    a.flow("v2", "s2", "[yes]")
    a.flow("s2", "m2")
    a.flow("m2", "q3")
    a.flow("q3", "ed3", "[yes]")
    a.flow("q3", "m4", "[no]", via=[(L, Y(a, 13)), (L, Y(a, 19))])
    a.flow("ed3", "op")
    a.flow("op", "v3", "[add or edit]")
    a.flow("op", "dft", "[mark as default]")
    a.flow("op", "del", "[delete]")
    a.flow("v3", "ed3", "[no: A1]", via=[(X(a, 0, 0.13), Y(a, 16)), (X(a, 0, 0.13), nd(a, "ed3")["cy"])], exit="left", entry="left", gpos=(nd(a, "v3")["cx"] - nd(a, "v3")["w"] / 2 - 8, Y(a, 16) - 5, "end"))
    a.flow("v3", "s3", "[yes]")
    a.flow("s3", "m3", via=[(nd(a, "s3")["cx"], Y(a, 18))])
    a.flow("dft", "m3")
    a.flow("del", "m3", via=[(nd(a, "del")["cx"], Y(a, 18))])
    a.flow("m3", "m4")
    a.flow("m4", "see")
    a.flow("see", "e")
    return a


# ====================================================================== SD-13
def sd13() -> Seq:
    s = Seq(
        "SD-13 Reset Password",
        "SD-13  Reset a forgotten password  (design sequence diagram, TypeScript build)",
        "UC-19 (extends UC-02; the link is e-mailed through the Email Service). FR-012, FR-076; NFR-009, NFR-015. SRS test case TC-10 (FR-012); reachable by keyboard in tests/e2e/keyboard.spec.ts.\n"
        "The reset link holds a random token; only its SHA-256 hash is stored (auth_tokens), it works once and for 30 minutes.",
        [
            ("u", "User (any role)", "actor"),
            ("page", "Reset password pages", "boundary · Next.js"),
            ("auth", "authRouter /auth", "control"),
            ("acc", "AccountService", "service"),
            ("repo", "UserRepository", "repository"),
            ("sess", "SessionService", "service"),
            ("mail", "notification.service", "service"),
        ],
        col=178,
    )
    s.section("A. Ask for a reset link")
    s.msg("u", "page", "enter e-mail; Send link")
    s.msg("page", "auth", "POST /auth/forgot-password {email}  (authLimiter)")
    s.msg("auth", "acc", "requestPasswordReset(email)")
    s.msg("acc", "repo", "byEmail(email)")
    s.msg("repo", "acc", "user | null", "ret")
    s.frag("alt", "[no account, or a removed account]", "acc", "mail")
    s.msg("acc", "acc", "return (nothing is sent: no account enumeration)")
    s.els("[account exists]")
    s.msg("acc", "repo", "expireTokens(userId, PASSWORD_RESET, now)")
    s.msg("acc", "repo", "addToken(userId, SHA-256(raw), PASSWORD_RESET, now + 30 min)")
    s.msg("acc", "mail", "sendEmail(\"reset\", email, {name, token: raw, minutes: 30})  → job queue (SD-12)", "async")
    s.end()
    s.msg("auth", "page", "202 \"If an account uses this address, we sent a reset link. It works for 30 minutes.\"", "ret")
    s.msg("page", "u", "the same message in both cases", "ret")

    s.section("B. Open the link")
    s.msg("u", "page", "open /reset-password?token=raw")
    s.msg("page", "auth", "GET /auth/reset-password/check?token=raw")
    s.msg("auth", "acc", "checkResetToken(raw)")
    s.msg("acc", "repo", "findToken(SHA-256(raw), PASSWORD_RESET)")
    s.msg("repo", "acc", "token | null", "ret")
    s.frag("alt", "[not found or usedAt set: A1]", "page", "repo")
    s.msg("acc", "page", "TokenError → 400 \"This link is not valid or has already been used.\"", "ret")
    s.els("[expiresAt ≤ now: A1]")
    s.msg("acc", "page", "TokenError → 400 \"This link has expired.\"", "ret")
    s.els("[valid]")
    s.msg("auth", "page", "200 {valid: true}", "ret")
    s.end()
    s.msg("page", "u", "new-password form, or the error with a link to ask again", "ret")

    s.section("C. Set the new password")
    s.msg("u", "page", "enter the new password twice; Save")
    s.msg("page", "auth", "POST /auth/reset-password {token, password, confirmPassword}")
    s.msg("auth", "acc", "resetPassword(raw, password, confirm)")
    s.msg("acc", "acc", "validToken(raw, PASSWORD_RESET)  (same checks as part B)")
    s.msg("acc", "acc", "checkNewPassword(password, confirm)  policy FR-002")
    s.frag("alt", "[token invalid or expired]", "page", "sess")
    s.msg("acc", "page", "TokenError → 400", "ret")
    s.els("[policy not met or the two entries differ]")
    s.msg("acc", "page", "ValidationError → 422 with the field errors", "ret")
    s.els("[valid]")
    s.msg("acc", "repo", "transaction: useToken(tokenId, now); update(userId, passwordHash, failedLoginCount = 0, lockedUntil = null)")
    s.msg("acc", "sess", "revokeAllForUser(userId)  every session ends")
    s.msg("auth", "page", "200 \"Password changed. Log in with the new password.\"", "ret")
    s.msg("page", "u", "log-in page", "ret")
    s.end()
    return s


# ====================================================================== SD-14
def sd14() -> Seq:
    s = Seq(
        "SD-14 Manage Profile and Addresses",
        "SD-14  Edit the profile, change the password and manage delivery addresses  (design sequence diagram, TypeScript build)",
        "UC-20. FR-005, FR-006; NFR-013. SRS test cases TC-04, TC-05, TC-06.\n"
        "Every request carries the access-token cookie; the middleware sets req.user (SD-02 part B). A customer can only reach their own rows.",
        [
            ("c", "Customer", "actor"),
            ("page", "AccountPage /account", "boundary · Next.js"),
            ("mw", "http/middleware.ts", "control"),
            ("ctrl", "customerRouter /account", "control"),
            ("acc", "AccountService", "service"),
            ("repo", "UserRepository", "repository"),
            ("db", "PostgreSQL (Prisma)", "database"),
        ],
        col=176,
    )
    s.section("A. Open the account page")
    s.msg("c", "page", "open My Account")
    s.msg("page", "mw", "GET /account/profile, GET /account/addresses")
    s.msg("mw", "mw", "requireLogin / requireCustomer")
    s.msg("mw", "ctrl", "next()")
    s.msg("ctrl", "acc", "profile(userId); addresses(userId)")
    s.msg("acc", "repo", "byId(userId); addresses(userId)")
    s.msg("repo", "acc", "user, addresses (default first)", "ret")
    s.msg("ctrl", "page", "200 profile, addresses", "ret")

    s.section("B. Edit name and phone")
    s.msg("c", "page", "edit name or phone; Save")
    s.msg("page", "ctrl", "PATCH /account/profile {fullName, phone}")
    s.msg("ctrl", "acc", "updateProfile(userId, body)")
    s.frag("alt", "[name empty or phone not 7 – 19 digits: A1]", "page", "db")
    s.msg("acc", "page", "ValidationError → 422 field errors", "ret")
    s.els("[valid]")
    s.msg("acc", "repo", "update(userId, {fullName, phone})")
    s.msg("ctrl", "page", "200 updated profile", "ret")
    s.end()

    s.section("C. Change the password")
    s.msg("c", "page", "current password, new password twice; Save")
    s.msg("page", "ctrl", "POST /account/password {currentPassword, password, confirmPassword}")
    s.msg("ctrl", "acc", "changePassword(userId, body)")
    s.msg("acc", "repo", "byId(userId)")
    s.msg("acc", "acc", "verifyPassword(hash, currentPassword); checkNewPassword(…)")
    s.frag("alt", "[current password wrong, or the new one fails the policy: A1]", "page", "db")
    s.msg("acc", "page", "422 \"The current password is incorrect.\" / policy errors", "ret")
    s.els("[valid]")
    s.msg("acc", "repo", "update(userId, {passwordHash: hashPassword(new)})")
    s.msg("ctrl", "page", "200 \"Password changed.\"", "ret")
    s.end()

    s.section("D. Manage delivery addresses")
    s.frag("alt", "[add]", "page", "db")
    s.msg("page", "ctrl", "POST /account/addresses {street, city, phone}")
    s.msg("ctrl", "acc", "addAddress(userId, body)  (street and city required, else 422)")
    s.msg("acc", "db", "transaction: count(default); address.create(isDefault = none yet)")
    s.els("[edit]")
    s.msg("page", "ctrl", "PATCH /account/addresses/:id")
    s.msg("ctrl", "acc", "updateAddress(userId, id, body)")
    s.msg("acc", "db", "address.updateMany(where id AND userId)")
    s.frag("opt", "[count = 0: not this customer's address (NFR-013)]", "page", "db")
    s.msg("acc", "page", "NotFoundError → 404", "ret")
    s.end()
    s.els("[mark as default]")
    s.msg("page", "ctrl", "POST /account/addresses/:id/default")
    s.msg("ctrl", "acc", "setDefaultAddress(userId, id)")
    s.msg("acc", "db", "transaction: check owner; all isDefault = false; this one isDefault = true")
    s.els("[delete]")
    s.msg("page", "ctrl", "DELETE /account/addresses/:id")
    s.msg("ctrl", "acc", "deleteAddress(userId, id)")
    s.msg("acc", "db", "transaction: delete; if it was the default, the oldest remaining becomes the default")
    s.end()
    s.msg("page", "c", "updated list of addresses", "ret")
    return s


# ====================================================================== SD-15
def sd15() -> Seq:
    s = Seq(
        "SD-15 Manage Registered Users",
        "SD-15  Admin lists, searches, opens, activates or deactivates users  (design sequence diagram, TypeScript build)",
        "UC-12. FR-015 – FR-017, FR-083 (Admin only); NFR-013. SRS test cases TC-12, TC-13, TC-14.\n"
        "adminRouter is mounted behind requireAdmin: a pharmacist or customer gets 403 before any of the calls below.",
        [
            ("a", "Admin", "actor"),
            ("page", "AdminUsersPage", "boundary · Next.js"),
            ("mw", "http/middleware.ts", "control"),
            ("ctrl", "adminRouter /admin", "control"),
            ("svc", "UserAdminService", "service"),
            ("db", "PostgreSQL (Prisma)", "database"),
            ("audit", "audit.service", "service"),
            ("sess", "SessionService", "service"),
        ],
        col=168,
    )
    s.section("A. List and search")
    s.msg("a", "page", "open Users; type a keyword, pick role or status")
    s.msg("page", "mw", "GET /admin/users?q=&role=&status=&page=")
    s.frag("alt", "[not an admin]", "page", "sess")
    s.msg("mw", "page", "403 FORBIDDEN", "ret")
    s.els("[admin]")
    s.msg("mw", "ctrl", "next()")
    s.msg("ctrl", "svc", "list({keyword, role, status, page, pageSize})")
    s.msg("svc", "db", "user.count(where); user.findMany(where, newest first, _count.orders)")
    s.msg("svc", "ctrl", "{total, items}", "ret")
    s.msg("ctrl", "page", "200 name, e-mail, phone, role, registered, orders, status", "ret")
    s.end()

    s.section("B. Open a user")
    s.msg("a", "page", "click a user")
    s.msg("page", "ctrl", "GET /admin/users/:id")
    s.msg("ctrl", "svc", "details(userId)")
    s.msg("svc", "db", "user.findUnique(id) with addresses and the last 50 orders")
    s.frag("alt", "[no such user]", "page", "sess")
    s.msg("svc", "page", "NotFoundError → 404", "ret")
    s.els("[found]")
    s.msg("ctrl", "page", "200 details and order history", "ret")
    s.end()

    s.section("C. Activate or deactivate (A1)")
    s.msg("a", "page", "Deactivate / Activate")
    s.msg("page", "page", "confirm dialog")
    s.msg("page", "ctrl", "POST /admin/users/:id/deactivate  (or /activate)")
    s.msg("ctrl", "svc", "setActive(userId, active, adminId)")
    s.frag("alt", "[userId = adminId]", "page", "sess")
    s.msg("svc", "page", "422 \"You cannot deactivate your own account.\"", "ret")
    s.els("[no such user]")
    s.msg("svc", "page", "404", "ret")
    s.els("[otherwise]")
    s.msg("svc", "db", "transaction: user.update(isActive, failedLoginCount = 0, lockedUntil = null)")
    s.msg("svc", "audit", "recordAudit(tx, adminId, USER, id, ACTIVATE | DEACTIVATE, before, after)")
    s.frag("opt", "[deactivated]", "svc", "sess")
    s.msg("svc", "sess", "revokeAllForUser(userId)  the user is logged out at once")
    s.end()
    s.msg("ctrl", "page", "200; the row shows the new status", "ret")
    s.end()
    return s


# ====================================================================== SD-16
def sd16() -> Seq:
    s = Seq(
        "SD-16 Manage Categories",
        "SD-16  Admin adds, renames or removes a category  (design sequence diagram, TypeScript build)",
        "UC-08 A4. FR-068, FR-074, FR-083 (Admin only). SRS test case TC-47; tests/e2e/roles.spec.ts adds and deletes a category. Completes SD-09, which covers the products of UC-08.",
        [
            ("a", "Admin", "actor"),
            ("page", "AdminCategoriesPage", "boundary · Next.js"),
            ("ctrl", "adminRouter /admin", "control"),
            ("svc", "ProductAdminService", "service"),
            ("repo", "ProductRepository", "repository"),
            ("db", "PostgreSQL (Prisma)", "database"),
            ("audit", "audit.service", "service"),
        ],
        col=172,
    )
    s.note("ctrl", "requireAdmin runs first (403 for any other role), as in SD-15.", w=330)
    s.section("A. Add or rename")
    s.msg("a", "page", "enter name and description; Save")
    s.msg("page", "ctrl", "POST /admin/categories  or  PUT /admin/categories/:id")
    s.msg("ctrl", "svc", "addCategory(body, adminId) / renameCategory(id, body, adminId)")
    s.frag("opt", "[rename]", "svc", "repo")
    s.msg("svc", "repo", "category(id)")
    s.msg("repo", "svc", "category | null  (null → 404)", "ret")
    s.end()
    s.msg("svc", "svc", "categoryValues(body, id): name required (≤ 80), description ≤ 255")
    s.msg("svc", "db", "category.findFirst(name equals, case-insensitive, NOT this id)")
    s.frag("alt", "[a category with this name exists, or the name is empty]", "page", "audit")
    s.msg("svc", "page", "422 \"A category named “…” already exists.\"", "ret")
    s.els("[valid]")
    s.msg("svc", "db", "transaction: category.create(…) / category.update(…)")
    s.msg("svc", "audit", "recordAudit(tx, adminId, CATEGORY, id, CREATE | UPDATE, before, after)")
    s.msg("ctrl", "page", "201 / 200", "ret")
    s.end()

    s.section("B. Remove")
    s.msg("a", "page", "Remove; confirm")
    s.msg("page", "ctrl", "DELETE /admin/categories/:id")
    s.msg("ctrl", "svc", "deleteCategory(id, adminId)")
    s.msg("svc", "repo", "category(id)")
    s.msg("svc", "db", "product.count(categoryId)")
    s.frag("alt", "[no such category]", "page", "audit")
    s.msg("svc", "page", "404", "ret")
    s.els("[n > 0 products]")
    s.msg("svc", "page", "422 \"“…” contains products (n). Move or delete them first.\"", "ret")
    s.els("[empty]")
    s.msg("svc", "db", "transaction: category.delete(id)")
    s.msg("svc", "audit", "recordAudit(tx, adminId, CATEGORY, id, DELETE, {name}, null)")
    s.msg("ctrl", "page", "204", "ret")
    s.end()
    s.msg("page", "a", "updated list", "ret")
    return s


# ====================================================================== SSD-13 … SSD-16
def _ssd(name: str, title: str, sub: str, actor: str, extra: list[tuple[str, str, str]] | None = None) -> Seq:
    parts = [("u", actor, "actor"), ("sys", ":Aysh Care", "system")] + (extra or [])
    return Seq(name, title, sub + "\nAysh Care is a black box: only the actor, the external systems and the system events appear.", parts, col=330, x0=40)


def ssd13() -> Seq:
    s = _ssd("SSD-13 Reset Password", "SSD-13  Reset Password  (system sequence diagram)", "UC-19. FR-012, FR-076.", "User", [("mail", "Email Service", "external system")])
    s.msg("u", "sys", "requestPasswordReset(email)")
    s.frag("opt", "[an account uses this e-mail]", "sys", "mail")
    s.msg("sys", "mail", "send reset link (valid 30 min)", "async")
    s.end()
    s.msg("sys", "u", "\"If an account uses this address, we sent a link\"", "ret")
    s.msg("u", "sys", "checkResetToken(token)")
    s.frag("alt", "[expired or used: A1]", "u", "sys")
    s.msg("sys", "u", "link not valid; ask again", "ret")
    s.els("[valid]")
    s.msg("sys", "u", "new-password form", "ret")
    s.msg("u", "sys", "resetPassword(token, password, confirm)")
    s.msg("sys", "u", "\"Password changed\" (all sessions ended) or field errors", "ret")
    s.end()
    return s


def ssd14() -> Seq:
    s = _ssd("SSD-14 Manage Profile and Addresses", "SSD-14  Manage Profile and Addresses  (system sequence diagram)", "UC-20. FR-005, FR-006.", "Customer")
    s.msg("u", "sys", "openAccount()")
    s.msg("sys", "u", "profile, addresses", "ret")
    s.frag("loop", "[while the customer makes changes]", "u", "sys")
    s.frag("alt", "[profile]", "u", "sys")
    s.msg("u", "sys", "updateProfile(fullName, phone)")
    s.els("[password]")
    s.msg("u", "sys", "changePassword(current, new, confirm)")
    s.els("[address]")
    s.msg("u", "sys", "add / editAddress(street, city, phone), setDefault(id), deleteAddress(id)")
    s.end()
    s.msg("sys", "u", "updated data, or the error (A1)", "ret")
    s.end()
    return s


def ssd15() -> Seq:
    s = _ssd("SSD-15 Manage Registered Users", "SSD-15  Manage Registered Users  (system sequence diagram)", "UC-12. FR-015 – FR-017.", "Admin")
    s.msg("u", "sys", "listUsers(keyword, role, status, page)")
    s.msg("sys", "u", "users with orders count and status", "ret")
    s.msg("u", "sys", "userDetails(userId)")
    s.msg("sys", "u", "details, addresses, order history", "ret")
    s.frag("opt", "[A1: change the status, after confirmation]", "u", "sys")
    s.msg("u", "sys", "setActive(userId, active)")
    s.msg("sys", "u", "new status (a deactivated user is logged out), or \"cannot deactivate your own account\"", "ret")
    s.end()
    return s


def ssd16() -> Seq:
    s = _ssd("SSD-16 Manage Categories", "SSD-16  Manage Categories  (system sequence diagram)", "UC-08 A4. FR-068.", "Admin")
    s.msg("u", "sys", "listCategories()")
    s.msg("sys", "u", "categories", "ret")
    s.frag("alt", "[add or rename]", "u", "sys")
    s.msg("u", "sys", "saveCategory(name, description)")
    s.msg("sys", "u", "saved, or \"a category named … already exists\"", "ret")
    s.els("[remove]")
    s.msg("u", "sys", "deleteCategory(id)")
    s.msg("sys", "u", "removed, or \"contains products (n)\"", "ret")
    s.end()
    return s


# ====================================================================== UCD-02
def ucd02() -> UCD:
    d = UCD(
        "UCD-02 Use Case Diagram v2.2",
        "UCD-02  Use case diagram, version 2.2: Aysh Care (TypeScript build)",
        "Same use cases UC-01 … UC-20 and relationships as UCD-01; changed in v2.2: the Pharmacist is a separate actor (FR-083). The Admin inherits every\n"
        "Pharmacist use case and adds products, categories and users. Activity diagrams AD-01 … AD-11, sequence diagrams SD-01 … SD-16 (coverage table: COVERAGE.md).",
        1560, 1170,
    )
    d.system(230, 100, 1030, 960, "Aysh Care")
    d.actor("guest", 110, 150, "Guest")
    d.actor("cust", 110, 600, "Customer")
    d.actor("pharm", 1410, 120, "Pharmacist")
    d.actor("admin", 1410, 700, "Admin")
    d.actor("pay", 1410, 880, "Payment Gateway", "system")
    d.actor("mail", 1410, 1040, "Email Service", "system")
    A, B, C = 440, 765, 1085
    d.case("uc01", A, 215, "UC-01 Register Account")
    d.case("uc03", A, 295, "UC-03 Browse Products by Category")
    d.case("uc04", A, 375, "UC-04 Search Products")
    d.case("uc20", A, 500, "UC-20 Manage Profile and Addresses")
    d.case("uc05", A, 590, "UC-05 Manage Shopping Cart")
    d.case("uc06", A, 720, "UC-06 Place Order")
    d.case("uc07", A, 900, "UC-07 Track Order")
    d.case("uc02", B, 150, "UC-02 Log In")
    d.case("uc19", B, 250, "UC-19 Reset Password")
    d.case("uc13", B, 560, "UC-13 Calculate Bill Total")
    d.case("uc14", B, 680, "UC-14 Upload Prescription")
    d.case("uc15", B, 780, "UC-15 Pay by Credit Card")
    d.case("uc16", B, 880, "UC-16 Cancel Order")
    d.case("uc17", 600, 1020, "UC-17 Notify Low Stock")
    d.case("uc09", C, 245, "UC-09 Manage Inventory")
    d.case("uc10", 995, 365, "UC-10 Process Orders", w=160)
    d.case("uc11", 1165, 365, "UC-11 Verify Prescription", w=160)
    d.case("uc18", C, 520, "UC-18 Send Email Notification", w=190)
    d.case("uc08", C, 690, "UC-08 Manage Products and Categories")
    d.case("uc12", C, 790, "UC-12 Manage Registered Users")
    for c in ("uc01", "uc03", "uc04", "uc02"):
        d.link("guest", c)
    for c in ("uc20", "uc05", "uc06", "uc07"):
        d.link("cust", c)
    d.link("cust", "guest", "gen")
    for c in ("uc02", "uc09", "uc10", "uc11"):
        d.link("pharm", c)
    for c in ("uc08", "uc12"):
        d.link("admin", c)
    d.link("admin", "pharm", "gen")
    d.link("uc19", "uc02", "extend", "«extend»", ldx=32)
    d.link("uc05", "uc13", "include", "«include»", ldy=-6)
    d.link("uc06", "uc13", "include", "«include»", lpos=0.55, ldx=-16, ldy=-4)
    d.link("uc14", "uc06", "extend", "«extend» [Rx item]", ldy=-6)
    d.link("uc15", "uc06", "extend", "«extend» [card]", ldx=12, ldy=12)
    d.link("uc16", "uc07", "extend", "«extend» [not shipped]", ldy=-6)
    d.link("uc17", "uc06", "extend", "«extend»\n[stock ≤ reorder level]", lpos=0.12, ldx=-92, ldy=-6)
    d.link("uc10", "uc18", "include", "«include»", lpos=0.45, ldx=-30)
    d.link("uc11", "uc18", "include", "«include»", lpos=0.45, ldx=32)
    d.link("uc15", "pay")
    d.link("uc16", "pay")
    d.link("uc11", "pay")
    d.link("uc18", "mail")
    d.link("uc17", "mail")
    return d


DIAGRAMS = [ad04, ad05, ad06, ad07, ad08, ad09, ad10, ad11, sd13, sd14, sd15, sd16, ssd13, ssd14, ssd15, ssd16, ucd02]


def main(only: list[str]) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for fn in DIAGRAMS:
        d = fn()
        if only and not any(d.name.startswith(o) for o in only):
            continue
        stem = d.name.replace(" ", "-")
        (OUT / f"{stem}.drawio").write_text(d.to_drawio(), encoding="utf-8", newline="\n")
        (OUT / f"{stem}.svg").write_text(d.to_svg(), encoding="utf-8", newline="\n")
        print(stem)


if __name__ == "__main__":
    main(sys.argv[1:])
