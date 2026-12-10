"use client";
/**
 * Skin Care loading screen: the team's clip of a girl trying skin care products, unchanged, in a rounded frame over a
 * slowly drifting navy, blue and turquoise background with faint pharmacy shapes. It covers the page while the 3D
 * models load and warm up on the GPU, then fades out as soon as the wheel is ready: it stays at least MIN_SHOWN so it
 * never just flashes, and ends at most MIN_SHOWN + FADE after the wheel is ready (about 1.45 s).
 *
 * The markup is in the server render, so a direct load never shows the empty stage first. On a tab's first visit the
 * opening splash already covers the load (`html.splash`), so this screen is skipped and only the splash shows.
 */
import { useEffect, useRef, useState } from "react";

/** Fired on window when the loading screen starts to leave, so the wheel's entrance plays as it fades. */
export const SKIN_LOADER_DONE = "ac:skin-loader-done";

const MIN_SHOWN = 1000; // ms on screen before it may start to leave
const FADE = 450; // ms

export function SkinCareLoader({ ready }: { ready: boolean }) {
  const [phase, setPhase] = useState<"shown" | "leaving" | "gone">("shown");
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const shownAt = useRef(0);

  // Skip it when the opening splash is up (first visit in this tab); otherwise lock the page scroll while it shows
  // (scrolling would turn the wheel underneath).
  useEffect(() => {
    const html = document.documentElement;
    if (html.classList.contains("splash")) {
      // Hidden for good (not only while the splash shows); it is removed once the wheel is ready, as usual.
      root.current?.setAttribute("data-skip", "");
      video.current?.pause();
      shownAt.current = -MIN_SHOWN;
      return;
    }
    shownAt.current = performance.now();
    html.classList.add("skin-loading");
    // autoPlay starts the clip as early as possible; reduced motion keeps it on its first frame instead.
    if (!html.classList.contains("motion")) video.current?.pause();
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

  useEffect(() => {
    if (phase === "gone") video.current?.pause();
  }, [phase]);

  if (phase === "gone") return null;

  return (
    <div
      ref={root}
      className={`skin-loader${phase === "leaving" ? " is-leaving" : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className="skin-loader__bg" aria-hidden="true">
        <span className="skin-loader__blob skin-loader__blob--a" />
        <span className="skin-loader__blob skin-loader__blob--b" />
        <span className="skin-loader__blob skin-loader__blob--c" />
        <svg
          className="skin-loader__icon skin-loader__icon--capsule"
          viewBox="0 0 64 64"
        >
          <rect x="8" y="22" width="48" height="20" rx="10" />
          <line x1="32" y1="22" x2="32" y2="42" />
        </svg>
        <svg
          className="skin-loader__icon skin-loader__icon--cross"
          viewBox="0 0 64 64"
        >
          <path d="M24 8h16v16h16v16H40v16H24V40H8V24h16z" />
        </svg>
        <svg
          className="skin-loader__icon skin-loader__icon--dropper"
          viewBox="0 0 64 64"
        >
          <path d="M26 6h12v10H26zM28 16h8v6l6 6v26a4 4 0 0 1-4 4H26a4 4 0 0 1-4-4V28l6-6z" />
          <path d="M22 36h20" />
        </svg>
        <svg
          className="skin-loader__icon skin-loader__icon--jar"
          viewBox="0 0 64 64"
        >
          <rect x="10" y="14" width="44" height="10" rx="3" />
          <path d="M12 24h40v26a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6z" />
        </svg>
        <svg
          className="skin-loader__icon skin-loader__icon--leaf"
          viewBox="0 0 64 64"
        >
          <path d="M12 52C12 26 28 12 54 10c-2 26-16 42-42 42zM12 52l22-22" />
        </svg>
        <svg
          className="skin-loader__icon skin-loader__icon--drop"
          viewBox="0 0 64 64"
        >
          <path d="M32 6c10 14 18 24 18 34a18 18 0 0 1-36 0c0-10 8-20 18-34z" />
        </svg>
      </div>

      <figure className="skin-loader__frame">
        <video
          ref={video}
          className="skin-loader__video"
          src="/videos/skin-care-loading.mp4"
          poster="/images/skin-care-loading-poster.webp"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
        />
      </figure>

      <p className="skin-loader__label">
        <span className="skin-loader__dot" aria-hidden="true" />
        Getting the skin care shelf ready
      </p>
    </div>
  );
}
