/**
 * Falling snow (loaded on demand by components/site/snow.tsx), matched to the team's snow clip: soft round flakes with a
 * bright centre and a blurred edge, 0.3-1.3 % of the screen width (the bigger ones softer and dimmer), falling at about
 * a third of the screen height per second (0.2-0.65) with a slow sideways drift, about 40 on screen (22 on phones).
 *
 * Products are solid: a flake that reaches the top edge of a product card or picture settles there and the snow builds
 * up a little (a few pixels); flakes beside it fall past, and nothing is ever drawn through a product. The piles belong
 * to their element, so they scroll with it, and they are cleared when the page changes.
 *
 * Snow also gathers at the bottom of the screen in soft, uneven mounds that grow slowly up to a small cap (22 px, 10 px on
 * phones) and slowly melt. Wherever a button, link, text, picture or the 3D view sits on the bottom edge, the snow there
 * melts away within a second, so it never covers anything to read or click; on a page change it all melts.
 *
 * One canvas at device-pixel ratio 1 over the page, `pointer-events: none`. An element marked `data-snow-host` (the
 * Skin Care stage) gets its own canvas inside it, so the snow there falls behind the 3D products drawn above it.
 */

/** Product cards, the product page picture and the cart thumbnails. */
const SOLID = ".pcard, .pdp__media, .line__img";
const HOST = "[data-snow-host]";
const NAVY = "11, 27, 51";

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
/** Height of the snow lying on a product, per column of BIN px across its top edge. */
type Pile = { width: number; bins: Float32Array };
type Solid = { el: Element; r: DOMRect };
type Host = { el: HTMLElement; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };

const BIN = 6; // px of card width per pile column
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

  const piles = new Map<Element, Pile>();
  const observed = new Set<Element>();
  const visible = new Set<Element>();
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      }
    },
    { rootMargin: "120px 0px" },
  );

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

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    main.width = W;
    main.height = H;
    const cols = Math.ceil(W / GROUND_BIN) + 1;
    if (ground.length !== cols) {
      ground = new Float32Array(cols);
      groundCap = new Float32Array(cols);
      clearCols = new Uint8Array(cols);
      // Smooth random ups and downs: a few overlapping waves of random length.
      const waves = Array.from({ length: 4 }, () => ({ k: 0.02 + Math.random() * 0.12, p: Math.random() * 6.3, a: 0.5 + Math.random() }));
      const sum = waves.reduce((t, w) => t + w.a, 0);
      for (let i = 0; i < cols; i++) {
        const v = waves.reduce((t, w) => t + w.a * Math.sin(i * w.k + w.p), 0) / sum; // -1..1
        groundCap[i] = 0.45 + 0.55 * (0.5 + 0.5 * v);
      }
      probe();
    }
    const count = phone() ? 22 : 40;
    if (flakes.length > count) flakes.length = count;
    while (flakes.length < count) flakes.push(flake(false));
  }

  function scan() {
    const now = new Set(document.querySelectorAll(SOLID));
    for (const el of observed) {
      if (now.has(el)) continue;
      io.unobserve(el);
      observed.delete(el);
      visible.delete(el);
      piles.delete(el);
    }
    for (const el of now) {
      if (observed.has(el)) continue;
      io.observe(el);
      observed.add(el);
    }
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

  function land(el: Element, r: DOMRect, f: Flake) {
    const width = Math.round(r.width);
    let p = piles.get(el);
    if (!p || p.width !== width) {
      p = { width, bins: new Float32Array(Math.ceil(width / BIN) + 1) };
      piles.set(el, p);
    }
    const dx = f.x - r.left;
    const i = Math.floor(dx / BIN);
    const cap = phone() ? 4 : 6; // "builds up a little"
    if (p.bins[i] >= cap) return; // full here: it melts into the snow already lying there
    p.bins[i] = Math.min(cap, p.bins[i] + Math.min(f.d, 7) * 0.4);
    if (i > 0) p.bins[i - 1] = Math.max(p.bins[i - 1], p.bins[i] * 0.5);
    if (i + 1 < p.bins.length) p.bins[i + 1] = Math.max(p.bins[i + 1], p.bins[i] * 0.5);
  }

  /** The snow lying on a product: a soft white ridge along its top edge, only where flakes have landed. */
  function drawPile(r: DOMRect, p: Pile) {
    const n = p.bins.length;
    const h = (i: number) => (p.bins[i - 1] ?? 0) * 0.25 + p.bins[i] * 0.5 + (p.bins[i + 1] ?? 0) * 0.25;
    const x = (i: number) => Math.min(r.right, r.left + i * BIN + BIN / 2);
    const base = r.top + 1;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (h(i) < 0.25) continue;
      const start = i;
      ctx.moveTo(x(start) - BIN / 2, base);
      while (i < n && h(i) >= 0.25) {
        ctx.lineTo(x(i), base - h(i));
        i++;
      }
      ctx.lineTo(x(i - 1) + BIN / 2, base);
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
  const probeEvery = window.setInterval(probe, 700);
  window.addEventListener("scroll", probeSoon, { passive: true });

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
    meltAll = Math.max(0, meltAll - dt);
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

    const solids: Solid[] = [];
    for (const el of visible) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < H) solids.push({ el, r });
    }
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
      for (const { el, r } of solids) {
        if (f.x < r.left || f.x > r.right) continue;
        if (before <= r.top && after >= r.top) {
          if (f.x > r.left + 8 && f.x < r.right - 8) land(el, r, f); // the rounded corners shed it
          Object.assign(f, flake(true));
          break;
        }
        if (f.y > r.top && f.y < r.bottom) {
          Object.assign(f, flake(true)); // a product scrolled over it: it never comes out the other side
          break;
        }
      }
    }

    melt(dt);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    for (const { r } of solids) ctx.rect(r.left, r.top, r.width, r.height);
    if (hr && hr.bottom > 0 && hr.top < H) ctx.rect(hr.left, hr.top, hr.width, hr.height);
    ctx.clip("evenodd");
    for (const f of flakes) draw(ctx, f);
    ctx.restore();

    // The snow lying on top of the products, with a faint shadow above it so it shows on the white pages (the part of
    // the shadow that would fall on the product is cut off).
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff";
    ctx.shadowColor = `rgba(${NAVY},0.3)`;
    ctx.shadowBlur = 3;
    for (const { el, r } of solids) {
      const p = piles.get(el);
      if (!p) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(r.left - 4, r.top - 20, r.width + 8, 20.5);
      ctx.clip();
      drawPile(r, p);
      ctx.restore();
    }
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    drawGround();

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
    /** A new page: forget the old piles, melt the snow at the bottom and look for the new page's products. */
    clear() {
      piles.clear();
      meltAll = 1.2;
      scan();
      probeSoon();
    },
    stop() {
      cancelAnimationFrame(raf);
      window.clearTimeout(scanTimer);
      window.clearTimeout(probeTimer);
      window.clearInterval(probeEvery);
      window.removeEventListener("scroll", probeSoon);
      mo.disconnect();
      io.disconnect();
      main.remove();
      host?.canvas.remove();
    },
  };
}
