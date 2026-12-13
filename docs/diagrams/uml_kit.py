"""
UML kit for the SE diagrams of the TypeScript build: sequence diagrams (Seq), activity diagrams with swimlanes (Act)
and use case diagrams (UCD). Each one is written twice from the same description: as an editable draw.io file
(diagrams.net, using its UML shapes) and as an SVG for the PDF documents. Standard library only.

Seq is the same renderer that draws the SD-02, SD-11 and SD-12 drafts (build_drafts.py).
"""
from __future__ import annotations

import html
import math

NAVY = "#dfe7f5"
INK = "#1f2d4d"
SOFT = "#3b4d73"
FONT = "Arial, Helvetica, sans-serif"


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


# ====================================================================== text helpers
def wrap(text: str, width_px: float, char_px: float = 5.5) -> list[str]:
    """Greedy word wrap by an estimated character width; explicit \\n starts a new line."""
    out: list[str] = []
    per = max(8, int(width_px / char_px))
    for para in text.split("\n"):
        line = ""
        for word in para.split():
            if line and len(line) + 1 + len(word) > per:
                out.append(line)
                line = word
            else:
                line = f"{line} {word}" if line else word
        out.append(line)
    return out


def _svg_text_lines(x: float, y: float, lines: list[str], size: float = 10, anchor: str = "middle", fill: str = "#14203a", bold=False, italic=False) -> str:
    e = html.escape
    w = ' font-weight="bold"' if bold else ""
    it = ' font-style="italic"' if italic else ""
    return "".join(
        f'<text x="{x}" y="{y + i * (size + 3)}" text-anchor="{anchor}" font-size="{size}" fill="{fill}"{w}{it}>{e(ln)}</text>' for i, ln in enumerate(lines)
    )


# ====================================================================== activity diagrams
class Act:
    """
    Activity diagram with vertical swimlanes (partitions). Nodes sit on a grid: a lane, a row and a slot (0 … 1 across
    the lane). Control flows are orthogonal; the same points are written to the SVG and to draw.io.

    Node kinds: start, end, flowend, action, decision, merge, bar (fork or join; spans `span` lanes or a width).
    """

    ROW = 66
    HEAD = 30

    def __init__(self, name: str, title: str, subtitle: str, lanes: list[tuple[str, float]], rows: int, x0: int = 20):
        self.name, self.title, self.subtitle = name, title, subtitle
        self.lanes = lanes
        self.x0 = x0
        self.top = 60 + 14 * len(subtitle.split("\n"))
        self.y0 = self.top + self.HEAD + 34
        self.rows = rows
        self.nodes: dict[str, dict] = {}
        self.flows: list[dict] = []
        self.notes: list[tuple[float, float, float, str]] = []

    # --- geometry
    def lane_x(self, i: int) -> float:
        return self.x0 + sum(w for _, w in self.lanes[:i])

    @property
    def width(self) -> float:
        return self.x0 * 2 + sum(w for _, w in self.lanes)

    @property
    def bottom(self) -> float:
        return self.y0 + (self.rows - 1) * self.ROW + 40

    @property
    def height(self) -> float:
        extra = max((y + 14 * (len(t.split("\n"))) + 20 for x, y, w, t in self.notes), default=0)
        return max(self.bottom + 20, extra)

    def node(self, nid: str, kind: str, lane: float, row: float, text: str = "", slot: float = 0.5, w: float | None = None, span: float = 1):
        lw = self.lanes[int(lane)][1]
        cx = self.lane_x(int(lane)) + slot * lw
        cy = self.y0 + row * self.ROW
        lines: list[str] = []
        if kind == "action":
            w = w or min(lw - 36, 210)
            lines = wrap(text, w - 14)
            h = max(34, len(lines) * 13 + 12)
        elif kind == "decision":
            lines = wrap(text, 120) if text else []
            w = w or (max(84, min(176, max((len(l) for l in lines), default=0) * 5.6 + 58)) if text else 30)
            h = 30 if not text else max(46, len(lines) * 13 + 26)
        elif kind == "merge":
            w, h = 30, 30
        elif kind in ("start", "end", "flowend"):
            w = h = 24
        elif kind == "bar":
            w = w or (lw * span - 40)
            h = 6
        else:
            raise ValueError(kind)
        self.nodes[nid] = dict(id=nid, kind=kind, cx=cx, cy=cy, w=w, h=h, lines=lines, text=text)
        return nid

    def _side(self, n: dict, side: str) -> tuple[float, float]:
        cx, cy, w, h = n["cx"], n["cy"], n["w"], n["h"]
        return {"top": (cx, cy - h / 2), "bottom": (cx, cy + h / 2), "left": (cx - w / 2, cy), "right": (cx + w / 2, cy)}[side]

    def flow(self, a: str, b: str, guard: str = "", via: list[tuple[float, float]] | None = None, exit: str | None = None,
             entry: str | None = None, back: str | None = None, off: float = 26, bend: str = "mid", gpos: tuple | None = None, ex: float | None = None):
        """
        a → b. Routing: same column straight down; decision to another column leaves from the diamond's side; other
        nodes bend just above the target (bend="src" bends just below the source). back="right"/"left" loops up the
        given side, `off` px beyond the wider of the two nodes. `via` gives the inner points; exit/entry name the sides.
        `ex` shifts the exit/entry x of a vertical end on a bar (fork/join), which has several flows.
        """
        A, B = self.nodes[a], self.nodes[b]
        pts: list[tuple[float, float]]
        if via:
            first, last = via[0], via[-1]
            s_side = exit or (("bottom" if first[1] > A["cy"] else "top") if abs(first[0] - A["cx"]) < 1 else ("right" if first[0] > A["cx"] else "left"))
            t_side = entry or (("top" if last[1] < B["cy"] else "bottom") if abs(last[0] - B["cx"]) < 1 else ("right" if last[0] > B["cx"] else "left"))
            p0, p1 = self._side(A, s_side), self._side(B, t_side)
            if A["kind"] == "bar" and s_side in ("top", "bottom"):
                p0 = (first[0], p0[1])
            if B["kind"] == "bar" and t_side in ("top", "bottom"):
                p1 = (last[0], p1[1])
            pts = [p0, *via, p1]
        elif back:
            sa, sb = self._side(A, back), self._side(B, back)
            x = (max(sa[0], sb[0]) + off) if back == "right" else (min(sa[0], sb[0]) - off)
            pts = [sa, (x, sa[1]), (x, sb[1]), sb]
        else:
            ax = A["cx"] + (ex if (A["kind"] == "bar" and ex is not None) else 0)
            bx = B["cx"] + (ex if (B["kind"] == "bar" and ex is not None) else 0)
            if abs(B["cy"] - A["cy"]) < 1:  # same row: side to side
                s = exit or ("right" if B["cx"] > A["cx"] else "left")
                t = entry or ("left" if s == "right" else "right")
                pts = [self._side(A, s), self._side(B, t)]
            elif abs(ax - bx) < 1:
                y1 = A["cy"] + A["h"] / 2 if B["cy"] > A["cy"] else A["cy"] - A["h"] / 2
                y2 = B["cy"] - B["h"] / 2 if B["cy"] > A["cy"] else B["cy"] + B["h"] / 2
                pts = [(ax, y1), (bx, y2)]
            elif A["kind"] == "decision" and (exit in (None, "left", "right")):
                s = exit or ("right" if bx > ax else "left")
                p0 = self._side(A, s)
                if entry in ("left", "right"):
                    p1 = self._side(B, entry)
                    pts = [p0, ((p0[0] + p1[0]) / 2, p0[1]), ((p0[0] + p1[0]) / 2, p1[1]), p1] if abs(p0[1] - p1[1]) > 1 else [p0, p1]
                else:
                    p1 = (bx, B["cy"] - B["h"] / 2)
                    pts = [p0, (bx, p0[1]), p1]
            else:
                p0 = (ax, A["cy"] + A["h"] / 2)
                if entry in ("left", "right"):
                    p1 = self._side(B, entry)
                    pts = [p0, (p0[0], p1[1]), p1]
                else:
                    p1 = (bx, B["cy"] - B["h"] / 2)
                    ym = (p0[1] + 16) if bend == "src" else (p1[1] - 16) if bend == "dst" else (p0[1] + p1[1]) / 2
                    pts = [p0, (ax, ym), (bx, ym), p1]
        self.flows.append(dict(a=a, b=b, guard=guard, pts=pts, gpos=gpos))

    def note(self, x: float, y: float, w: float, text: str):
        self.notes.append((x, y, w, text))

    # --- output
    def _guard_xy(self, f: dict):
        (x1, y1), (x2, y2) = f["pts"][0], f["pts"][1]
        if f.get("gpos"):
            gx, gy, anchor = f["gpos"]
            return gx, gy, anchor
        if abs(y1 - y2) < 1:  # horizontal first segment
            return (x1 + (8 if x2 > x1 else -8)), y1 - 5, ("start" if x2 > x1 else "end")
        return x1 + 6, y1 + (14 if y2 > y1 else -6), "start"

    def to_svg(self) -> str:
        e = html.escape
        W, H = self.width, self.height
        out = [
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="{FONT}" font-size="10">',
            f'<defs><marker id="fill" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{INK}"/></marker></defs>',
            f'<rect width="{W}" height="{H}" fill="#fff"/>',
            f'<text x="16" y="26" font-size="17" font-weight="bold" fill="{INK}">{e(self.title)}</text>',
        ]
        for i, ln in enumerate(self.subtitle.split("\n")):
            out.append(f'<text x="16" y="{46 + i * 14}" font-size="11" fill="{SOFT}">{e(ln)}</text>')
        # lanes
        for i, (label, w) in enumerate(self.lanes):
            x = self.lane_x(i)
            out.append(f'<rect x="{x}" y="{self.top}" width="{w}" height="{self.bottom - self.top}" fill="{"#f8faff" if i % 2 == 0 else "#ffffff"}" stroke="{INK}" stroke-width="1.2"/>')
            out.append(f'<rect x="{x}" y="{self.top}" width="{w}" height="{self.HEAD}" fill="{NAVY}" stroke="{INK}" stroke-width="1.2"/>')
            out.append(f'<text x="{x + w / 2}" y="{self.top + 19}" text-anchor="middle" font-size="12" font-weight="bold" fill="#14203a">{e(label)}</text>')
        # flows
        for f in self.flows:
            d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in f["pts"])
            out.append(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="1.2" marker-end="url(#fill)"/>')
            if f["guard"]:
                gx, gy, anchor = self._guard_xy(f)
                lines = f["guard"].split("\n")
                horiz = abs(f["pts"][0][1] - f["pts"][1][1]) < 1 and not f.get("gpos")
                gy0 = gy - (len(lines) - 1) * 11 if horiz else gy
                for j, ln in enumerate(lines):
                    out.append(f'<text x="{gx:.1f}" y="{gy0 + j * 11:.1f}" text-anchor="{anchor}" font-size="9.5" font-style="italic" fill="{SOFT}" paint-order="stroke" stroke="#fff" stroke-width="3">{e(ln)}</text>')
        # nodes
        for n in self.nodes.values():
            cx, cy, w, h = n["cx"], n["cy"], n["w"], n["h"]
            k = n["kind"]
            if k == "start":
                out.append(f'<circle cx="{cx}" cy="{cy}" r="10" fill="{INK}"/>')
            elif k == "end":
                out.append(f'<circle cx="{cx}" cy="{cy}" r="11" fill="#fff" stroke="{INK}" stroke-width="1.5"/><circle cx="{cx}" cy="{cy}" r="7" fill="{INK}"/>')
            elif k == "flowend":
                out.append(f'<circle cx="{cx}" cy="{cy}" r="11" fill="#fff" stroke="{INK}" stroke-width="1.5"/><path d="M{cx - 7.8},{cy - 7.8} L{cx + 7.8},{cy + 7.8} M{cx + 7.8},{cy - 7.8} L{cx - 7.8},{cy + 7.8}" stroke="{INK}" stroke-width="1.5"/>')
            elif k == "action":
                out.append(f'<rect x="{cx - w / 2}" y="{cy - h / 2}" width="{w}" height="{h}" rx="12" fill="#ffffff" stroke="{INK}" stroke-width="1.3"/>')
                n0 = len(n["lines"])
                out.append(_svg_text_lines(cx, cy - (n0 - 1) * 6.5 + 3.5, n["lines"]))
            elif k in ("decision", "merge"):
                out.append(f'<path d="M{cx},{cy - h / 2} L{cx + w / 2},{cy} L{cx},{cy + h / 2} L{cx - w / 2},{cy} z" fill="#fffdf3" stroke="{INK}" stroke-width="1.3"/>')
                if n["lines"]:
                    n0 = len(n["lines"])
                    out.append(_svg_text_lines(cx, cy - (n0 - 1) * 6.5 + 3.5, n["lines"], size=9.5))
            elif k == "bar":
                out.append(f'<rect x="{cx - w / 2}" y="{cy - 3}" width="{w}" height="6" rx="1" fill="{INK}"/>')
        for x, y, w, text in self.notes:
            lines = text.split("\n")
            h = len(lines) * 13 + 10
            out.append(f'<path d="M{x},{y} h{w - 10} l10,10 v{h - 10} h{-w} z" fill="#fffbe6" stroke="#b59b3a"/>')
            out.append(_svg_text_lines(x + 7, y + 15, lines, size=9.5, anchor="start", fill="#4a4020"))
        out.append("</svg>")
        return "\n".join(out)

    def to_drawio(self) -> str:
        e = lambda s: html.escape(s, quote=True)
        cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
        cells.append(f'<mxCell id="title" value="{e(self.title)}" style="text;fontSize=17;fontStyle=1;fontColor={INK};" vertex="1" parent="1"><mxGeometry x="16" y="8" width="1200" height="26" as="geometry"/></mxCell>')
        sub = "<br>".join(html.escape(t) for t in self.subtitle.split("\n"))
        cells.append(f'<mxCell id="sub" value="{e(sub)}" style="text;html=1;fontSize=11;fontColor={SOFT};verticalAlign=top;" vertex="1" parent="1"><mxGeometry x="16" y="34" width="{self.width - 32}" height="{14 * len(self.subtitle.split(chr(10))) + 6}" as="geometry"/></mxCell>')
        for i, (label, w) in enumerate(self.lanes):
            cells.append(
                f'<mxCell id="lane{i}" value="{e(label)}" style="swimlane;html=1;startSize={self.HEAD};fillColor={NAVY};swimlaneFillColor={"#f8faff" if i % 2 == 0 else "#ffffff"};strokeColor={INK};fontStyle=1;fontSize=12;container=0;collapsible=0;" vertex="1" parent="1"><mxGeometry x="{self.lane_x(i)}" y="{self.top}" width="{w}" height="{self.bottom - self.top}" as="geometry"/></mxCell>'
            )
        style = {
            "start": "ellipse;html=1;fillColor=#1f2d4d;strokeColor=#1f2d4d;",
            "end": "ellipse;html=1;shape=endState;fillColor=#1f2d4d;strokeColor=#1f2d4d;",
            "flowend": "shape=sumEllipse;perimeter=ellipsePerimeter;html=1;fillColor=#ffffff;strokeColor=#1f2d4d;",
            "action": "rounded=1;arcSize=30;whiteSpace=wrap;html=1;fillColor=#ffffff;strokeColor=#1f2d4d;fontSize=10;",
            "decision": "rhombus;whiteSpace=wrap;html=1;fillColor=#fffdf3;strokeColor=#1f2d4d;fontSize=9.5;",
            "merge": "rhombus;html=1;fillColor=#fffdf3;strokeColor=#1f2d4d;",
            "bar": "rounded=0;html=1;fillColor=#1f2d4d;strokeColor=none;",
        }
        for n in self.nodes.values():
            val = e(" ".join(n["lines"])) if n["kind"] in ("action", "decision") else ""
            cells.append(f'<mxCell id="{n["id"]}" value="{val}" style="{style[n["kind"]]}" vertex="1" parent="1"><mxGeometry x="{n["cx"] - n["w"] / 2:.1f}" y="{n["cy"] - n["h"] / 2:.1f}" width="{n["w"]:.1f}" height="{n["h"]:.1f}" as="geometry"/></mxCell>')
        for i, f in enumerate(self.flows):
            A, B = self.nodes[f["a"]], self.nodes[f["b"]]
            (sx, sy), (tx, ty) = f["pts"][0], f["pts"][-1]
            ends = (
                f"exitX={(sx - (A['cx'] - A['w'] / 2)) / A['w']:.3f};exitY={(sy - (A['cy'] - A['h'] / 2)) / A['h']:.3f};exitDx=0;exitDy=0;"
                f"entryX={(tx - (B['cx'] - B['w'] / 2)) / B['w']:.3f};entryY={(ty - (B['cy'] - B['h'] / 2)) / B['h']:.3f};entryDx=0;entryDy=0;"
            )
            way = ""
            if len(f["pts"]) > 2:
                way = '<Array as="points">' + "".join(f'<mxPoint x="{x:.1f}" y="{y:.1f}"/>' for x, y in f["pts"][1:-1]) + "</Array>"
            cells.append(
                f'<mxCell id="f{i}" value="{e(f["guard"].replace(chr(10), "<br>"))}" style="edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;endArrow=block;endFill=1;strokeColor={INK};fontSize=9.5;fontStyle=2;fontColor={SOFT};labelBackgroundColor=#ffffff;align=left;verticalAlign=bottom;{ends}" edge="1" parent="1" source="{f["a"]}" target="{f["b"]}"><mxGeometry x="-0.7" relative="1" as="geometry">{way}</mxGeometry></mxCell>'
            )
        for i, (x, y, w, text) in enumerate(self.notes):
            h = len(text.split("\n")) * 13 + 10
            cells.append(f'<mxCell id="n{i}" value="{e(text.replace(chr(10), "<br>"))}" style="shape=note;whiteSpace=wrap;html=1;size=10;fillColor=#fffbe6;strokeColor=#b59b3a;fontSize=9.5;align=left;spacingLeft=4;verticalAlign=top;" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
        W, H = int(self.width), int(self.height)
        return (
            f'<mxfile host="aysh-care uml_kit" type="device"><diagram id="{e(self.name)}" name="{e(self.name)}">'
            f'<mxGraphModel dx="{W}" dy="{H}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="{W}" pageHeight="{H}" math="0" shadow="0">'
            f"<root>{''.join(cells)}</root></mxGraphModel></diagram></mxfile>"
        )


# ====================================================================== use case diagrams
class UCD:
    """Actors (stick figures), use cases (ellipses) inside a system boundary, associations, «include» / «extend»
    and generalisation."""

    def __init__(self, name: str, title: str, subtitle: str, width: float, height: float):
        self.name, self.title, self.subtitle = name, title, subtitle
        self.width, self.height = width, height
        self.actors: dict[str, dict] = {}
        self.cases: dict[str, dict] = {}
        self.boundary: tuple[float, float, float, float, str] | None = None
        self.links: list[dict] = []
        self.notes: list[tuple[float, float, float, str]] = []

    def system(self, x, y, w, h, label):
        self.boundary = (x, y, w, h, label)

    def actor(self, aid, x, y, label, stereo=""):
        """x, y: centre of the figure's head top."""
        self.actors[aid] = dict(id=aid, x=x, y=y, label=label, stereo=stereo)

    def case(self, cid, x, y, text, w=170, h=56):
        self.cases[cid] = dict(id=cid, x=x, y=y, w=w, h=h, text=text, lines=wrap(text, w - 34, 5.6))

    def link(self, a, b, kind="assoc", label="", lpos=0.5, ldx=0.0, ldy=0.0):
        self.links.append(dict(a=a, b=b, kind=kind, label=label, lpos=lpos, ldx=ldx, ldy=ldy))

    def note(self, x, y, w, text):
        self.notes.append((x, y, w, text))

    def _centre(self, i):
        if i in self.cases:
            c = self.cases[i]
            return c["x"], c["y"]
        a = self.actors[i]
        return a["x"], a["y"] + 30

    def _edge_point(self, i, tx, ty):
        """Where the line from the centre of i towards (tx, ty) leaves i."""
        cx, cy = self._centre(i)
        dx, dy = tx - cx, ty - cy
        if dx == 0 and dy == 0:
            return cx, cy
        if i in self.cases:
            c = self.cases[i]
            a, b = c["w"] / 2, c["h"] / 2
            t = 1 / math.sqrt((dx / a) ** 2 + (dy / b) ** 2)
            return cx + dx * t, cy + dy * t
        hw, hh = 22, (64 if dy > 0 else 38)  # actor box half sizes; below, the box includes the name
        t = min(hw / abs(dx) if dx else 1e9, hh / abs(dy) if dy else 1e9)
        return cx + dx * t, cy + dy * t

    def _ends(self, l):
        ax, ay = self._centre(l["a"])
        bx, by = self._centre(l["b"])
        return self._edge_point(l["a"], bx, by), self._edge_point(l["b"], ax, ay)

    def to_svg(self) -> str:
        e = html.escape
        W, H = self.width, self.height
        out = [
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="{FONT}" font-size="10.5">',
            "<defs>",
            f'<marker id="open" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10" fill="none" stroke="{INK}" stroke-width="1.3"/></marker>',
            f'<marker id="tri" viewBox="0 0 12 12" refX="12" refY="6" markerWidth="12" markerHeight="12" orient="auto-start-reverse"><path d="M0,0 L12,6 L0,12 z" fill="#fff" stroke="{INK}" stroke-width="1.2"/></marker>',
            "</defs>",
            f'<rect width="{W}" height="{H}" fill="#fff"/>',
            f'<text x="16" y="26" font-size="17" font-weight="bold" fill="{INK}">{e(self.title)}</text>',
        ]
        for i, ln in enumerate(self.subtitle.split("\n")):
            out.append(f'<text x="16" y="{46 + i * 14}" font-size="11" fill="{SOFT}">{e(ln)}</text>')
        if self.boundary:
            x, y, w, h, label = self.boundary
            out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#f8faff" stroke="{INK}" stroke-width="1.4"/>')
            out.append(f'<text x="{x + 14}" y="{y + 22}" font-size="14" font-weight="bold" fill="{INK}">{e(label)}</text>')
        for l in self.links:
            (x1, y1), (x2, y2) = self._ends(l)
            k = l["kind"]
            dash = ' stroke-dasharray="6 4"' if k in ("include", "extend") else ""
            mk = ' marker-end="url(#open)"' if k in ("include", "extend") else (' marker-end="url(#tri)"' if k == "gen" else "")
            out.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{INK}" stroke-width="1.2"{dash}{mk}/>')
            if l["label"]:
                lx = x1 + (x2 - x1) * l["lpos"] + l["ldx"]
                ly = y1 + (y2 - y1) * l["lpos"] + l["ldy"]
                for j, ln in enumerate(l["label"].split("\n")):
                    out.append(f'<text x="{lx:.1f}" y="{ly + j * 12:.1f}" text-anchor="middle" font-size="9.5" fill="{SOFT}" paint-order="stroke" stroke="#fff" stroke-width="3">{e(ln)}</text>')
        for c in self.cases.values():
            out.append(f'<ellipse cx="{c["x"]}" cy="{c["y"]}" rx="{c["w"] / 2}" ry="{c["h"] / 2}" fill="#ffffff" stroke="{INK}" stroke-width="1.3"/>')
            n0 = len(c["lines"])
            out.append(_svg_text_lines(c["x"], c["y"] - (n0 - 1) * 6.5 + 3.5, c["lines"], size=10.5))
        for a in self.actors.values():
            x, y = a["x"], a["y"]
            out.append(
                f'<g stroke="{INK}" stroke-width="1.6" fill="none"><circle cx="{x}" cy="{y + 9}" r="9" fill="#fff"/>'
                f'<line x1="{x}" y1="{y + 18}" x2="{x}" y2="{y + 44}"/><line x1="{x - 16}" y1="{y + 27}" x2="{x + 16}" y2="{y + 27}"/>'
                f'<line x1="{x}" y1="{y + 44}" x2="{x - 13}" y2="{y + 64}"/><line x1="{x}" y1="{y + 44}" x2="{x + 13}" y2="{y + 64}"/></g>'
            )
            ly = y + 80
            if a["stereo"]:
                out.append(f'<text x="{x}" y="{ly}" text-anchor="middle" font-size="9.5" fill="{SOFT}">«{e(a["stereo"])}»</text>')
                ly += 13
            out.append(f'<text x="{x}" y="{ly}" text-anchor="middle" font-size="11.5" font-weight="bold" fill="#14203a">{e(a["label"])}</text>')
        for x, y, w, text in self.notes:
            lines = text.split("\n")
            h = len(lines) * 13 + 10
            out.append(f'<path d="M{x},{y} h{w - 10} l10,10 v{h - 10} h{-w} z" fill="#fffbe6" stroke="#b59b3a"/>')
            out.append(_svg_text_lines(x + 7, y + 15, lines, size=9.5, anchor="start", fill="#4a4020"))
        out.append("</svg>")
        return "\n".join(out)

    def to_drawio(self) -> str:
        e = lambda s: html.escape(s, quote=True)
        cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
        cells.append(f'<mxCell id="title" value="{e(self.title)}" style="text;fontSize=17;fontStyle=1;fontColor={INK};" vertex="1" parent="1"><mxGeometry x="16" y="8" width="1200" height="26" as="geometry"/></mxCell>')
        sub = "<br>".join(html.escape(t) for t in self.subtitle.split("\n"))
        cells.append(f'<mxCell id="sub" value="{e(sub)}" style="text;html=1;fontSize=11;fontColor={SOFT};verticalAlign=top;" vertex="1" parent="1"><mxGeometry x="16" y="34" width="{self.width - 32}" height="{14 * len(self.subtitle.split(chr(10))) + 6}" as="geometry"/></mxCell>')
        if self.boundary:
            x, y, w, h, label = self.boundary
            cells.append(f'<mxCell id="sys" value="{e(label)}" style="rounded=0;whiteSpace=wrap;html=1;fillColor=#f8faff;strokeColor={INK};verticalAlign=top;align=left;spacingLeft=10;fontStyle=1;fontSize=14;" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
        for c in self.cases.values():
            cells.append(f'<mxCell id="{c["id"]}" value="{e(c["text"])}" style="ellipse;whiteSpace=wrap;html=1;fillColor=#ffffff;strokeColor={INK};fontSize=10.5;" vertex="1" parent="1"><mxGeometry x="{c["x"] - c["w"] / 2}" y="{c["y"] - c["h"] / 2}" width="{c["w"]}" height="{c["h"]}" as="geometry"/></mxCell>')
        for a in self.actors.values():
            label = (f"«{a['stereo']}»<br>" if a["stereo"] else "") + f"<b>{html.escape(a['label'])}</b>"
            cells.append(f'<mxCell id="{a["id"]}" value="{e(label)}" style="shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;strokeColor={INK};fillColor=#ffffff;fontSize=11;" vertex="1" parent="1"><mxGeometry x="{a["x"] - 16}" y="{a["y"]}" width="32" height="64" as="geometry"/></mxCell>')
        for i, l in enumerate(self.links):
            st = {
                "assoc": "endArrow=none;",
                "include": "endArrow=open;dashed=1;endSize=10;",
                "extend": "endArrow=open;dashed=1;endSize=10;",
                "gen": "endArrow=block;endFill=0;endSize=12;",
            }[l["kind"]]
            label = l["label"].replace("\n", "<br>")
            cells.append(f'<mxCell id="l{i}" value="{e(label)}" style="html=1;rounded=0;strokeColor={INK};fontSize=9.5;fontColor={SOFT};labelBackgroundColor=#ffffff;{st}" edge="1" parent="1" source="{l["a"]}" target="{l["b"]}"><mxGeometry relative="1" as="geometry"/></mxCell>')
        for i, (x, y, w, text) in enumerate(self.notes):
            h = len(text.split("\n")) * 13 + 10
            cells.append(f'<mxCell id="n{i}" value="{e(text.replace(chr(10), "<br>"))}" style="shape=note;whiteSpace=wrap;html=1;size=10;fillColor=#fffbe6;strokeColor=#b59b3a;fontSize=9.5;align=left;spacingLeft=4;verticalAlign=top;" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
        W, H = int(self.width), int(self.height)
        return (
            f'<mxfile host="aysh-care uml_kit" type="device"><diagram id="{e(self.name)}" name="{e(self.name)}">'
            f'<mxGraphModel dx="{W}" dy="{H}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="{W}" pageHeight="{H}" math="0" shadow="0">'
            f"<root>{''.join(cells)}</root></mxGraphModel></diagram></mxfile>"
        )
