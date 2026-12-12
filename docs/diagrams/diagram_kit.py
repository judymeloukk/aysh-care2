"""
Tiny diagram kit: one description of boxes, groups and arrows -> a draw.io file (editable in diagrams.net) and an SVG
(embedded in the PDF reports). Used by build.py; no third-party packages.

A Box is a rectangle with a title and optional compartments (lists of text lines), like a UML class or a table.
A Group is a labelled container drawn behind boxes. An Edge joins two boxes; the SVG draws it as an orthogonal line
between the nearest sides, draw.io routes it itself.
"""
from __future__ import annotations

import html
from dataclasses import dataclass, field

FONT = "Arial, Helvetica, sans-serif"
LINE_H = 13  # px per text line in compartments
TITLE_H = 22


@dataclass
class Box:
    id: str
    x: float
    y: float
    w: float
    title: str
    sections: list[list[str]] = field(default_factory=list)
    stereotype: str = ""
    fill: str = "#ffffff"
    stroke: str = "#1f2d4d"
    title_fill: str = "#dfe7f5"
    h: float | None = None  # fixed height; otherwise computed from the lines
    italic: bool = False
    center: bool = False  # centre the section lines (for simple labelled boxes)

    @property
    def head(self) -> float:
        return TITLE_H + (LINE_H if self.stereotype else 0)

    @property
    def height(self) -> float:
        if self.h:
            return self.h
        body = sum(len(s) * LINE_H + 6 for s in self.sections)
        return self.head + body + (2 if self.sections else 0)


@dataclass
class Group:
    id: str
    x: float
    y: float
    w: float
    h: float
    label: str
    fill: str = "#f6f8fc"
    stroke: str = "#8a9bbd"
    dashed: bool = True


@dataclass
class Edge:
    src: str
    dst: str
    label: str = ""
    kind: str = "assoc"  # assoc | dep | inherit | realize | compose | aggregate | flow
    src_mult: str = ""
    dst_mult: str = ""
    points: list[tuple[float, float]] | None = None  # full route incl. both ends; otherwise routed automatically
    label_pos: tuple[float, float, float] | None = None  # x, y, rotation in degrees (SVG only)


@dataclass
class Diagram:
    name: str
    width: float
    height: float
    title: str = ""
    boxes: list[Box] = field(default_factory=list)
    groups: list[Group] = field(default_factory=list)
    edges: list[Edge] = field(default_factory=list)
    notes: list[tuple[float, float, float, str]] = field(default_factory=list)  # x, y, w, text

    def box(self, *a, **k) -> Box:
        b = Box(*a, **k)
        self.boxes.append(b)
        return b

    def group(self, *a, **k) -> Group:
        g = Group(*a, **k)
        self.groups.append(g)
        return g

    def edge(self, *a, **k) -> Edge:
        e = Edge(*a, **k)
        self.edges.append(e)
        return e

    def get(self, bid: str) -> Box:
        for b in self.boxes:
            if b.id == bid:
                return b
        raise KeyError(bid)

    # ------------------------------------------------------------------ SVG
    def to_svg(self) -> str:
        e = html.escape
        out = [
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.width} {self.height}" width="{self.width}" height="{self.height}" font-family="{FONT}" font-size="11">',
            "<defs>",
            '<marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#1f2d4d"/></marker>',
            '<marker id="open" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10" fill="none" stroke="#1f2d4d" stroke-width="1.3"/></marker>',
            '<marker id="tri" viewBox="0 0 12 12" refX="12" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M0,0 L12,6 L0,12 z" fill="#fff" stroke="#1f2d4d" stroke-width="1.2"/></marker>',
            '<marker id="diamond" viewBox="0 0 14 10" refX="0" refY="5" markerWidth="13" markerHeight="10" orient="auto-start-reverse"><path d="M0,5 L7,0 L14,5 L7,10 z" fill="#1f2d4d"/></marker>',
            '<marker id="odiamond" viewBox="0 0 14 10" refX="0" refY="5" markerWidth="13" markerHeight="10" orient="auto-start-reverse"><path d="M0,5 L7,0 L14,5 L7,10 z" fill="#fff" stroke="#1f2d4d"/></marker>',
            "</defs>",
            f'<rect width="{self.width}" height="{self.height}" fill="#fff"/>',
        ]
        if self.title:
            out.append(f'<text x="16" y="26" font-size="17" font-weight="bold" fill="#1f2d4d">{e(self.title)}</text>')
        for g in self.groups:
            dash = ' stroke-dasharray="6 4"' if g.dashed else ""
            out.append(f'<rect x="{g.x}" y="{g.y}" width="{g.w}" height="{g.h}" rx="8" fill="{g.fill}" stroke="{g.stroke}" stroke-width="1.3"{dash}/>')
            out.append(f'<text x="{g.x + 10}" y="{g.y + 17}" font-size="12" font-weight="bold" fill="#3b4d73">{e(g.label)}</text>')
        for ed in self.edges:
            out.append(self._svg_edge(ed))
        for b in self.boxes:
            out.append(self._svg_box(b))
        for x, y, w, text in self.notes:
            lines = text.split("\n")
            h = len(lines) * LINE_H + 10
            out.append(f'<path d="M{x},{y} h{w - 10} l10,10 v{h - 10} h{-w} z" fill="#fffbe6" stroke="#b59b3a"/>')
            for i, ln in enumerate(lines):
                out.append(f'<text x="{x + 6}" y="{y + 15 + i * LINE_H}" font-size="10" fill="#4a4020">{e(ln)}</text>')
        out.append("</svg>")
        return "\n".join(out)

    def _svg_box(self, b: Box) -> str:
        e = html.escape
        h = b.height
        parts = [
            f'<rect x="{b.x}" y="{b.y}" width="{b.w}" height="{h}" rx="3" fill="{b.fill}" stroke="{b.stroke}" stroke-width="1.3"/>',
            f'<rect x="{b.x}" y="{b.y}" width="{b.w}" height="{b.head}" rx="3" fill="{b.title_fill}" stroke="{b.stroke}" stroke-width="1.3"/>',
        ]
        ty = b.y + 15
        if b.stereotype:
            parts.append(f'<text x="{b.x + b.w / 2}" y="{ty}" text-anchor="middle" font-size="9.5" fill="#3b4d73">«{e(b.stereotype)}»</text>')
            ty += LINE_H
        style = ' font-style="italic"' if b.italic else ""
        parts.append(f'<text x="{b.x + b.w / 2}" y="{ty}" text-anchor="middle" font-weight="bold" font-size="11.5" fill="#14203a"{style}>{e(b.title)}</text>')
        y = b.y + b.head
        for sec in b.sections:
            parts.append(f'<line x1="{b.x}" y1="{y}" x2="{b.x + b.w}" y2="{y}" stroke="{b.stroke}" stroke-width="0.8"/>')
            for i, ln in enumerate(sec):
                if b.center:
                    parts.append(f'<text x="{b.x + b.w / 2}" y="{y + 13 + i * LINE_H}" text-anchor="middle" font-size="10" fill="#222">{e(ln)}</text>')
                else:
                    parts.append(f'<text x="{b.x + 6}" y="{y + 13 + i * LINE_H}" font-size="10" fill="#222">{e(ln)}</text>')
            y += len(sec) * LINE_H + 6
        return "\n".join(parts)

    def _anchor(self, a: Box, b: Box):
        """Pick the sides of a and b that face each other; return the two points and whether the run is vertical."""
        ax1, ax2, ay1, ay2 = a.x, a.x + a.w, a.y, a.y + a.height
        bx1, bx2, by1, by2 = b.x, b.x + b.w, b.y, b.y + b.height
        if ay2 <= by1 or by2 <= ay1:  # one above the other
            ox1, ox2 = max(ax1, bx1), min(ax2, bx2)
            if ox2 - ox1 > 20:  # overlapping columns: straight vertical line
                x = (ox1 + ox2) / 2
                return (x, ay2 if ay2 <= by1 else ay1), (x, by1 if ay2 <= by1 else by2), "v"
            return ((ax1 + ax2) / 2, ay2 if ay2 <= by1 else ay1), ((bx1 + bx2) / 2, by1 if ay2 <= by1 else by2), "v"
        oy1, oy2 = max(ay1, by1), min(ay2, by2)
        if oy2 - oy1 > 16:
            y = (oy1 + oy2) / 2
            return (ax2 if ax2 <= bx1 else ax1, y), (bx1 if ax2 <= bx1 else bx2, y), "h"
        return (ax2 if ax2 <= bx1 else ax1, (ay1 + ay2) / 2), (bx1 if ax2 <= bx1 else bx2, (by1 + by2) / 2), "h"

    def _svg_edge(self, ed: Edge) -> str:
        if ed.points:
            return self._svg_routed(ed)
        e = html.escape
        a, b = self.get(ed.src), self.get(ed.dst)
        (x1, y1), (x2, y2), orient = self._anchor(a, b)
        if orient == "v" and x1 != x2:
            my = (y1 + y2) / 2
            d = f"M{x1},{y1} V{my} H{x2} V{y2}"
            lx, ly = (x1 + x2) / 2, my - 4
        elif orient == "h" and y1 != y2:
            mx = (x1 + x2) / 2
            d = f"M{x1},{y1} H{mx} V{y2} H{x2}"
            lx, ly = mx + 4, (y1 + y2) / 2
        else:
            d = f"M{x1},{y1} L{x2},{y2}"
            lx, ly = (x1 + x2) / 2 + (4 if orient == "v" else 0), (y1 + y2) / 2 - (0 if orient == "v" else 5)
        dash = ' stroke-dasharray="5 4"' if ed.kind in ("dep", "realize") else ""
        end = {"assoc": "", "flow": ' marker-end="url(#arrow)"', "dep": ' marker-end="url(#open)"', "inherit": ' marker-end="url(#tri)"', "realize": ' marker-end="url(#tri)"', "compose": ' marker-start="url(#diamond)"', "aggregate": ' marker-start="url(#odiamond)"'}[ed.kind]
        parts = [f'<path d="{d}" fill="none" stroke="#1f2d4d" stroke-width="1.2"{dash}{end}/>']
        if ed.label:
            anchor = "start" if orient == "v" else "middle"
            parts.append(f'<text x="{lx}" y="{ly}" text-anchor="{anchor}" font-size="9.5" fill="#3b4d73" paint-order="stroke" stroke="#fff" stroke-width="3">{e(ed.label)}</text>')
        for (px, py), (qx, qy), m in (((x1, y1), (x2, y2), ed.src_mult), ((x2, y2), (x1, y1), ed.dst_mult)):
            if not m:
                continue
            parts.append(self._mult(px, py, qx, qy, m, orient))
        return "\n".join(parts)

    @staticmethod
    def _mult(px, py, qx, qy, m, orient=None):
        """Multiplicity text next to the end (px, py) of a segment heading towards (qx, qy)."""
        vertical = orient == "v" if orient else abs(qx - px) < abs(qy - py)
        if vertical:
            tx, ty, anchor = px + 5, py + (12 if qy > py else -5), "start"
        else:
            tx, ty, anchor = px + (5 if qx > px else -5), py - 4, "start" if qx > px else "end"
        return f'<text x="{tx}" y="{ty}" text-anchor="{anchor}" font-size="9.5" font-weight="bold" fill="#1f2d4d">{html.escape(m)}</text>'

    def _svg_routed(self, ed: Edge) -> str:
        e = html.escape
        pts = ed.points
        d = "M" + " L".join(f"{x},{y}" for x, y in pts)
        dash = ' stroke-dasharray="5 4"' if ed.kind in ("dep", "realize") else ""
        end = {"assoc": "", "flow": ' marker-end="url(#arrow)"', "dep": ' marker-end="url(#open)"', "inherit": ' marker-end="url(#tri)"', "realize": ' marker-end="url(#tri)"', "compose": ' marker-start="url(#diamond)"', "aggregate": ' marker-start="url(#odiamond)"'}[ed.kind]
        parts = [f'<path d="{d}" fill="none" stroke="#1f2d4d" stroke-width="1.2"{dash}{end}/>']
        if ed.label and ed.label_pos:
            x, y, rot = ed.label_pos
            parts.append(f'<text x="{x}" y="{y}" text-anchor="middle" font-size="9.5" fill="#3b4d73" paint-order="stroke" stroke="#fff" stroke-width="3" transform="rotate({rot} {x} {y})">{e(ed.label)}</text>')
        elif ed.label:
            segs = list(zip(pts, pts[1:]))
            (ax, ay), (bx, by) = max(segs, key=lambda s: abs(s[0][0] - s[1][0]) + abs(s[0][1] - s[1][1]))
            if abs(ax - bx) >= abs(ay - by):
                parts.append(f'<text x="{(ax + bx) / 2}" y="{ay - 4}" text-anchor="middle" font-size="9.5" fill="#3b4d73" paint-order="stroke" stroke="#fff" stroke-width="3">{e(ed.label)}</text>')
            else:
                parts.append(f'<text x="{ax + 4}" y="{(ay + by) / 2}" font-size="9.5" fill="#3b4d73" paint-order="stroke" stroke="#fff" stroke-width="3">{e(ed.label)}</text>')
        if ed.src_mult:
            parts.append(self._mult(*pts[0], *pts[1], ed.src_mult))
        if ed.dst_mult:
            parts.append(self._mult(*pts[-1], *pts[-2], ed.dst_mult))
        return "\n".join(parts)

    # ---------------------------------------------------------------- draw.io
    def to_drawio(self) -> str:
        e = lambda s: html.escape(s, quote=True)
        cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
        if self.title:
            cells.append(f'<mxCell id="title" value="{e(self.title)}" style="text;fontSize=17;fontStyle=1;fontColor=#1f2d4d;" vertex="1" parent="1"><mxGeometry x="16" y="8" width="900" height="26" as="geometry"/></mxCell>')
        for g in self.groups:
            dash = "dashed=1;" if g.dashed else ""
            cells.append(
                f'<mxCell id="g_{g.id}" value="{e(g.label)}" style="rounded=1;arcSize=3;whiteSpace=wrap;html=1;{dash}fillColor={g.fill};strokeColor={g.stroke};verticalAlign=top;align=left;spacingLeft=8;fontStyle=1;fontColor=#3b4d73;" vertex="1" parent="1"><mxGeometry x="{g.x}" y="{g.y}" width="{g.w}" height="{g.h}" as="geometry"/></mxCell>'
            )
        for b in self.boxes:
            title = (f"«{b.stereotype}»<br>" if b.stereotype else "") + (f"<i>{e(b.title)}</i>" if b.italic else f"<b>{e(b.title)}</b>")
            cells.append(
                f'<mxCell id="{b.id}" value="{e(title)}" style="swimlane;fontStyle=0;childLayout=stackLayout;horizontal=1;startSize={b.head};fillColor={b.title_fill};swimlaneFillColor={b.fill};strokeColor={b.stroke};horizontalStack=0;resizeParent=1;collapsible=0;marginBottom=0;html=1;whiteSpace=wrap;" vertex="1" parent="1"><mxGeometry x="{b.x}" y="{b.y}" width="{b.w}" height="{b.height}" as="geometry"/></mxCell>'
            )
            for si, sec in enumerate(b.sections):
                if si:
                    cells.append(f'<mxCell id="{b.id}_l{si}" style="line;strokeWidth=1;fillColor=none;align=left;verticalAlign=middle;spacingTop=-1;spacingLeft=3;spacingRight=3;rotatable=0;labelPosition=right;points=[];portConstraint=eastwest;strokeColor=inherit;" vertex="1" parent="{b.id}"><mxGeometry width="{b.w}" height="6" as="geometry"/></mxCell>')
                text = "<br>".join(e(t) for t in sec)
                align = "center" if b.center else "left"
                cells.append(
                    f'<mxCell id="{b.id}_s{si}" value="{e(text)}" style="text;strokeColor=none;fillColor=none;align={align};verticalAlign=top;spacingLeft=4;spacingRight=4;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;html=1;fontSize=10;" vertex="1" parent="{b.id}"><mxGeometry width="{b.w}" height="{len(sec) * LINE_H + 6}" as="geometry"/></mxCell>'
                )
        for i, ed in enumerate(self.edges):
            style = {
                "assoc": "endArrow=none;",
                "flow": "endArrow=block;endFill=1;",
                "dep": "endArrow=open;dashed=1;",
                "inherit": "endArrow=block;endFill=0;endSize=12;",
                "realize": "endArrow=block;endFill=0;dashed=1;endSize=12;",
                "compose": "startArrow=diamondThin;startFill=1;endArrow=none;startSize=14;",
                "aggregate": "startArrow=diamondThin;startFill=0;endArrow=none;startSize=14;",
            }[ed.kind]
            ends, way = "", ""
            if ed.points:
                a, b = self.get(ed.src), self.get(ed.dst)
                (sx, sy), (tx, ty) = ed.points[0], ed.points[-1]
                ends = f"exitX={(sx - a.x) / a.w:.3f};exitY={(sy - a.y) / a.height:.3f};exitDx=0;exitDy=0;entryX={(tx - b.x) / b.w:.3f};entryY={(ty - b.y) / b.height:.3f};entryDx=0;entryDy=0;"
                if len(ed.points) > 2:
                    way = '<Array as="points">' + "".join(f'<mxPoint x="{x}" y="{y}"/>' for x, y in ed.points[1:-1]) + "</Array>"
            cells.append(
                f'<mxCell id="e{i}" value="{e(ed.label)}" style="edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;fontSize=9;{ends}{style}" edge="1" parent="1" source="{ed.src}" target="{ed.dst}"><mxGeometry relative="1" as="geometry">{way}</mxGeometry></mxCell>'
            )
            for side, m in (("-1", ed.src_mult), ("1", ed.dst_mult)):
                if m:
                    cells.append(f'<mxCell id="e{i}m{side}" value="{e(m)}" style="edgeLabel;resizable=0;html=1;align={"left" if side == "-1" else "right"};verticalAlign=bottom;fontSize=9;fontStyle=1;" connectable="0" vertex="1" parent="e{i}"><mxGeometry x="{side}" relative="1" as="geometry"><mxPoint as="offset"/></mxGeometry></mxCell>')
        for i, (x, y, w, text) in enumerate(self.notes):
            h = len(text.split("\n")) * LINE_H + 10
            cells.append(f'<mxCell id="n{i}" value="{e(text.replace(chr(10), "<br>"))}" style="shape=note;whiteSpace=wrap;html=1;size=10;fillColor=#fffbe6;strokeColor=#b59b3a;fontSize=10;align=left;spacingLeft=4;verticalAlign=top;" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
        body = "".join(cells)
        return (
            f'<mxfile host="aysh-care diagram_kit" type="device"><diagram id="{e(self.name)}" name="{e(self.name)}">'
            f'<mxGraphModel dx="{int(self.width)}" dy="{int(self.height)}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="{int(self.width)}" pageHeight="{int(self.height)}" math="0" shadow="0">'
            f"<root>{body}</root></mxGraphModel></diagram></mxfile>"
        )
