"use client";
import { useEffect, useRef } from "react";
import { CHRISTMAS } from "@/config/season";
import { Ornaments } from "./ornaments";

/** Fired on window when the splash has gone, so page intros (the home hero) can start behind it. */
export const SPLASH_DONE = "ac:splash-done";

/** Deterministic pseudo-random numbers, so the server and client render the same burst. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const BURST_COLOURS = ["#45e2b3", "#3fd9b1", "#2fb4de", "#3a9bef", "#7cf0cf"];

/** The feathery ring of light that bursts out when the head lands (reference frames 58-72): thin tapered rays. */
function Burst() {
  const rnd = random(7);
  const rays = Array.from({ length: 96 }, (_, i) => {
    const a = ((i / 96) * 360 + rnd() * 3.75) * (Math.PI / 180);
    const r1 = 17 + rnd() * 9;
    const r2 = 33 + rnd() * 16;
    const w = 0.5 + rnd() * 1.1;
    const p = (r: number, off: number) => {
      const x = 50 + r * Math.cos(a) - off * Math.sin(a);
      const y = 50 + r * Math.sin(a) + off * Math.cos(a);
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    };
    const mid = r1 + (r2 - r1) * 0.35;
    return {
      d: `M${p(r1, 0)} L${p(mid, w)} L${p(r2, 0)} L${p(mid, -w)} Z`,
      fill: BURST_COLOURS[Math.floor(rnd() * BURST_COLOURS.length)],
      o: 0.3 + rnd() * 0.55,
    };
  });
  const dots = Array.from({ length: 18 }, () => {
    const a = rnd() * Math.PI * 2;
    const r = 30 + rnd() * 19;
    return { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a), r: 0.25 + rnd() * 0.45 };
  });
  return (
    <svg className="splash-logo__burst" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <radialGradient id="splash-burst-glow">
          <stop offset="0.2" stopColor="#45e2b3" stopOpacity="0.5" />
          <stop offset="0.55" stopColor="#2fb4de" stopOpacity="0.18" />
          <stop offset="1" stopColor="#2fb4de" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="50" fill="url(#splash-burst-glow)" />
      {rays.map((r, i) => (
        <path key={i} d={r.d} fill={r.fill} opacity={r.o.toFixed(2)} />
      ))}
      {dots.map((d, i) => (
        <circle key={i} cx={d.x.toFixed(2)} cy={d.y.toFixed(2)} r={d.r.toFixed(2)} fill="#c9fff0" />
      ))}
    </svg>
  );
}

/** The symbol as plain HTML layers (two capsules and the head), so every part can move on the GPU. */
function Mark({ animated }: { animated: boolean }) {
  return (
    <span className="splash-mark">
      <span className="splash-mark__cap splash-mark__cap--blue">{animated && <span className="splash-mark__trail" />}</span>
      <span className="splash-mark__head">
        {animated && (
          <>
            <span className="splash-mark__head-trail splash-mark__head-trail--up" />
            <span className="splash-mark__head-trail splash-mark__head-trail--down" />
          </>
        )}
      </span>
      <span className="splash-mark__cap splash-mark__cap--mint">{animated && <span className="splash-mark__trail" />}</span>
      {animated && (
        <span className="splash-mark__gloss">
          <span />
        </span>
      )}
    </span>
  );
}

/**
 * Opening splash, rebuilt frame by frame from the team's logo video (timings measured at 24 fps; the video's first
 * 0.5 s, the storyboard slide fading out, is left out):
 *  0.00-0.96 s  the blue capsule slides in from the top left along its own diagonal, the mint one from the bottom left
 *               0.08 s later, both with light trails, fast and then easing to a stop as they cross into the X;
 *  1.21-1.56 s  the head rises out of the middle of the X, slowing (ease-out) ...
 *  1.56-1.83 s  ... and drops back onto it (ease-in);
 *  1.88-2.50 s  the landing sets off a feathery ring of light while the whole mark slides left and shrinks (to 77 %) to
 *               make room for "AYSH CARE", which fades in beside it, with a faint reflection on the floor;
 *  2.75-3.21 s  a gloss sweeps across the X; then a short hold and the screen fades away.
 * At Christmas (config/season.ts) gold ornaments drop in around it and break into streaks as it ends.
 *
 * The markup ships with every page but only shows while <html> has `.splash`, which the inline head script adds on the
 * first load of a browser tab when motion is allowed. The animation is pure CSS on transform and opacity only, so it
 * starts on the first frame, runs on the compositor while the page hydrates, and still finishes if hydration is slow.
 * Any click, key, scroll or touch skips it.
 */
export function Splash() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    const el = root.current;
    if (!el || !html.classList.contains("splash")) return;

    const skip = () => html.classList.add("splash-skip");
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    const finish = (e: AnimationEvent) => {
      if (e.target !== el || !e.animationName.startsWith("splash-out")) return;
      html.classList.remove("splash", "splash-skip");
      window.dispatchEvent(new Event(SPLASH_DONE));
      cleanup();
    };
    function cleanup() {
      events.forEach((t) => window.removeEventListener(t, skip));
      el?.removeEventListener("animationend", finish);
    }
    events.forEach((t) => window.addEventListener(t, skip, { passive: true }));
    el.addEventListener("animationend", finish);
    return cleanup;
  }, []);

  return (
    <div className="splash-screen" ref={root} aria-hidden="true">
      {CHRISTMAS && <Ornaments />}
      <div className="splash-logo">
        <div className="splash-logo__group">
          <div className="splash-logo__floor" />
          <div className="splash-logo__reflection">
            <Mark animated={false} />
            <p className="splash-logo__word">
              <span>AYSH</span>
              <span>CARE</span>
            </p>
          </div>
          <div className="splash-logo__burst-wrap">
            <Burst />
          </div>
          <Mark animated />
          <p className="splash-logo__word splash-logo__word--live">
            <span>AYSH</span>
            <span>CARE</span>
          </p>
        </div>
      </div>
    </div>
  );
}
