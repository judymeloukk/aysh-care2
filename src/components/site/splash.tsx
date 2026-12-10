"use client";
import { useEffect, useRef } from "react";
import { BrandMark } from "@/components/ui/brand-mark";

/** Fired on window when the splash has gone, so page intros (the home hero) can start behind it. */
export const SPLASH_DONE = "ac:splash-done";

/**
 * Opening splash: the logo assembles following the team's storyboard (about 2.5 s), holds, then fades out.
 * The markup ships with every page but only shows while <html> has `.splash`, which the inline head script adds on the
 * first load of a browser tab when motion is allowed. The animation is pure CSS, so it starts on the first frame and
 * still finishes if hydration is slow. Any click, key, scroll or touch skips it.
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
      <div className="splash-screen__inner">
        <BrandMark className="splash-screen__mark" />
        <p className="splash-screen__word">
          <span>AYSH</span>
          <span>CARE</span>
        </p>
      </div>
    </div>
  );
}
