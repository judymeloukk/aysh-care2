"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { SPLASH_DONE } from "./splash";

type Engine = { clear(): void; stop(): void };

/**
 * Christmas snow on every page (rendered by the root layout only while CHRISTMAS is on in config/season.ts). The engine
 * (snow-engine.ts) is loaded on demand, after the opening splash, and never for visitors who ask for reduced motion.
 */
export function Snow() {
  const pathname = usePathname();
  const engine = useRef<Engine | null>(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const html = document.documentElement;
    let alive = true;

    const start = () => {
      if (reduce.matches || engine.current) return;
      import("./snow-engine").then(({ startSnow }) => {
        if (alive && !reduce.matches && !engine.current) engine.current = startSnow();
      });
    };
    const stop = () => {
      engine.current?.stop();
      engine.current = null;
    };
    const onPreference = () => (reduce.matches ? stop() : start());

    // Hidden under the splash anyway: start when it has gone, so it has the screen to itself.
    if (html.classList.contains("splash")) window.addEventListener(SPLASH_DONE, start, { once: true });
    else start();
    reduce.addEventListener("change", onPreference);
    return () => {
      alive = false;
      window.removeEventListener(SPLASH_DONE, start);
      reduce.removeEventListener("change", onPreference);
      stop();
    };
  }, []);

  useEffect(() => {
    engine.current?.clear();
  }, [pathname]);

  return null;
}
