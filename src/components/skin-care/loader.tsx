"use client";
/**
 * Skin Care loading screen: the girl from the team's clip, cut out of her background (components/skin-care/girl-clip.tsx),
 * standing on a soft glow over a slowly drifting navy, blue and turquoise background with faint pharmacy shapes. At
 * Christmas (config/season.ts) gold baubles like the opening splash's hang at her sides, two swags of soft lights twinkle
 * above them and a little snow falls behind her, all clear of her. It covers the page while the 3D models load and warm
 * up on the GPU, then fades out as soon as the wheel is ready: it stays at least MIN_SHOWN so it never just flashes, and
 * ends at most MIN_SHOWN + FADE after the wheel is ready (about 1.45 s).
 *
 * The markup is in the server render, so a direct load never shows the empty stage first. On a tab's first visit the
 * opening splash already covers the load (`html.splash`), so this screen is skipped and only the splash shows.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CHRISTMAS } from "@/config/season";
import { Bauble } from "@/components/site/ornaments";
import { GirlClip } from "./girl-clip";

/** Fired on window when the loading screen starts to leave, so the wheel's entrance plays as it fades. */
export const SKIN_LOADER_DONE = "ac:skin-loader-done";

const MIN_SHOWN = 1000; // ms on screen before it may start to leave
const FADE = 450; // ms

/** Deterministic pseudo-random numbers, so the server and client render the same snow. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Bulbs along one swag of lights: x and y in % of the swag's box, on a sagging curve. */
const BULBS = Array.from({ length: 9 }, (_, i) => {
  const t = (i + 0.5) / 9;
  return { x: t * 100, y: 18 + 4 * 62 * t * (1 - t), hue: ["#ffd98a", "#9ff3d8", "#ffe7b0", "#a9c8ff"][i % 4], delay: (i * 0.37) % 1.6 };
});

const SNOW = (() => {
  const rnd = random(5);
  return Array.from({ length: 22 }, () => ({
    left: rnd() * 100,
    size: 3 + rnd() * 6,
    duration: 6 + rnd() * 6,
    delay: -rnd() * 12,
    drift: (rnd() - 0.5) * 60,
    opacity: 0.35 + rnd() * 0.5,
  }));
})();

function Decorations() {
  return (
    <div className="skin-loader__xmas" aria-hidden="true">
      <div className="skin-loader__snow">
        {SNOW.map((f, i) => (
          <span
            key={i}
            style={
              {
                left: `${f.left.toFixed(2)}%`,
                "--size": `${f.size.toFixed(1)}px`,
                "--drift": `${f.drift.toFixed(0)}px`,
                "--o": f.opacity.toFixed(2),
                animationDuration: `${f.duration.toFixed(2)}s`,
                animationDelay: `${f.delay.toFixed(2)}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      {(["left", "right"] as const).map((side) => (
        <div key={side} className={`skin-loader__lights skin-loader__lights--${side}`}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M0 18 Q50 142 100 18" />
          </svg>
          {BULBS.map((b, i) => (
            <span key={i} style={{ left: `${b.x}%`, top: `${b.y}%`, "--hue": b.hue, animationDelay: `${b.delay}s` } as CSSProperties} />
          ))}
        </div>
      ))}
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className={`skin-loader__bauble skin-loader__bauble--${n}`}>
          <span className="skin-loader__string" />
          <Bauble seed={30 + n} />
        </div>
      ))}
    </div>
  );
}

export function SkinCareLoader({ ready }: { ready: boolean }) {
  const [phase, setPhase] = useState<"shown" | "leaving" | "gone">("shown");
  const [skipped, setSkipped] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const shownAt = useRef(0);

  // Skip it when the opening splash is up (first visit in this tab); otherwise lock the page scroll while it shows
  // (scrolling would turn the wheel underneath).
  useEffect(() => {
    const html = document.documentElement;
    if (html.classList.contains("splash")) {
      // Hidden for good (not only while the splash shows); it is removed once the wheel is ready, as usual.
      root.current?.setAttribute("data-skip", "");
      shownAt.current = -MIN_SHOWN;
      const id = requestAnimationFrame(() => setSkipped(true));
      return () => cancelAnimationFrame(id);
    }
    shownAt.current = performance.now();
    html.classList.add("skin-loading");
    return () => html.classList.remove("skin-loading");
  }, []);

  useEffect(() => {
    if (!ready || phase !== "shown") return;
    const wait = Math.max(0, MIN_SHOWN - (performance.now() - shownAt.current));
    const t = window.setTimeout(() => setPhase("leaving"), wait);
    return () => window.clearTimeout(t);
  }, [ready, phase]);

  useEffect(() => {
    if (phase !== "leaving") return;
    document.documentElement.classList.remove("skin-loading");
    window.dispatchEvent(new Event(SKIN_LOADER_DONE));
    const motion = document.documentElement.classList.contains("motion");
    const t = window.setTimeout(() => setPhase("gone"), motion ? FADE : 0);
    return () => window.clearTimeout(t);
  }, [phase]);

  if (phase === "gone") return null;

  return (
    <div ref={root} className={`skin-loader${phase === "leaving" ? " is-leaving" : ""}`} role="status" aria-live="polite">
      <div className="skin-loader__bg" aria-hidden="true">
        <span className="skin-loader__blob skin-loader__blob--a" />
        <span className="skin-loader__blob skin-loader__blob--b" />
        <span className="skin-loader__blob skin-loader__blob--c" />
        <svg className="skin-loader__icon skin-loader__icon--capsule" viewBox="0 0 64 64">
          <rect x="8" y="22" width="48" height="20" rx="10" />
          <line x1="32" y1="22" x2="32" y2="42" />
        </svg>
        <svg className="skin-loader__icon skin-loader__icon--cross" viewBox="0 0 64 64">
          <path d="M24 8h16v16h16v16H40v16H24V40H8V24h16z" />
        </svg>
        <svg className="skin-loader__icon skin-loader__icon--dropper" viewBox="0 0 64 64">
          <path d="M26 6h12v10H26zM28 16h8v6l6 6v26a4 4 0 0 1-4 4H26a4 4 0 0 1-4-4V28l6-6z" />
          <path d="M22 36h20" />
        </svg>
        <svg className="skin-loader__icon skin-loader__icon--jar" viewBox="0 0 64 64">
          <rect x="10" y="14" width="44" height="10" rx="3" />
          <path d="M12 24h40v26a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6z" />
        </svg>
        <svg className="skin-loader__icon skin-loader__icon--leaf" viewBox="0 0 64 64">
          <path d="M12 52C12 26 28 12 54 10c-2 26-16 42-42 42zM12 52l22-22" />
        </svg>
        <svg className="skin-loader__icon skin-loader__icon--drop" viewBox="0 0 64 64">
          <path d="M32 6c10 14 18 24 18 34a18 18 0 0 1-36 0c0-10 8-20 18-34z" />
        </svg>
      </div>

      {CHRISTMAS && <Decorations />}

      <div className="skin-loader__girl">
        <span className="skin-loader__floor" aria-hidden="true" />
        <GirlClip playing={!skipped} />
      </div>

      <p className="skin-loader__label">
        <span className="skin-loader__dot" aria-hidden="true" />
        Getting the skin care shelf ready
      </p>
    </div>
  );
}
