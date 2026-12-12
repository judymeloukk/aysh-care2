"use client";
/**
 * Skin care showcase (/skin-care), recreating the reference video's product wheel with our own 3D models:
 *  - entrance: a navy seven-sided shape rises from the bottom with ring text along its top, then the products turn in
 *    from back to front, the centre one first (about 1.2 s each, eased out, slightly staggered);
 *  - each scroll step (or swipe, arrow key, arrow button, click on a neighbour) turns the wheel by one product in about
 *    1 s with an ease-in-out, and the ring text turns with it;
 *  - a "Discover the product" pill follows the mouse with a slight lag while it is over a product;
 *  - clicking the centre product opens its detail view: the others drop away, a large title slides up, the product
 *    moves down and grows, and the price, description and Add to cart button fade in.
 * The section is taller than the screen and its inner frame is sticky, so the page scroll drives the wheel and then
 * carries on to the footer. Reduced motion: everything is placed without animation.
 */
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SiteNav } from "@/components/site/site-nav";
import { PageBody, PageHead } from "@/components/site/page-head";
import { SPLASH_DONE } from "@/components/site/splash";
import { AddToCart } from "@/components/shop/add-to-cart";
import { ProductCard } from "@/components/shop/product-card";
import { ArrowRight } from "@/components/ui/icons";
import { egp } from "@/lib/format";
import type { Product } from "@/lib/types";
import { SKIN_LOADER_DONE, SkinCareLoader } from "./loader";
import { CHRISTMAS } from "@/config/season";
import { SKIN_CARE_MODELS, WHEEL_STEP_DEG, shortName, twoLines, type SkinCareModel } from "./models";
import type { SkinCareWheel } from "./scene";

gsap.registerPlugin(ScrollTrigger);

type Item = Product & { look: SkinCareModel };

// Rounded seven-sided shape with a flat top edge (viewBox 0 0 1000 1000; the corners are rounded by a thick round-join
// stroke in CSS), and the circle the ring text runs on, just inside the top edge.
const SIDES = 7;
const POLY = Array.from({ length: SIDES }, (_, k) => {
  const a = ((-90 + 180 / SIDES + (k * 360) / SIDES) * Math.PI) / 180;
  return `${(500 + 440 * Math.cos(a)).toFixed(1)},${(500 + 440 * Math.sin(a)).toFixed(1)}`;
}).join(" ");
const RING_R = 372;
const RING_PATH = `M ${500 - RING_R},500 A ${RING_R},${RING_R} 0 1,1 ${500 + RING_R},500 A ${RING_R},${RING_R} 0 1,1 ${500 - RING_R},500`;
const RING_TEXT = "SKIN CARE  ·  AYSH CARE  ·  DAILY RITUAL  ·  ";

const pad = (n: number) => String(n).padStart(2, "0");
const reduced = () => !document.documentElement.classList.contains("motion");

/**
 * Runs `fn` now, or once the screen covering the page has gone: the opening splash, or the Skin Care loading screen.
 * Returns a cancel function.
 */
function afterSplash(fn: () => void) {
  const html = document.documentElement;
  const event = html.classList.contains("splash") ? SPLASH_DONE : html.classList.contains("skin-loading") ? SKIN_LOADER_DONE : null;
  if (!event) {
    fn();
    return () => {};
  }
  window.addEventListener(event, fn, { once: true });
  return () => window.removeEventListener(event, fn);
}

export function SkinCareShowcase({ products }: { products: Product[] }) {
  const items: Item[] = products.flatMap((p) => (SKIN_CARE_MODELS[p.name] ? [{ ...p, look: SKIN_CARE_MODELS[p.name] }] : []));
  const n = items.length;

  const [index, setIndex] = useState(0);
  const [detail, setDetail] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shapeRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<SVGSVGElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wheelRef = useRef<SkinCareWheel | null>(null);
  const stRef = useRef<ScrollTrigger | null>(null);
  const scrollTween = useRef<gsap.core.Tween | null>(null);
  const indexRef = useRef(0);
  const detailOpenRef = useRef(false);
  const itemsRef = useRef(items);
  const pillTo = useRef<{ x: (v: number) => void; y: (v: number) => void } | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swallowClick = useRef(false);

  useEffect(() => {
    itemsRef.current = items;
  });

  /** Turns the wheel to product `i` (about 1 s, ease-in-out, like the video). */
  const turnTo = useCallback((i: number) => {
    const wheel = wheelRef.current;
    if (!wheel) return;
    gsap.to(wheel, { pos: i, duration: reduced() ? 0 : 1.1, ease: "power2.inOut", overwrite: "auto" });
  }, []);

  /** Scrolls the page to the point that belongs to product `i`; the scroll then turns the wheel. */
  const goTo = useCallback((i: number) => {
    const st = stRef.current;
    const count = itemsRef.current.length;
    if (!st || count < 2) return;
    const target = Math.max(0, Math.min(count - 1, i));
    const y = Math.round(st.start + (target / (count - 1)) * (st.end - st.start)) + (target === 0 ? 0 : 2);
    const box = { y: window.scrollY };
    scrollTween.current?.kill();
    scrollTween.current = gsap.to(box, {
      y,
      duration: reduced() ? 0 : Math.min(1.4, 0.6 + 0.2 * Math.abs(target - indexRef.current)),
      ease: "power2.inOut",
      // `instant`: the root has `scroll-behavior: smooth`, which would ease every frame of this tween again.
      onUpdate: () => window.scrollTo({ top: box.y, behavior: "instant" }),
    });
  }, []);

  const open = useCallback((i: number) => {
    const wheel = wheelRef.current;
    if (!wheel || detailOpenRef.current || i !== indexRef.current) return;
    detailOpenRef.current = true;
    scrollTween.current?.kill();
    wheel.focus = i;
    const r = reduced();
    gsap.to(wheel, { detail: 1, duration: r ? 0 : 1.5, ease: "power2.inOut", overwrite: "auto" });
    gsap.to(shapeRef.current, { opacity: 0, y: "12%", duration: r ? 0 : 0.7, ease: "power2.in", overwrite: "auto" });
    gsap.to(barRef.current, { opacity: 0, y: 14, duration: r ? 0 : 0.4, ease: "power2.in", overwrite: "auto" });
    gsap.to(pillRef.current, { autoAlpha: 0, duration: 0.2, overwrite: "auto" });
    setDetail(i);
  }, []);

  const close = useCallback(() => {
    const wheel = wheelRef.current;
    const panel = detailRef.current;
    if (!wheel || !panel || !detailOpenRef.current) return;
    const r = reduced();
    gsap
      .timeline({
        onComplete: () => {
          detailOpenRef.current = false;
          setDetail(null);
          stageRef.current?.focus({ preventScroll: true });
        },
      })
      .to(stageRef.current!.querySelectorAll(".skin-detail__line > span"), { yPercent: 110, duration: r ? 0 : 0.45, ease: "power2.in", stagger: 0.05 }, 0)
      .to(panel.querySelectorAll("[data-detail-fade]"), { opacity: 0, y: 12, duration: r ? 0 : 0.35, ease: "power2.in" }, 0)
      .to(wheel, { detail: 0, duration: r ? 0 : 1, ease: "power3.inOut" }, r ? 0 : 0.2)
      .to(shapeRef.current, { opacity: 1, y: 0, duration: r ? 0 : 0.8, ease: "power3.out" }, r ? 0 : 0.55)
      .to(barRef.current, { opacity: 1, y: 0, duration: r ? 0 : 0.5, ease: "power2.out" }, r ? 0 : 0.8);
  }, []);

  // three.js and the models load on the client only. The canvas follows the stage size and only renders while the
  // section is on screen and the tab is visible.
  useEffect(() => {
    if (n === 0) return;
    const canvas = canvasRef.current!;
    const stage = stageRef.current!;
    const section = sectionRef.current!;
    let wheel: SkinCareWheel | null = null;
    let ready = false;
    let visible = true;
    let disposed = false;

    const setRun = () => {
      if (!wheel || !ready) return;
      if (visible && document.visibilityState === "visible") wheel.start();
      else wheel.stop();
    };
    const ro = new ResizeObserver(([entry]) => wheel?.resize(entry.contentRect.width, entry.contentRect.height));
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      setRun();
    });

    (async () => {
      try {
        const { SkinCareWheel } = await import("./scene");
        if (disposed) return;
        wheel = new SkinCareWheel(canvas, reduced());
        wheelRef.current = wheel;
        wheel.onFrame = (pos) => {
          if (ringRef.current) ringRef.current.style.transform = `rotate(${(-pos * WHEEL_STEP_DEG).toFixed(3)}deg)`;
        };
        await wheel.load(itemsRef.current.map((it) => it.look.model));
        if (disposed) return;
        wheel.pos = indexRef.current;
        const rect = stage.getBoundingClientRect();
        wheel.resize(rect.width, rect.height);
        await wheel.prepare(); // shaders, textures and geometry on the GPU before anything moves
        if (disposed) return;
        ready = true;
        ro.observe(stage);
        io.observe(section);
        document.addEventListener("visibilitychange", setRun);
        setRun();
        setLoaded(true);
      } catch (err) {
        console.error("Skin care 3D view unavailable", err);
        if (!disposed) setFailed(true);
      }
    })();

    return () => {
      disposed = true;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", setRun);
      if (wheel) {
        gsap.killTweensOf(wheel);
        wheel.dispose();
      }
      wheelRef.current = null;
    };
  }, [n]);

  // Entrance, part 1: the shape rises and fades in, the ring text appears, then the caption bar. The start state is in
  // CSS (`.motion .skin__shape`), so the server render does not flash.
  useEffect(() => {
    if (n === 0 || failed || reduced()) return;
    let tl: gsap.core.Timeline | null = null;
    const cancel = afterSplash(() => {
      tl = gsap
        .timeline()
        .fromTo(shapeRef.current, { y: "34%", opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: "power3.out" })
        .fromTo(ringRef.current, { opacity: 0 }, { opacity: 1, duration: 0.9, ease: "power2.out" }, 0.35)
        .fromTo(barRef.current, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }, 0.9);
    });
    return () => {
      cancel();
      tl?.kill();
    };
  }, [n, failed]);

  // Entrance, part 2: once the models are in, each product turns in from back to front, the centre one first.
  useEffect(() => {
    const wheel = wheelRef.current;
    if (!loaded || !wheel) return;
    if (reduced()) {
      wheel.intro = wheel.intro.map(() => 1);
      return;
    }
    const count = wheel.count;
    const distance = (i: number) => Math.abs(((((i - indexRef.current) % count) + count + count / 2) % count) - count / 2);
    const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => distance(a) - distance(b));
    const tweens: gsap.core.Tween[] = [];
    const cancel = afterSplash(() => {
      order.forEach((i, rank) => {
        tweens.push(gsap.to(wheel.intro, { [i]: 1, duration: 1.25, delay: 0.45 + rank * 0.09, ease: "power3.out" }));
      });
    });
    return () => {
      cancel();
      tweens.forEach((t) => t.kill());
    };
  }, [loaded]);

  // Page scroll → wheel position. Each product owns an equal share of the section's scroll length.
  useEffect(() => {
    if (n === 0 || failed) return;
    const st = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: "top top+=12",
      end: "bottom bottom-=12",
      onUpdate: (self) => {
        if (detailOpenRef.current) return;
        const i = Math.round(self.progress * (n - 1));
        if (i === indexRef.current) return;
        indexRef.current = i;
        setIndex(i);
        turnTo(i);
      },
    });
    stRef.current = st;
    const first = Math.round(st.progress * (n - 1));
    indexRef.current = first;
    setIndex(first);
    if (wheelRef.current) wheelRef.current.pos = first;
    return () => {
      st.kill();
      stRef.current = null;
      scrollTween.current?.kill();
    };
  }, [n, failed, turnTo]);

  // Cursor pill: follows the pointer with a short lag.
  useEffect(() => {
    const pill = pillRef.current;
    if (!pill) return;
    gsap.set(pill, { xPercent: -50, yPercent: -50, autoAlpha: 0, scale: 0.85 });
    pillTo.current = {
      x: gsap.quickTo(pill, "x", { duration: 0.55, ease: "power3" }),
      y: gsap.quickTo(pill, "y", { duration: 0.55, ease: "power3" }),
    };
  }, [failed]);

  // Detail view: the title lines slide up, then the captions and the buy panel fade in. The page does not scroll while
  // it is open (that would turn the wheel underneath); Escape closes it.
  useEffect(() => {
    if (detail === null) return;
    const panel = detailRef.current!;
    const r = reduced();
    const tl = gsap
      .timeline({ delay: r ? 0 : 0.8 })
      .fromTo(stageRef.current!.querySelectorAll(".skin-detail__line > span"), { yPercent: 110 }, { yPercent: 0, duration: r ? 0 : 0.95, ease: "power3.out", stagger: 0.08 })
      .fromTo(panel.querySelectorAll("[data-detail-fade]"), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: r ? 0 : 0.6, ease: "power2.out", stagger: 0.07 }, r ? 0 : 0.35);
    closeRef.current?.focus({ preventScroll: true });

    const SCROLL_KEYS = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "];
    const block = (e: Event) => {
      if (e instanceof globalThis.KeyboardEvent) {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
          return;
        }
        if (!SCROLL_KEYS.includes(e.key)) return;
        if ((e.target as HTMLElement).closest("button, a, input, select, textarea")) return;
      }
      e.preventDefault();
      e.stopPropagation();
    };
    const opts = { capture: true, passive: false } as const;
    const kinds = ["wheel", "touchmove", "keydown"] as const;
    kinds.forEach((k) => window.addEventListener(k, block, opts));
    return () => {
      tl.kill();
      kinds.forEach((k) => window.removeEventListener(k, block, opts));
    };
  }, [detail, close]);

  const hitAt = (clientX: number, clientY: number) => {
    const wheel = wheelRef.current;
    const canvas = canvasRef.current;
    if (!wheel || !canvas || !loaded || detailOpenRef.current) return -1;
    const r = canvas.getBoundingClientRect();
    return wheel.hit(clientX - r.left, clientY - r.top);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== "mouse") return;
    const hit = hitAt(e.clientX, e.clientY);
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.cursor = hit >= 0 ? "pointer" : "";
    pillTo.current?.x(e.clientX - r.left);
    pillTo.current?.y(e.clientY - r.top - 40);
    gsap.to(pillRef.current, { autoAlpha: hit >= 0 ? 1 : 0, scale: hit >= 0 ? 1 : 0.85, duration: 0.3, ease: "power2.out", overwrite: "auto" });
  };

  const onPointerLeave = () => {
    gsap.to(pillRef.current, { autoAlpha: 0, scale: 0.85, duration: 0.3, overwrite: "auto" });
  };

  // Touch: a horizontal swipe turns the wheel (vertical swipes scroll the page, which turns it too).
  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    swipe.current = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || detailOpenRef.current) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      swallowClick.current = true;
      goTo(indexRef.current + (dx < 0 ? 1 : -1));
    }
  };

  const onClick = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    if (swallowClick.current) {
      swallowClick.current = false;
      return;
    }
    const hit = hitAt(e.clientX, e.clientY);
    if (hit < 0) return;
    if (hit === indexRef.current) open(hit);
    else goTo(hit);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (detailOpenRef.current || e.target !== e.currentTarget) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(indexRef.current + (e.key === "ArrowRight" ? 1 : -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      open(indexRef.current);
    }
  };

  // The loading screen covers the page until the wheel is ready (or has failed). It is the first child of both returns
  // below, so React keeps the same instance (and the clip keeps playing) if the page falls back to the grid.
  const loader = n > 0 && <SkinCareLoader ready={loaded || failed} />;

  // No WebGL, or a model failed to load: the same products as a plain grid, still buyable.
  if (failed || n === 0) {
    return (
      <>
        {loader}
        <PageHead eyebrow="Skin care" title="Skin care" />
        <PageBody>
          {n === 0 ? (
            <p className="empty">The skin care range is being restocked. Please check back soon.</p>
          ) : (
            <div className="pgrid">
              {items.map((p) => (
                <ProductCard key={p.id} p={p} />
              ))}
            </div>
          )}
        </PageBody>
      </>
    );
  }

  const current = items[index];
  const shown = detail === null ? null : items[detail];
  const titleLines = shown ? twoLines(shortName(shown.name)) : [];

  return (
    <>
      {loader}
      <section ref={sectionRef} className="slab skin" style={{ "--skin-steps": n - 1 } as CSSProperties} aria-label="Skin care products">
        <div className="skin__sticky">
          <SiteNav />
          <div
            ref={stageRef}
            id="main"
            className="skin__stage"
            tabIndex={0}
            onKeyDown={onKeyDown}
            aria-roledescription="carousel"
            aria-label="Skin care products. Left and right arrow keys browse, Enter opens a product."
          >
            <h1 className="visually-hidden">Skin care</h1>

            <div ref={shapeRef} className="skin__shape" aria-hidden="true">
              <svg className="skin__poly" viewBox="0 0 1000 1000">
                <polygon points={POLY} />
              </svg>
              <svg ref={ringRef} className="skin__ring" viewBox="0 0 1000 1000">
                <defs>
                  <path id="skin-ring-path" d={RING_PATH} />
                </defs>
                <text textLength={Math.floor(2 * Math.PI * RING_R)} lengthAdjust="spacing">
                  <textPath href="#skin-ring-path">{RING_TEXT.repeat(2)}</textPath>
                </text>
              </svg>
            </div>

            {shown && (
              // Behind the canvas, so the product stands in front of its name as in the reference.
              <h2 id="skin-detail-title" className="skin-detail__title" style={{ "--title-chars": Math.max(...titleLines.map((l) => l.length)) } as CSSProperties}>
                {titleLines.map((line) => (
                  <span key={line} className="skin-detail__line">
                    <span>{line}</span>
                  </span>
                ))}
              </h2>
            )}

            {/* Christmas snow falls here, behind the 3D products (components/site/snow-engine.ts). */}
            {CHRISTMAS && <div className="skin__snow" data-snow-host aria-hidden="true" />}

            <canvas
              ref={canvasRef}
              className="skin__canvas"
              aria-hidden="true"
              onPointerMove={onPointerMove}
              onPointerLeave={onPointerLeave}
              onPointerDown={onPointerDown}
              onPointerUp={onPointerUp}
              onClick={onClick}
            />

            <div ref={pillRef} className="skin__pill" aria-hidden="true">
              <span className="skin__pill-dot" />
              Discover the product
            </div>

            <div ref={barRef} className="skin__bar" inert={detail !== null}>
              <button type="button" className="skin__current" onClick={() => open(index)} disabled={!loaded}>
                <span className="skin__count">
                  {pad(index + 1)} / {pad(n)}
                </span>
                <span key={current.id} className="skin__label">
                  <span className="skin__name">{shortName(current.name)}</span>
                  <span className="skin__price">{egp(current.price)}</span>
                </span>
              </button>
              <p className="skin__hint" aria-hidden="true">
                {loaded ? "Scroll to discover" : "Loading products…"}
              </p>
              <div className="skin__arrows">
                <button type="button" className="skin__arrow skin__arrow--prev" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label="Previous product">
                  <ArrowRight />
                </button>
                <button type="button" className="skin__arrow" onClick={() => goTo(index + 1)} disabled={index === n - 1} aria-label="Next product">
                  <ArrowRight />
                </button>
              </div>
            </div>

            <p className="visually-hidden" aria-live="polite">
              {`${current.name}, ${egp(current.price)}, product ${index + 1} of ${n}`}
            </p>

            {shown && (
              <div ref={detailRef} className="skin-detail" role="dialog" aria-modal="true" aria-labelledby="skin-detail-title">
                <button ref={closeRef} type="button" className="skin-detail__close" onClick={close} data-detail-fade>
                  <ArrowRight /> All products
                </button>
                <p className="skin-detail__aside" data-detail-fade>
                  <span>{shown.manufacturer}</span>
                  <span>{shown.look.line}</span>
                  <span>{shown.look.size}</span>
                </p>
                <div className="skin-detail__buy" data-detail-fade>
                  <p className="skin-detail__desc">{shown.description}</p>
                  <div className="skin-detail__price">
                    <span>{egp(shown.price)}</span>
                    <span className={`avail avail--${shown.availability.level}`}>{shown.availability.label}</span>
                  </div>
                  <AddToCart productId={shown.id} name={shown.name} disabled={!shown.inStock} returnTo="/skin-care" />
                  <Link href={`/product/${shown.id}`} className="link-quiet skin-detail__more">
                    Full product details
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
