/**
 * Falling snow (loaded on demand by components/site/snow.tsx), matched to the team's snow clip: soft round flakes with a
 * bright centre and a blurred edge, 0.3-1.3 % of the screen width (the bigger ones softer and dimmer), falling at about
 * a third of the screen height per second (0.2-0.65) with a slow sideways drift, about 40 on screen (22 on phones).
 *
 * Snow settles on things. A flake that reaches the top edge of a button, the navbar, a product, a picture, a card or a
 * box stays there and builds a small, uneven clump (at most 5-6 px, 3.5-4.5 px on phones) that grows slowly and slowly
 * melts; flakes beside it fall past, and the rounded ends of a button or card shed it. Buttons, products, pictures and
 * plain cards are solid: no flake is ever drawn over them. A box with a button or picture inside (the navbar, the
 * checkout panels) catches half of the flakes along its top edge and lets the rest fall on in front of it, so the
 * button inside gets its share. The clumps belong to their element, so they move with it when the page scrolls or the
 * layout changes (also while a button lifts or presses), and they melt away when the page changes.
 *
 * The elements are a fixed list (SOLID and BOX below, plus anything marked `data-snow-catch`), found when the page
 * changes and measured only when it scrolls, resizes or moves, never on every frame. Nothing is drawn where something
 * covers the element (the mobile menu, a loading screen).
 *
 * Snow also gathers at the bottom of the screen in soft, uneven mounds that grow slowly up to a small cap (22 px, 10 px on
 * phones) and slowly melt. Wherever a button, link, text, picture or the 3D view sits on the bottom edge, the snow there
 * melts away within a second, so it never covers anything to read or click; on a page change it all melts.
 *
 * One canvas at device-pixel ratio 1 over the page, `pointer-events: none`. An element marked `data-snow-host` (the
 * Skin Care stage) gets its own canvas inside it, so the snow there falls behind the 3D products drawn above it.
 *
 * The snow can be played with: drag along it to roll a snowball, stack three balls into a snowman, click his head for
 * another hat, or double-click the snow to build one at once (see "Snowballs and snowmen" below).
 */

/** Solid things: buttons (the pill links like "Shop now" too), the navbar pill of the current page, products and
 *  pictures. */
const SOLID = [
  ".btn-solid",
  ".pill",
  ".site-nav__links a[aria-current='page']",
  ".pcard",
  ".pdp__media",
  ".line__img",
  ".hero__tile",
  ".place__img",
  ".cta__img",
  ".steps__photo",
  "[data-snow-catch]",
].join(", ");
/** Cards and boxes: solid too, unless one of the SOLID things is shown inside; then only their top edge catches. */
const BOX = [".site-nav", ".panel", ".summary", ".auth__card", ".hero__stat", ".cat-card", ".bento__card", ".cta__card", ".faq__item", ".radio-card"].join(", ");
const HOST = "[data-snow-host]";
const NAVY = "11, 27, 51";
/** The share of the flakes that settle on the top edge of a box with a button inside; the rest fall on in front of it. */
const BOX_CATCH = 0.5;

type Flake = {
  x: number;
  y: number;
  d: number; // diameter, px
  vy: number; // fall speed, screen heights per second
  vx: number; // drift, screen heights per second
  sway: number;
  freq: number;
  phase: number;
  a: number;
  soft: boolean;
};
/** Something snow settles on, as last measured (screen px). */
type Catcher = {
  el: Element;
  open: boolean; // a box with a button or picture inside: flakes may fall on in front of it
  radius: number; // its top corners' rounding, px
  left: number;
  top: number;
  right: number;
  bottom: number;
  edge: number; // px at each end that sheds the snow (the rounded corner)
  hidden: boolean; // covered by something else, or not shown
  measured: boolean;
};
/** Snow lying on a catcher: height per column of BIN px across its top edge, and each column's share of the cap. */
type Pile = { bins: Float32Array; caps: Float32Array; max: number; any: boolean };
type Host = { el: HTMLElement; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };

const BIN = 6; // px of an element's width per pile column
const GROUND_BIN = 8; // px of screen width per column of the snow at the bottom
/** What the snow at the bottom must never cover, besides lines of text. */
const KEEP_CLEAR = "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], img, svg, video, canvas, iframe";
const range = typeof document !== "undefined" ? document.createRange() : null;

/** Whether the element at a point on the bottom edge is something to click, a picture, or has a line of text within
 *  the band [top, bottom] near x. */
function keepClear(el: Element | null, x: number, top: number, bottom: number) {
  if (!el || el === document.body || el === document.documentElement) return false;
  if (el.closest(KEEP_CLEAR)) return true;
  for (const n of el.childNodes) {
    if (n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim() || !range) continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      if (r.bottom > top && r.top < bottom && r.left - 3 * GROUND_BIN < x && r.right + 3 * GROUND_BIN > x) return true;
    }
  }
  return false;
}

/** Smooth random ups and downs between `floor` and 1 for n columns: a few overlapping waves of random length (a higher
 *  `sharp` gives narrower humps with deeper dips between them). */
function uneven(n: number, kMin: number, kRange: number, floor = 0.45, sharp = 1) {
  const out = new Float32Array(n);
  const waves = Array.from({ length: 4 }, () => ({ k: kMin + Math.random() * kRange, p: Math.random() * 6.3, a: 0.5 + Math.random() }));
  const sum = waves.reduce((t, w) => t + w.a, 0);
  for (let i = 0; i < n; i++) {
    const v = waves.reduce((t, w) => t + w.a * Math.sin(i * w.k + w.p), 0) / sum; // -1..1
    out[i] = floor + (1 - floor) * (0.5 + 0.5 * v) ** sharp;
  }
  return out;
}

/** The same values stretched or squeezed to n columns (an element that changed width keeps its snow). */
function resample(a: Float32Array, n: number) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = a[Math.min(a.length - 1, Math.floor((i * a.length) / n))];
  return out;
}

/** A soft round flake: white centre, blurred edge and a faint navy rim so it still shows on the white pages. */
function sprite(soft: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (soft) {
    grad.addColorStop(0, "rgba(255,255,255,0.9)");
    grad.addColorStop(0.25, "rgba(255,255,255,0.7)");
    grad.addColorStop(0.6, "rgba(255,255,255,0.22)");
    grad.addColorStop(0.82, `rgba(${NAVY},0.07)`);
    grad.addColorStop(1, `rgba(${NAVY},0)`);
  } else {
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.58, "rgba(255,255,255,0.5)");
    grad.addColorStop(0.76, `rgba(${NAVY},0.14)`);
    grad.addColorStop(1, `rgba(${NAVY},0)`);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

function canvasLayer(style: string) {
  const c = document.createElement("canvas");
  c.setAttribute("aria-hidden", "true");
  c.style.cssText = `${style};width:100%;height:100%;pointer-events:none;display:block`;
  return c;
}

export function startSnow() {
  const main = canvasLayer("position:fixed;inset:0;z-index:900");
  document.body.appendChild(main);
  const ctx = main.getContext("2d")!;
  const sharp = sprite(false);
  const softSprite = sprite(true);

  let W = 0;
  let H = 0;
  const flakes: Flake[] = [];
  let host: Host | null = null;
  let hostW = 0;
  let hostH = 0;

  // The things snow settles on, the ones near the screen, and the snow lying on each.
  const catchers = new Map<Element, Catcher>();
  const visible = new Set<Catcher>();
  const piles = new Map<Element, Pile>();
  let remeasure = true; // measure every catcher near the screen on the next frame
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const c = catchers.get(e.target);
        if (!c) continue;
        if (e.isIntersecting) visible.add(c);
        else visible.delete(c);
      }
      remeasure = true;
    },
    { rootMargin: "120px 0px" },
  );
  const ro = new ResizeObserver(() => {
    remeasure = true;
  });
  ro.observe(document.documentElement);
  /** Elements in a transition or animation that holds catchers, and until when to follow them every frame (a transition
   *  for a second, an animation until it ends, or for 3 s per round of one that repeats). */
  const moving = new Map<Element, number>();

  const phone = () => W < 768;

  // Snow at the bottom of the screen: height per column, a fixed random cap per column (so the mounds are uneven) and
  // the columns where something to read or click sits on the bottom edge.
  let ground = new Float32Array(0);
  let groundCap = new Float32Array(0);
  let clearCols = new Uint8Array(0);
  let meltAll = 0; // seconds of quick melting left after a page change
  const groundMax = () => (phone() ? 10 : 22);

  function flake(atTop: boolean): Flake {
    const base = Math.min(W, 1440);
    const t = Math.random();
    const d = Math.max(3, base * (0.003 + t * t * 0.01));
    const big = Math.min(1, t * t);
    return {
      x: Math.random() * W,
      y: atTop ? -d : Math.random() * H,
      d,
      vy: 0.2 + 0.45 * Math.random() ** 1.6,
      vx: (Math.random() - 0.5) * 0.12,
      sway: 0.015 + Math.random() * 0.025,
      freq: 0.6 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2,
      a: 0.95 - 0.4 * big,
      soft: big > 0.45,
    };
  }

  /** Whether a box holds a SOLID thing that is actually shown (the navbar's pills are hidden on phones and tablets). */
  function holdsShown(box: Element) {
    for (const s of box.querySelectorAll(SOLID)) if (s.getClientRects().length > 0) return true;
    return false;
  }

  function restyle(c: Catcher) {
    const r = parseFloat(getComputedStyle(c.el).borderTopLeftRadius);
    c.radius = Number.isFinite(r) ? r : 0;
  }

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    main.width = W;
    main.height = H;
    const cols = Math.ceil(W / GROUND_BIN) + 1;
    if (ground.length !== cols) {
      ground = new Float32Array(cols);
      clearCols = new Uint8Array(cols);
      groundCap = uneven(cols, 0.02, 0.12);
      probe();
    }
    const count = phone() ? 22 : 40;
    if (flakes.length > count) flakes.length = count;
    while (flakes.length < count) flakes.push(flake(false));
    for (const c of catchers.values()) {
      restyle(c); // the corners can change at a breakpoint, and which buttons are shown
      if (!c.el.matches(SOLID)) c.open = holdsShown(c.el);
    }
    remeasure = true;
  }

  /** Find the page's catchers (and the Skin Care stage), forgetting the ones that have gone. */
  function scan() {
    const found = new Map<Element, boolean>();
    for (const el of document.querySelectorAll(SOLID)) found.set(el, false);
    for (const el of document.querySelectorAll(BOX)) if (!found.has(el)) found.set(el, holdsShown(el));
    for (const [el, c] of catchers) {
      if (found.has(el)) continue;
      io.unobserve(el);
      ro.unobserve(el);
      visible.delete(c);
      catchers.delete(el);
      piles.delete(el);
    }
    for (const [el, open] of found) {
      const known = catchers.get(el);
      if (known) {
        known.open = open;
        continue;
      }
      const c: Catcher = { el, open, radius: 0, left: 0, top: 0, right: 0, bottom: 0, edge: 6, hidden: true, measured: false };
      restyle(c);
      catchers.set(el, c);
      io.observe(el);
      ro.observe(el);
    }
    remeasure = true;
    const h = document.querySelector<HTMLElement>(HOST);
    if (h !== (host?.el ?? null)) {
      host?.canvas.remove();
      host = null;
      if (h) {
        const canvas = canvasLayer("position:absolute;inset:0");
        h.appendChild(canvas);
        host = { el: h, canvas, ctx: canvas.getContext("2d")! };
        hostW = hostH = 0;
      }
    }
  }

  let scanTimer = 0;
  const mo = new MutationObserver(() => {
    if (scanTimer) return;
    scanTimer = window.setTimeout(() => {
      scanTimer = 0;
      scan();
    }, 250);
  });
  mo.observe(document.body, { childList: true, subtree: true });

  /** Whether something else covers the catcher's top edge (all three test points), or it is not shown at all. */
  function isHidden(c: Catcher) {
    const el = c.el as Element & { checkVisibility?: (o: object) => boolean };
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return true;
    const y = c.top + 2;
    if (y < 0 || y >= H) return false;
    for (const t of [0.5, 0.25, 0.75]) {
      const x = c.left + (c.right - c.left) * t;
      if (x < 0 || x >= W) continue;
      const hit = document.elementFromPoint(x, y);
      if (!hit || c.el.contains(hit) || hit.contains(c.el)) return false;
    }
    return true;
  }

  function measure(c: Catcher) {
    const b = c.el.getBoundingClientRect();
    c.left = b.left;
    c.top = b.top;
    c.right = b.right;
    c.bottom = b.bottom;
    c.edge = Math.max(6, Math.min(c.radius, b.height / 2, b.width / 2));
    c.measured = true;
    c.hidden = b.width < 1 || b.height < 1 || isHidden(c);
    const p = piles.get(c.el);
    const n = Math.ceil(b.width / BIN) + 1;
    if (p && p.bins.length !== n) {
      p.bins = resample(p.bins, n);
      p.caps = resample(p.caps, n);
    }
  }

  const onScroll = () => {
    remeasure = true;
    probeSoon();
  };
  /** A transition or animation (or a new round of one) starting on a catcher or around one: follow it while it runs. */
  const onMoveStart = (e: Event) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    for (const el of catchers.keys()) {
      if (!t.contains(el)) continue;
      moving.set(t, Math.max(moving.get(t) ?? 0, performance.now() + (e.type === "transitionrun" ? 1000 : 3000)));
      return;
    }
  };
  const onAnimationEnd = (e: Event) => {
    if (e.target instanceof Element && moving.has(e.target)) moving.set(e.target, performance.now() + 50);
  };

  /** A flake settling on a catcher: it adds a small rounded clump of random width around where it lands. */
  function land(c: Catcher, f: Flake) {
    const n = Math.ceil((c.right - c.left) / BIN) + 1;
    let p = piles.get(c.el);
    if (!p) {
      p = { bins: new Float32Array(n), caps: uneven(n, 0.25, 0.5, 0.2, 1.4), max: 0, any: false };
      piles.set(c.el, p);
    } else if (p.bins.length !== n) {
      p.bins = resample(p.bins, n);
      p.caps = resample(p.caps, n);
    }
    const small = c.bottom - c.top < 80; // a button or a pill
    p.max = phone() ? (small ? 3.5 : 4.5) : small ? 5 : 6;
    const centre = (f.x - c.left) / BIN;
    const w = 0.8 + Math.random() * 1.4;
    const amp = Math.min(f.d, 7) * (0.16 + Math.random() * 0.12);
    const lo = c.left + c.edge;
    const hi = c.right - c.edge;
    for (let i = Math.max(0, Math.floor(centre - 2 * w)); i <= Math.min(n - 1, Math.ceil(centre + 2 * w)); i++) {
      const x = c.left + i * BIN + BIN / 2;
      if (x < lo || x > hi) continue; // never onto the rounded corner
      const k = Math.exp(-(((i - centre) / w) ** 2));
      p.bins[i] = Math.min(p.max * p.caps[i], p.bins[i] + amp * k);
    }
    p.any = true;
  }

  /** Snow lying on the catchers melts slowly (faster the higher it is), and quickly after a page change. */
  function meltPiles(dt: number) {
    for (const p of piles.values()) {
      if (!p.any) continue;
      let any = false;
      for (let i = 0; i < p.bins.length; i++) {
        const b = p.bins[i];
        if (b <= 0) continue;
        const rate = meltAll > 0 ? 8 : 0.01 + 0.06 * (b / (p.max * p.caps[i])) ** 2;
        p.bins[i] = Math.max(0, b - rate * dt);
        if (p.bins[i] > 0) any = true;
      }
      p.any = any;
    }
  }

  /** The snow lying on a catcher: soft white clumps along its top edge, only where flakes have landed. */
  function drawPile(c: Catcher, p: Pile) {
    const n = p.bins.length;
    const h = (i: number) => (p.bins[i - 1] ?? 0) * 0.25 + p.bins[i] * 0.5 + (p.bins[i + 1] ?? 0) * 0.25;
    const x = (i: number) => c.left + i * BIN + BIN / 2;
    const base = c.top + 1.5; // resting on the edge itself, which is the border, never the text
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (h(i) < 0.25) continue;
      let px = x(i) - BIN / 2;
      let py = base;
      ctx.moveTo(px, py);
      while (i < n && h(i) >= 0.25) {
        const nx = x(i);
        const ny = base - h(i);
        ctx.quadraticCurveTo(px, py, (px + nx) / 2, (py + ny) / 2);
        px = nx;
        py = ny;
        i++;
      }
      const ex = px + BIN / 2;
      ctx.quadraticCurveTo(px, py, (px + ex) / 2, (py + base) / 2);
      ctx.lineTo(ex, base);
      ctx.closePath();
    }
    ctx.fill();
  }

  /** Look along the bottom edge for anything the snow must not cover (every third column, spread to its neighbours). */
  function probe() {
    const n = ground.length;
    clearCols.fill(0);
    for (let i = 1; i < n; i += 3) {
      const x = Math.min(W - 1, i * GROUND_BIN);
      const top = H - groundMax() - 4;
      if (keepClear(document.elementFromPoint(x, H - 3), x, top, H) || keepClear(document.elementFromPoint(x, H - groundMax()), x, top, H)) {
        for (let j = i - 2; j <= i + 2; j++) if (j >= 0 && j < n) clearCols[j] = 1;
      }
    }
  }
  let probeTimer = 0;
  const probeSoon = () => {
    if (probeTimer) return;
    probeTimer = window.setTimeout(() => {
      probeTimer = 0;
      probe();
    }, 150);
  };
  // A slow safety pass for layout changes nothing else reports (the snow at the bottom, and every catcher's place).
  const probeEvery = window.setInterval(() => {
    probe();
    remeasure = true;
  }, 700);
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  document.addEventListener("transitionrun", onMoveStart, true);
  document.addEventListener("animationstart", onMoveStart, true);
  document.addEventListener("animationiteration", onMoveStart, true);
  document.addEventListener("animationend", onAnimationEnd, true);
  document.addEventListener("animationcancel", onAnimationEnd, true);

  function groundAt(x: number) {
    const i = Math.max(0, Math.min(ground.length - 1, Math.round(x / GROUND_BIN)));
    return ground[i];
  }

  /** A flake reaching the bottom: it adds a small rounded clump of random width around where it lands. */
  function settle(f: Flake) {
    const c = f.x / GROUND_BIN;
    const w = 1.2 + Math.random() * 3;
    const amp = Math.min(f.d, 9) * (0.1 + Math.random() * 0.15);
    const max = groundMax();
    for (let i = Math.max(0, Math.floor(c - 2 * w)); i <= Math.min(ground.length - 1, Math.ceil(c + 2 * w)); i++) {
      if (clearCols[i]) continue;
      const k = Math.exp(-(((i - c) / w) ** 2));
      ground[i] = Math.min(max * groundCap[i], ground[i] + amp * k);
    }
  }

  function melt(dt: number) {
    const max = groundMax();
    for (let i = 0; i < ground.length; i++) {
      if (ground[i] <= 0) continue;
      const rate = clearCols[i] ? 30 : meltAll > 0 ? 25 : 0.2 + 0.8 * (ground[i] / max) ** 2;
      ground[i] = Math.max(0, ground[i] - rate * dt);
    }
  }

  /** The snow at the bottom: one smooth white outline over the columns, a little bluer at the foot. */
  function drawGround() {
    const n = ground.length;
    let any = false;
    for (let i = 0; i < n; i++) if (ground[i] > 0.3) any = true;
    if (!any) return;
    const h = (i: number) => (ground[i - 1] ?? ground[i]) * 0.25 + ground[i] * 0.5 + (ground[i + 1] ?? ground[i]) * 0.25;
    ctx.beginPath();
    ctx.moveTo(0, H);
    let px = 0;
    let py = H - h(0);
    ctx.lineTo(px, py);
    for (let i = 1; i < n; i++) {
      const x = i * GROUND_BIN;
      const y = H - h(i);
      ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x;
      py = y;
    }
    ctx.lineTo(px, py);
    ctx.lineTo(W, H);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, H - groundMax(), 0, H);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(1, "#e6efff");
    ctx.fillStyle = grad;
    ctx.shadowColor = `rgba(${NAVY},0.28)`;
    ctx.shadowBlur = 5;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
  }

  // ---- Snowballs and snowmen ----
  // Drag along the snow lying on a card, a button, the navbar or the bottom of the screen and it rolls up into a ball
  // that grows with the snow it picks up. Pick a ball up and drop it on a bigger one to stack it: three make a snowman,
  // who gets a face, arms, a scarf and a hat (click or tap his head for another hat). A double-click (or double-tap) on
  // the snow builds one by itself. Balls stay where they are put and move with the page; when the page changes or their
  // card goes away they fall off, and after a few minutes untouched they melt. Nothing runs until the snow is touched:
  // a few listeners, and an empty list the frame loop skips.
  type Look = { hat: number; scarf: string; dir: number; at: number };
  type Ball = {
    r: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    state: "roll" | "held" | "fall" | "rest";
    c: Catcher | null; // what it lies on (null: the bottom of the screen, or another ball)
    dx: number; // where along it: from the element's left edge, or from the screen's left at the bottom
    below: Ball | null;
    above: Ball | null;
    spin: number;
    grow: number; // 0 to 1 while a ball built by a double-click swells up
    touched: number; // ms
    melt: number; // s
    away: boolean; // falling off for good: lands on nothing
    look: Look | null; // on the bottom ball of a snowman
  };
  type Spot = { c: Catcher | null; x: number };
  const balls: Ball[] = [];
  const spawns: { at: number; base: Ball; r: number }[] = [];
  const MAX_BALLS = 12;
  const LIFE = 180_000; // ms untouched before a ball melts
  const MELT = 2.5; // s
  const HATS = 5; // Santa hat, top hat, bobble hat, crown, party hat
  const SCARVES = ["#2f6fe4", "#e0453a", "#22b8a0"];
  const clamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
  const clamp01 = (v: number) => clamp(v, 0, 1);
  const easeBack = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
  const maxR = () => (phone() ? 16 : 22);

  /** Snow lying under a point (a finger gets a little more room). */
  function snowSpot(x: number, y: number, finger: boolean): Spot | null {
    const g = groundAt(x);
    if (g > (phone() ? 2 : 3) && y >= H - g - (finger ? 18 : 12) && y <= H) return { c: null, x: clamp(x, 6, W - 6) };
    for (const c of visible) {
      if (!c.measured || c.hidden || x < c.left || x > c.right) continue;
      if (y < c.top - (finger ? 16 : 14) || y > c.top + (finger ? 4 : 1)) continue;
      const p = piles.get(c.el);
      if (!p?.any) continue;
      const k = Math.floor((x - c.left) / BIN);
      for (let j = k - 3; j <= k + 3; j++) if ((p.bins[j] ?? 0) >= 1) return { c, x };
    }
    return null;
  }

  const surfaceY = (c: Catcher | null, x: number) => (c ? c.top + 1 : H - Math.min(groundAt(x), 5));
  const surfaceX = (c: Catcher | null, x: number, r: number) =>
    c ? clamp(x, c.left + c.edge + r * 0.5, c.right - c.edge - r * 0.5) : clamp(x, r, W - r);

  /** Rolling from one x to another takes up the snow under the ball, and the ball grows by what it took. */
  function gather(b: Ball, from: number, to: number) {
    const dist = Math.abs(to - from);
    if (!dist) return;
    const lo = Math.min(from, to) - b.r * 0.5;
    const hi = Math.max(from, to) + b.r * 0.5;
    let got = 0;
    const take = (cols: Float32Array, i: number) => {
      const t = Math.min(cols[i], dist * 0.12);
      cols[i] -= t;
      got += t;
    };
    if (b.c) {
      const p = piles.get(b.c.el);
      if (p) for (let i = Math.max(0, Math.floor((lo - b.c.left) / BIN)); i <= Math.min(p.bins.length - 1, (hi - b.c.left) / BIN); i++) take(p.bins, i);
    } else {
      for (let i = Math.max(0, Math.floor(lo / GROUND_BIN)); i <= Math.min(ground.length - 1, hi / GROUND_BIN); i++) take(ground, i);
    }
    b.r = Math.min(maxR(), Math.sqrt(b.r * b.r + (got * BIN * 2.2) / Math.PI));
    b.spin += (to - from) / b.r;
  }

  function newBall(r: number, spot: Spot, state: Ball["state"]): Ball {
    if (balls.length >= MAX_BALLS) {
      // Room for one more: the stack touched longest ago falls away.
      const old = balls.filter((b) => b.state === "rest" && !b.below).sort((a, b) => a.touched - b.touched)[0];
      if (old) fallStack(old, true);
    }
    const b: Ball = {
      r,
      x: spot.x,
      y: surfaceY(spot.c, spot.x) - r,
      vx: 0,
      vy: 0,
      state,
      c: spot.c,
      dx: spot.c ? spot.x - spot.c.left : spot.x,
      below: null,
      above: null,
      spin: 0,
      grow: 1,
      touched: performance.now(),
      melt: 0,
      away: false,
      look: null,
    };
    balls.push(b);
    return b;
  }

  const baseOf = (b: Ball) => {
    while (b.below) b = b.below;
    return b;
  };
  const topOf = (b: Ball) => {
    while (b.above) b = b.above;
    return b;
  };
  const height = (b: Ball) => {
    let n = 1;
    for (let t = baseOf(b); t.above; t = t.above) n++;
    return n;
  };

  /** A ball and everything on it drop (`away`: off the page, without landing on anything). */
  function fallStack(b: Ball, away = false) {
    if (b.below) b.below.above = null;
    b.below = null;
    for (let t: Ball | null = b; t; ) {
      const next: Ball | null = t.above;
      t.state = "fall";
      t.c = null;
      t.below = null;
      t.above = null;
      t.away = away;
      t.vy = Math.min(t.vy, 0);
      t = next;
    }
  }

  function remove(b: Ball) {
    if (b.above) fallStack(b.above);
    if (b.below) b.below.above = null;
    balls.splice(balls.indexOf(b), 1);
  }

  /** The top ball under a point (only the top of a stack can be picked up). */
  function hitBall(x: number, y: number, finger: boolean) {
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      if ((b.state === "rest" || b.state === "roll") && Math.hypot(x - b.x, y - b.y) < b.r + (finger ? 10 : 3) && shown(b)) return topOf(b);
    }
    return null;
  }
  const shown = (b: Ball) => {
    const base = baseOf(b);
    return !base.c || (visible.has(base.c) && base.c.measured && !base.c.hidden);
  };

  // ---- pointer: roll, pick up, drop; a click on a snowman's head changes his hat; a double-click builds one ----
  let drag: { b: Ball | null; spot: Spot | null; id: number; finger: boolean; x0: number; y0: number; lx: number; ly: number; t: number; vx: number; vy: number; moved: boolean } | null = null;
  let grabbed = false; // read by touchstart, to keep the page from scrolling under the finger
  let quietUntil = 0; // swallow the click that ends a drag
  let tap = { t: 0, x: 0, y: 0 };
  let lastBuilt = -1e9;
  let hover: { x: number; y: number; target: EventTarget | null } | null = null;
  let cursor = "";
  const setCursor = (v: string) => {
    if (v === cursor) return;
    cursor = v;
    document.documentElement.style.cursor = v;
  };
  const control = (t: EventTarget | null) => t instanceof Element && !!t.closest(KEEP_CLEAR);

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || drag) return;
    const finger = e.pointerType !== "mouse";
    const b = hitBall(e.clientX, e.clientY, finger);
    const spot = b || control(e.target) ? null : snowSpot(e.clientX, e.clientY, finger);
    if (!b && !spot) return;
    drag = { b, spot, id: e.pointerId, finger, x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, t: e.timeStamp, vx: 0, vy: 0, moved: false };
    grabbed = true;
    if (!finger) e.preventDefault(); // no text selection
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) {
      if (e.pointerType === "mouse" && !e.buttons) hover = { x: e.clientX, y: e.clientY, target: e.target };
      return;
    }
    const { clientX: x, clientY: y } = e;
    const dt = Math.max(8, e.timeStamp - drag.t) / 1000;
    drag.vx = drag.vx * 0.5 + ((x - drag.lx) / dt) * 0.5;
    drag.vy = drag.vy * 0.5 + ((y - drag.ly) / dt) * 0.5;
    drag.lx = x;
    drag.ly = y;
    drag.t = e.timeStamp;
    if (!drag.moved) {
      if (Math.hypot(x - drag.x0, y - drag.y0) < 5) return;
      drag.moved = true;
      if (drag.b) {
        const b = drag.b;
        if (b.below) b.below.above = null;
        b.below = null;
        b.c = null;
        b.state = "held";
      } else if (drag.spot) drag.b = newBall(4, drag.spot, "roll");
      document.documentElement.style.userSelect = "none";
      setCursor("grabbing");
    }
    const b = drag.b;
    if (!b) return;
    b.touched = performance.now();
    if (b.state === "roll") {
      if (y < surfaceY(b.c, b.x) - b.r * 2 - 36) {
        b.state = "held"; // lifted off the snow
        b.c = null;
      } else {
        const from = b.c ? b.c.left + b.dx : b.dx;
        const to = surfaceX(b.c, x, b.r);
        gather(b, from, to);
        b.dx = b.c ? to - b.c.left : to;
      }
    }
    if (b.state === "held") {
      b.x = x;
      b.y = y - (drag.finger ? b.r + 14 : 0); // above the finger, so it can be seen
    }
  };

  const onPointerEnd = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { b, moved, finger } = drag;
    if (moved && b) {
      if (b.state === "held") {
        // Let go while still moving: a gentle toss; held still: it just drops.
        const moving = e.timeStamp - drag.t < 60;
        b.state = "fall";
        b.vx = moving ? clamp(drag.vx * 0.3, -350, 350) : 0;
        b.vy = moving ? clamp(drag.vy * 0.3, -300, 300) : 0;
      } else if (b.state === "roll") b.state = "rest";
      b.touched = performance.now();
      quietUntil = performance.now() + 400;
    } else if (!moved && b) {
      const base = baseOf(b);
      if (base.look && base.above?.above === b) base.look.hat = (base.look.hat + 1) % HATS;
      quietUntil = performance.now() + 400;
    } else if (!moved && finger && e.type === "pointerup") {
      // A double-tap on the snow (iPhones do not always send a dblclick).
      if (e.timeStamp - tap.t < 350 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 30) {
        tap.t = 0;
        build(e.clientX, e.clientY, e.target, true);
      } else tap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
    }
    drag = null;
    grabbed = false;
    document.documentElement.style.userSelect = "";
    setCursor("");
  };
  const onTouchStart = (e: TouchEvent) => {
    if (grabbed) e.preventDefault(); // the finger is on the snow or a ball: no scrolling while it rolls
  };
  const onClick = (e: MouseEvent) => {
    if (performance.now() > quietUntil) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onDblClick = (e: MouseEvent) => build(e.clientX, e.clientY, e.target, false);

  /** A double-click on the snow: a big ball swells up there, and two smaller ones drop on it. */
  function build(x: number, y: number, target: EventTarget | null, finger: boolean) {
    const now = performance.now();
    if (now - lastBuilt < 500 || control(target) || hitBall(x, y, finger)) return;
    const spot = snowSpot(x, y, finger);
    if (!spot) return;
    lastBuilt = now;
    window.getSelection()?.removeAllRanges(); // the double-click selected a word under the snow
    const r = phone() ? 12 : 17;
    spot.x = surfaceX(spot.c, spot.x, r);
    const base = newBall(r, spot, "rest");
    base.grow = 0;
    gather(base, spot.x - r, spot.x + r); // it takes the snow it stands on
    base.r = r;
    spawns.push({ at: now + 450, base, r: r * 0.74 }, { at: now + 900, base, r: r * 0.54 });
  }

  document.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("pointerup", onPointerEnd, { passive: true });
  document.addEventListener("pointercancel", onPointerEnd, { passive: true });
  document.addEventListener("touchstart", onTouchStart, { passive: false });
  document.addEventListener("click", onClick, true);
  document.addEventListener("dblclick", onDblClick, { passive: true });

  // ---- each frame ----
  function place(b: Ball) {
    if (b.below) {
      b.x = b.below.x;
      b.y = b.below.y - b.below.r - b.r * 0.75;
    } else if (b.c) {
      if (!b.c.el.isConnected) return fallStack(b); // its card went away
      b.x = b.c.left + b.dx;
      b.y = b.c.top + 1 - b.r;
    } else {
      b.dx = Math.min(b.dx, W - b.r);
      b.x = b.dx;
      b.y = H - Math.min(groundAt(b.x), 5) - b.r;
    }
  }

  function fall(b: Ball, dt: number, active: Catcher[]) {
    const prevY = b.y;
    b.vy += 2200 * dt;
    b.vx *= 0.985;
    b.x = clamp(b.x + b.vx * dt, b.r, W - b.r);
    b.y += b.vy * dt;
    if (b.y - b.r > H + 20) return remove(b);
    if (b.away) return;
    // On top of another ball (a smaller one stacks; at most three high)...
    for (const t of balls) {
      if (t === b || t.state !== "rest" || t.above || !shown(t) || height(t) >= 3 || t.r < b.r * 0.8 || Math.abs(b.x - t.x) > t.r * 1.2) continue; // a forgiving aim
      const y = t.y - t.r - b.r * 0.75;
      if (prevY <= y + 2 && b.y >= y) {
        b.state = "rest";
        b.below = t;
        t.above = b;
        b.vx = b.vy = 0;
        place(b);
        const base = baseOf(b);
        for (let s: Ball | null = base; s; s = s.above) s.touched = performance.now();
        if (height(b) === 3) {
          base.look ??= { hat: Math.floor(Math.random() * HATS), scarf: SCARVES[Math.floor(Math.random() * SCARVES.length)], dir: Math.random() < 0.5 ? -1 : 1, at: 0 };
          base.look.at = performance.now();
        }
        return;
      }
    }
    // ...on the top edge of a card or button...
    for (const c of active) {
      if (b.x < c.left + c.edge || b.x > c.right - c.edge) continue;
      if (prevY + b.r <= c.top + 3 && b.y + b.r >= c.top + 1) {
        b.state = "rest";
        b.c = c;
        b.dx = b.x - c.left;
        b.vx = b.vy = 0;
        place(b);
        return;
      }
    }
    // ...or at the bottom of the screen.
    if (b.y + b.r >= H - Math.min(groundAt(b.x), 5)) {
      b.state = "rest";
      b.c = null;
      b.dx = b.x;
      b.vx = b.vy = 0;
      place(b);
    }
  }

  function stepBalls(dt: number, now: number, active: Catcher[]) {
    for (let i = spawns.length - 1; i >= 0; i--) {
      const s = spawns[i];
      if (now < s.at) continue;
      spawns.splice(i, 1);
      const top = topOf(s.base);
      if (!balls.includes(s.base) || s.base.state !== "rest" || height(top) >= 3) continue;
      const b = newBall(s.r, { c: null, x: top.x }, "fall");
      b.y = top.y - top.r - 70;
    }
    for (const b of [...balls]) {
      if (b.grow < 1) b.grow = Math.min(1, b.grow + dt * 2.2);
      if ((b.state === "rest" || b.state === "roll") && !b.below) {
        place(b);
        for (let t = b.above; t; t = t.above) place(t);
        if (b.state === "rest" && b !== drag?.b) {
          let touched = 0;
          for (let t: Ball | null = b; t; t = t.above) touched = Math.max(touched, t.touched);
          if (now - touched > LIFE || b.melt) b.melt += dt;
          if (b.melt > MELT) {
            for (let t: Ball | null = b; t; ) {
              const next: Ball | null = t.above;
              balls.splice(balls.indexOf(t), 1);
              t = next;
            }
          }
        }
      } else if (b.state === "fall") fall(b, dt, active);
    }
    drawBalls(now);
  }

  /** A snowball, lit from the top left; while it rolls, two specks of earth turn with it. */
  function ball(x: number, y: number, r: number, spin: number | null) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#dbe5f5");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (spin === null || r < 6) return;
    ctx.save();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "rgba(120,140,170,0.55)";
    for (const a of [spin, spin + 2.4]) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, Math.max(1, r * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBalls(now: number) {
    ctx.save();
    ctx.shadowColor = `rgba(${NAVY},0.3)`;
    ctx.shadowBlur = 3;
    const order = [...balls].sort((a, b) => Number(a.state === "held") - Number(b.state === "held")); // the one in hand on top
    for (const b of order) {
      if (!shown(b)) continue;
      const melt = baseOf(b).melt;
      ctx.globalAlpha = 1 - clamp01(melt / MELT);
      const r = b.r * (b.grow < 1 ? 0.3 + 0.7 * easeBack(b.grow) : 1) * (1 - 0.3 * clamp01(melt / MELT));
      ball(b.x, b.y + (b.r - r), r, b.state === "roll" ? b.spin : null);
    }
    ctx.shadowColor = "transparent";
    for (const b of balls) {
      const mid = b.above;
      const head = mid?.above;
      if (!b.look || b.below || !mid || !head || mid.state !== "rest" || head.state !== "rest" || !shown(b)) continue;
      ctx.globalAlpha = clamp01((now - b.look.at) / 400) * (1 - clamp01(b.melt / MELT));
      dress(b.look, mid, head);
    }
    ctx.restore();
  }

  /** The snowman's face, buttons, stick arms, scarf and hat. */
  function dress(look: Look, mid: Ball, head: Ball) {
    const { dir } = look;
    const r1 = mid.r;
    const r2 = head.r;
    const { x, y: y2 } = head;
    const y1 = mid.y;
    ctx.fillStyle = "#1b2433";
    for (const ex of [-0.36, 0.36]) {
      ctx.beginPath();
      ctx.arc(x + ex * r2 + dir * r2 * 0.12, y2 - r2 * 0.12, Math.max(1.1, r2 * 0.13), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const by of [-0.3, 0.25]) {
      ctx.beginPath();
      ctx.arc(x, y1 + by * r1, Math.max(1, r1 * 0.1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#f08a24"; // the carrot
    ctx.beginPath();
    ctx.moveTo(x + dir * r2 * 0.1, y2);
    ctx.lineTo(x + dir * r2 * 1.05, y2 + r2 * 0.2);
    ctx.lineTo(x + dir * r2 * 0.1, y2 + r2 * 0.3);
    ctx.fill();
    ctx.strokeStyle = "#7a5230";
    ctx.lineWidth = Math.max(1.2, r1 * 0.14);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const s of [-1, 1]) {
      const ax = x + s * r1 * 0.85;
      const ay = y1 - r1 * 0.1;
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + s * r1 * 1.3, ay - r1 * 0.75);
      ctx.moveTo(ax + s * r1 * 0.8, ay - r1 * 0.45);
      ctx.lineTo(ax + s * r1 * 0.85, ay - r1 * 0.95);
    }
    ctx.stroke();
    ctx.fillStyle = look.scarf;
    const sy = y1 - r1 * 0.78;
    ctx.beginPath();
    ctx.ellipse(x, sy, r1 * 0.78, r1 * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - dir * r1 * 0.35, sy);
    ctx.lineTo(x - dir * r1 * 0.55, sy + r1 * 0.85);
    ctx.lineTo(x - dir * r1 * 0.15, sy + r1 * 0.8);
    ctx.lineTo(x - dir * r1 * 0.05, sy);
    ctx.fill();
    hat(look.hat, x, y2 - r2 * 0.72, r2, dir);
  }

  /** One of five hats, sitting on the head (x, y: its band). */
  function hat(kind: number, x: number, y: number, r: number, dir: number) {
    const fill = (c: string) => {
      ctx.fillStyle = c;
      ctx.fill();
    };
    ctx.beginPath();
    if (kind === 0) {
      // Santa hat: a red cone flopping to one side, white fur band and bobble.
      ctx.moveTo(x - r * 0.85, y);
      ctx.quadraticCurveTo(x - r * 0.2, y - r * 1.5, x + dir * r * 1.05, y - r * 0.75);
      ctx.quadraticCurveTo(x + dir * r * 0.25, y - r * 0.9, x + r * 0.85, y);
      fill("#d9342b");
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.92, r * 0.22, 0, 0, Math.PI * 2);
      ctx.arc(x + dir * r * 1.05, y - r * 0.75, r * 0.2, 0, Math.PI * 2);
      fill("#ffffff");
    } else if (kind === 1) {
      // Top hat: black, with a red band.
      ctx.ellipse(x, y, r * 0.95, r * 0.18, 0, 0, Math.PI * 2);
      ctx.rect(x - r * 0.6, y - r * 1.15, r * 1.2, r * 1.15);
      fill("#1b2433");
      ctx.beginPath();
      ctx.rect(x - r * 0.6, y - r * 0.38, r * 1.2, r * 0.22);
      fill("#d9342b");
    } else if (kind === 2) {
      // Bobble hat: a knitted dome with a stripe and a bobble.
      ctx.arc(x, y, r * 0.82, Math.PI, 0);
      fill("#2f6fe4");
      ctx.beginPath();
      ctx.rect(x - r * 0.86, y - r * 0.18, r * 1.72, r * 0.26);
      ctx.arc(x, y - r * 0.9, r * 0.22, 0, Math.PI * 2);
      fill("#ffffff");
    } else if (kind === 3) {
      // Crown.
      ctx.moveTo(x - r * 0.7, y);
      ctx.lineTo(x - r * 0.75, y - r * 0.75);
      ctx.lineTo(x - r * 0.38, y - r * 0.38);
      ctx.lineTo(x, y - r * 0.9);
      ctx.lineTo(x + r * 0.38, y - r * 0.38);
      ctx.lineTo(x + r * 0.75, y - r * 0.75);
      ctx.lineTo(x + r * 0.7, y);
      ctx.closePath();
      fill("#f2c14e");
      ctx.beginPath();
      ctx.arc(x, y - r * 0.25, r * 0.1, 0, Math.PI * 2);
      fill("#e0453a");
    } else {
      // Party hat: a striped cone, a little tilted.
      ctx.moveTo(x - r * 0.6, y);
      ctx.lineTo(x + dir * r * 0.25, y - r * 1.35);
      ctx.lineTo(x + r * 0.6, y);
      ctx.closePath();
      fill("#22b8a0");
      ctx.beginPath();
      ctx.moveTo(x - r * 0.38, y - r * 0.45);
      ctx.lineTo(x + r * 0.42 + dir * r * 0.1, y - r * 0.45);
      ctx.lineTo(x + r * 0.32 + dir * r * 0.12, y - r * 0.65);
      ctx.lineTo(x - r * 0.25 + dir * r * 0.12, y - r * 0.65);
      ctx.closePath();
      fill("#f2c14e");
      ctx.beginPath();
      ctx.arc(x + dir * r * 0.25, y - r * 1.38, r * 0.15, 0, Math.PI * 2);
      fill("#e0453a");
    }
  }

  /** Mouse over the snow or a ball: a grab hand, so people find out they can roll it (checked once a frame). */
  function checkHover() {
    const h = hover;
    hover = null;
    if (!h || drag) return;
    setCursor(hitBall(h.x, h.y, false) || (!control(h.target) && snowSpot(h.x, h.y, false)) ? "grab" : "");
  }

  function draw(g: CanvasRenderingContext2D, f: Flake) {
    const s = f.d * 1.7;
    g.globalAlpha = f.a;
    g.drawImage(f.soft ? softSprite : sharp, f.x - s / 2, f.y - s / 2, s, s);
  }

  let raf = 0;
  let last = performance.now();
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (W !== window.innerWidth || H !== window.innerHeight) resize();

    // Catcher positions: all of them after a scroll or layout change, otherwise only the ones moving right now.
    if (remeasure) {
      remeasure = false;
      for (const c of visible) measure(c);
    } else if (moving.size) {
      for (const [root, until] of moving) {
        if (until < now) {
          moving.delete(root);
          remeasure = true; // one last look where it came to rest
          continue;
        }
        for (const c of visible) if (root.contains(c.el)) measure(c);
      }
    }
    const active: Catcher[] = [];
    for (const c of visible) if (c.measured && !c.hidden && c.bottom > 0 && c.top < H) active.push(c);
    const hr = host ? host.el.getBoundingClientRect() : null;
    const t = now / 1000;

    for (const f of flakes) {
      const before = f.y + f.d * 0.3;
      f.y += f.vy * H * dt;
      f.x += (f.vx + Math.sin(t * f.freq + f.phase) * f.sway) * H * dt;
      if (f.x < -f.d) f.x += W + 2 * f.d;
      else if (f.x > W + f.d) f.x -= W + 2 * f.d;
      if (f.y - f.d > H) {
        Object.assign(f, flake(true));
        continue;
      }
      const after = f.y + f.d * 0.3;
      const col = Math.round(f.x / GROUND_BIN);
      if (after >= H - groundAt(f.x) && f.x >= 0 && f.x < W && !clearCols[col]) {
        settle(f);
        Object.assign(f, flake(true));
        continue;
      }
      for (const c of active) {
        if (f.x < c.left || f.x > c.right) continue;
        const flat = f.x > c.left + c.edge && f.x < c.right - c.edge;
        if (before <= c.top && after >= c.top) {
          if (c.open && !(flat && Math.random() < BOX_CATCH)) continue; // falls on in front of the box
          if (flat) land(c, f); // the rounded corners shed it
          Object.assign(f, flake(true));
          break;
        }
        if (!c.open && f.y > c.top && f.y < c.bottom) {
          Object.assign(f, flake(true)); // it scrolled over the flake: it never comes out the other side
          break;
        }
      }
    }

    melt(dt);
    meltPiles(dt);
    meltAll = Math.max(0, meltAll - dt);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    for (const c of active) if (!c.open) ctx.rect(c.left, c.top, c.right - c.left, c.bottom - c.top);
    if (hr && hr.bottom > 0 && hr.top < H) ctx.rect(hr.left, hr.top, hr.width, hr.height);
    ctx.clip("evenodd");
    for (const f of flakes) draw(ctx, f);
    ctx.restore();

    // The snow lying on top of things, with a faint shadow above it so it shows on the white pages (the part of the
    // shadow that would fall on the element is cut off, so it never covers a button's face or text).
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff";
    ctx.shadowColor = `rgba(${NAVY},0.3)`;
    ctx.shadowBlur = 3;
    for (const c of active) {
      const p = piles.get(c.el);
      if (!p?.any) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(c.left - 4, c.top - 20, c.right - c.left + 8, 21.5);
      ctx.clip();
      drawPile(c, p);
      ctx.restore();
    }
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    drawGround();
    if (hover) checkHover();
    if (balls.length || spawns.length) stepBalls(dt, now, active);

    if (host && hr && hr.bottom > 0 && hr.top < H) {
      const w = Math.round(hr.width);
      const h = Math.round(hr.height);
      if (w !== hostW || h !== hostH) {
        host.canvas.width = hostW = w;
        host.canvas.height = hostH = h;
      }
      const g = host.ctx;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      g.setTransform(1, 0, 0, 1, -hr.left, -hr.top);
      for (const f of flakes) {
        if (f.x + f.d < hr.left || f.x - f.d > hr.right || f.y + f.d < hr.top || f.y - f.d > hr.bottom) continue;
        draw(g, f);
      }
      g.globalAlpha = 1;
    }
  }

  resize();
  scan();
  raf = requestAnimationFrame(frame);

  return {
    /** A new page: melt all the lying snow away and look for the new page's catchers. */
    clear() {
      meltAll = 1.2;
      for (const b of balls) if (!b.below) fallStack(b, true); // they drop off with the old page
      spawns.length = 0;
      drag = null;
      grabbed = false;
      moving.clear();
      scan();
      probeSoon();
    },
    stop() {
      cancelAnimationFrame(raf);
      window.clearTimeout(scanTimer);
      window.clearTimeout(probeTimer);
      window.clearInterval(probeEvery);
      document.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("transitionrun", onMoveStart, true);
      document.removeEventListener("animationstart", onMoveStart, true);
      document.removeEventListener("animationiteration", onMoveStart, true);
      document.removeEventListener("animationend", onAnimationEnd, true);
      document.removeEventListener("animationcancel", onAnimationEnd, true);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerup", onPointerEnd);
      document.removeEventListener("pointercancel", onPointerEnd);
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("dblclick", onDblClick);
      setCursor("");
      document.documentElement.style.userSelect = "";
      mo.disconnect();
      io.disconnect();
      ro.disconnect();
      main.remove();
      host?.canvas.remove();
    },
  };
}
