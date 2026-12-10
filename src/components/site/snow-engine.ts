/**
 * Falling snow (loaded on demand by components/site/snow.tsx), matched to the team's snow clip: soft round flakes with a
 * bright centre and a blurred edge, 0.3-1.3 % of the screen width (the bigger ones softer and dimmer), falling at about
 * a third of the screen height per second (0.2-0.65) with a slow sideways drift, about 40 on screen (22 on phones).
 *
 * Products are solid: a flake that reaches the top edge of a product card or picture settles there and the snow builds
 * up a little (a few pixels); flakes beside it fall past, and nothing is ever drawn through a product. The piles belong
 * to their element, so they scroll with it, and they are cleared when the page changes.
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
    /** A new page: forget the old piles and look for the new page's products. */
    clear() {
      piles.clear();
      scan();
    },
    stop() {
      cancelAnimationFrame(raf);
      window.clearTimeout(scanTimer);
      mo.disconnect();
      io.disconnect();
      main.remove();
      host?.canvas.remove();
    },
  };
}
