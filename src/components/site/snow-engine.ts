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
 * A small surprise: double-click (or double-tap) the lying snow and it rolls itself into a snowman (at most three; each
 * melts after about half a minute, or when the page changes).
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

  // ---- A small surprise: double-click (or double-tap) the lying snow and it rolls itself into a snowman. ----
  // Nothing runs until then: one listener for each gesture, and an empty list the frame loop skips.
  type Snowman = { c: Catcher | null; dx: number; dir: number; r: number; age: number; melt: number };
  const snowmen: Snowman[] = [];
  const BUILD = 2.4; // s to roll the two balls, stack them and put the head on
  const STAND = 25; // s it stays before it melts
  const MELT = 2.5; // s
  let lastBuilt = -1e9;

  /** The snow under a point: the mounds at the bottom of the screen, or a clump on top of a card or button. */
  function snowAt(x: number, y: number): Snowman | null {
    const dir = Math.random() < 0.5 ? -1 : 1;
    const r = phone() ? 9 : 13;
    const g = groundAt(x);
    if (g > (phone() ? 2 : 3) && y >= H - g - (phone() ? 18 : 12) && x > 2 * r && x < W - 2 * r) {
      const c0 = Math.round(x / GROUND_BIN);
      for (let i = c0 - 6; i <= c0 + 6; i++) if (i >= 0 && i < ground.length) ground[i] *= 0.45; // the balls took it
      return { c: null, dx: x, dir, r, age: 0, melt: 0 };
    }
    for (const c of visible) {
      if (!c.measured || c.hidden || x < c.left || x > c.right) continue;
      if (y < c.top - (phone() ? 24 : 14) || y > c.top + (phone() ? 4 : 1)) continue; // a finger is less precise
      const p = piles.get(c.el);
      if (!p?.any) continue;
      // The deepest clump within a few columns (a finger rarely lands right on it), clear of the rounded ends.
      const lo = Math.ceil((c.edge + r) / BIN);
      const hi = Math.floor((c.right - c.left - c.edge - r) / BIN);
      let i = -1;
      for (let j = Math.floor((x - c.left) / BIN) - 4, end = j + 8; j <= end; j++) {
        if (j >= lo && j <= hi && p.bins[j] >= 1.2 && (i < 0 || p.bins[j] > p.bins[i])) i = j;
      }
      if (i < 0) continue;
      for (let j = i - 4; j <= i + 4; j++) if (j >= 0 && j < p.bins.length) p.bins[j] *= 0.3; // the balls took it
      return { c, dx: i * BIN + BIN / 2, dir, r: phone() ? 8 : 11, age: 0, melt: 0 };
    }
    return null;
  }

  function build(x: number, y: number, target: EventTarget | null) {
    const now = performance.now();
    if (now - lastBuilt < 500) return; // a double-tap can also send a dblclick
    if (target instanceof Element && target.closest(KEEP_CLEAR)) return; // never on a button, link or field
    const s = snowAt(x, y);
    if (!s) return;
    lastBuilt = now;
    const standing = snowmen.filter((m) => !m.melt);
    if (standing.length >= 3) standing[0].melt = 0.001; // at most three: the oldest melts
    snowmen.push(s);
    window.getSelection()?.removeAllRanges(); // the double-click selected a word under the snow
  }
  const onDblClick = (e: MouseEvent) => build(e.clientX, e.clientY, e.target);
  let tap = { t: 0, x: 0, y: 0 };
  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === "mouse") return;
    if (e.timeStamp - tap.t < 350 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 30) {
      tap.t = 0;
      build(e.clientX, e.clientY, e.target);
    } else tap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
  };
  document.addEventListener("dblclick", onDblClick, { passive: true });
  document.addEventListener("pointerup", onPointerUp, { passive: true });

  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const easeOut = (t: number) => 1 - (1 - t) ** 3;
  const easeBack = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

  /** A snowball, lit from the top left; while it rolls, two specks of earth turn with it. */
  function ball(x: number, y: number, r: number, spin: number | null) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#dbe5f5");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (spin === null) return;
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

  function drawSnowman(m: Snowman, x: number, base: number) {
    const { r, dir, age } = m;
    const r1 = r * 0.74;
    const r2 = r * 0.54;
    const y0 = base - r;
    const y1 = y0 - r - r1 * 0.75;
    const y2 = y1 - r1 - r2 * 0.75;
    const roll = 3.2 * r; // how far each ball rolls in
    ctx.save();
    if (m.melt) {
      const k = clamp01(m.melt / MELT);
      ctx.globalAlpha = 1 - k;
      ctx.translate(x, base);
      ctx.scale(1 + 0.25 * k, 1 - 0.75 * k); // it slumps as it melts
      ctx.translate(-x, -base);
    }
    ctx.shadowColor = `rgba(${NAVY},0.3)`;
    ctx.shadowBlur = 3;
    // 1. The big ball rolls in from one side, growing as it picks up snow.
    const t0 = easeOut(clamp01(age / 0.9));
    const ra = r * (0.35 + 0.65 * t0);
    const xa = x - dir * roll * (1 - t0);
    ball(xa, base - ra, ra, age < 0.9 ? (dir * (xa - x)) / ra : null);
    // 2. The middle ball rolls in from the other side, then hops on top.
    if (age > 0.7) {
      const t1 = easeOut(clamp01((age - 0.7) / 0.6));
      const rb = r1 * (0.35 + 0.65 * t1);
      const hop = clamp01((age - 1.3) / 0.3);
      const xb = x + dir * (roll + r) * (1 - t1) * (1 - hop);
      const yb = (base - rb) * (1 - hop) + y1 * hop - Math.sin(hop * Math.PI) * r * 1.2;
      ball(xb, yb, rb, hop > 0 ? null : (-dir * (xb - x)) / rb);
    }
    // 3. The head drops on with a little bounce.
    if (age > 1.6) {
      const t2 = clamp01((age - 1.6) / 0.45);
      ball(x, y2 - (1 - easeBack(t2)) * r * 2, r2 * (0.6 + 0.4 * easeOut(t2)), null);
    }
    // 4. Then the face, the buttons, the stick arms and a scarf in the brand blue.
    if (age > 2) {
      ctx.globalAlpha *= clamp01((age - 2) / 0.4);
      ctx.shadowColor = "transparent";
      ctx.fillStyle = "#1b2433";
      for (const ex of [-0.36, 0.36]) {
        ctx.beginPath();
        ctx.arc(x + ex * r2 + dir * r2 * 0.12, y2 - r2 * 0.2, Math.max(1.1, r2 * 0.13), 0, Math.PI * 2);
        ctx.fill();
      }
      for (const by of [-0.3, 0.25]) {
        ctx.beginPath();
        ctx.arc(x, y1 + by * r1, Math.max(1, r1 * 0.1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#f08a24"; // the carrot
      ctx.beginPath();
      ctx.moveTo(x + dir * r2 * 0.1, y2 - r2 * 0.08);
      ctx.lineTo(x + dir * r2 * 1.05, y2 + r2 * 0.12);
      ctx.lineTo(x + dir * r2 * 0.1, y2 + r2 * 0.22);
      ctx.fill();
      ctx.strokeStyle = "#7a5230";
      ctx.lineWidth = Math.max(1.2, r * 0.11);
      ctx.lineCap = "round";
      ctx.beginPath();
      for (const s of [-1, 1]) {
        const ax = x + s * r1 * 0.85;
        const ay = y1 - r1 * 0.1;
        const hx = ax + s * r * 0.95;
        const hy = ay - r * 0.55;
        ctx.moveTo(ax, ay);
        ctx.lineTo(hx, hy);
        ctx.moveTo(ax + s * r * 0.6, ay - r * 0.35);
        ctx.lineTo(ax + s * r * 0.65, ay - r * 0.7);
      }
      ctx.stroke();
      ctx.fillStyle = "#2f6fe4";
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
    }
    ctx.restore();
  }

  function drawSnowmen(dt: number) {
    for (let i = snowmen.length - 1; i >= 0; i--) {
      const m = snowmen[i];
      m.age += dt;
      if (!m.melt && m.age > BUILD + STAND) m.melt = 0.001;
      if (m.melt) m.melt += dt * (meltAll > 0 ? 3 : 1);
      if (m.melt > MELT || (m.c && !m.c.el.isConnected)) {
        snowmen.splice(i, 1);
        continue;
      }
      if (!m.c) drawSnowman(m, m.dx, H - Math.min(groundAt(m.dx), 5));
      else if (m.c.measured && !m.c.hidden && m.c.bottom > 0 && m.c.top < H) drawSnowman(m, m.c.left + m.dx, m.c.top + 1);
    }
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
    if (snowmen.length) drawSnowmen(dt);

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
      for (const m of snowmen) m.melt ||= 0.001;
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
      document.removeEventListener("dblclick", onDblClick);
      document.removeEventListener("pointerup", onPointerUp);
      mo.disconnect();
      io.disconnect();
      ro.disconnect();
      main.remove();
      host?.canvas.remove();
    },
  };
}
